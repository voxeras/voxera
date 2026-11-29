'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { notificationsApi, type AppNotification } from '../api/notifications';
import { useAuthStore } from '../auth/auth-store';
import { useTenantStore } from '../tenant/tenant-store';

export interface UseSSENotificationsOptions {
  enabled?: boolean;
  onNotification?: (notification: AppNotification) => void;
}

const MIN_BACKOFF_MS = 2_000;
const MAX_BACKOFF_MS = 60_000;

export function useSSENotifications(options: UseSSENotificationsOptions = {}) {
  const { enabled = true, onNotification } = options;
  const queryClient = useQueryClient();
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const onNotificationRef = useRef(onNotification);
  onNotificationRef.current = onNotification;

  // Reconnect only when who/where changes; the token itself is read fresh at connect time.
  const isSignedIn = useAuthStore((state) => Boolean(state.accessToken));
  const organizationId = useTenantStore((state) => state.activeOrganization?._id ?? null);
  const workspaceId = useTenantStore((state) => state.activeWorkspace?._id ?? null);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || !isSignedIn || !organizationId) return;

    let mounted = true;
    let eventSource: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let backoff = MIN_BACKOFF_MS;

    const scheduleReconnect = () => {
      if (!mounted) return;
      retryTimer = setTimeout(reconnect, backoff);
      backoff = Math.min(backoff * 2, MAX_BACKOFF_MS);
    };

    async function reconnect() {
      if (!mounted) return;
      // The stream can fail because the 15-minute access token expired. An ordinary
      // authenticated request lets the API client refresh it before we reconnect.
      try {
        await notificationsApi.ping();
      } catch {
        // Signed out or offline: back off and try again later.
        scheduleReconnect();
        return;
      }
      connect();
    }

    function connect() {
      if (!mounted || !organizationId) return;
      const token = useAuthStore.getState().accessToken;
      if (!token) return;

      const es = notificationsApi.createStream({ token, organizationId, workspaceId });
      if (!es) return;
      eventSource = es;

      es.onopen = () => {
        if (!mounted) return;
        backoff = MIN_BACKOFF_MS;
        setIsConnected(true);
        setConnectionError(null);
      };

      es.addEventListener('notification:created', (event) => {
        if (!mounted) return;
        try {
          const data: AppNotification = JSON.parse((event as MessageEvent).data);
          queryClient.invalidateQueries({ queryKey: ['notifications'] });
          queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
          onNotificationRef.current?.(data);
        } catch {
          // Ignore malformed events.
        }
      });

      es.onerror = () => {
        if (!mounted) return;
        setIsConnected(false);
        setConnectionError('Live updates disconnected. Reconnecting…');
        // Stop the browser's built-in fast retry loop; we reconnect with backoff instead.
        es.close();
        eventSource = null;
        scheduleReconnect();
      };
    }

    connect();

    return () => {
      mounted = false;
      if (retryTimer) clearTimeout(retryTimer);
      eventSource?.close();
      setIsConnected(false);
    };
  }, [enabled, isSignedIn, organizationId, workspaceId, queryClient]);

  return { isConnected, connectionError };
}
