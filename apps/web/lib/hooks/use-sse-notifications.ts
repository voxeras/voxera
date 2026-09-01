'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { notificationsApi, type AppNotification } from '../api/notifications';

export interface UseSSENotificationsOptions {
  enabled?: boolean;
  onNotification?: (notification: AppNotification) => void;
}

export function useSSENotifications(options: UseSSENotificationsOptions = {}) {
  const { enabled = true, onNotification } = options;
  const queryClient = useQueryClient();
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    let mounted = true;

    function connect() {
      if (!mounted) return;

      try {
        const es = notificationsApi.createStream();
        if (!es) return;

        eventSourceRef.current = es;

        es.onopen = () => {
          if (!mounted) return;
          setIsConnected(true);
          setConnectionError(null);
        };

        es.addEventListener('connected', () => {
          if (!mounted) return;
          setIsConnected(true);
        });

        es.addEventListener('notification:created', (event) => {
          if (!mounted) return;
          try {
            const data: AppNotification = JSON.parse(event.data);
            // Invalidate notifications cache to refresh UI
            queryClient.invalidateQueries({ queryKey: ['notifications'] });
            queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
            onNotification?.(data);
          } catch {
            // Ignore parse errors
          }
        });

        es.onerror = () => {
          if (!mounted) return;
          setIsConnected(false);
          setConnectionError('Stream disconnected, attempting reconnect...');
          es.close();
          eventSourceRef.current = null;

          // Reconnect with 5s backoff
          reconnectTimeoutRef.current = setTimeout(connect, 5000);
        };
      } catch (err) {
        if (!mounted) return;
        setIsConnected(false);
        setConnectionError(err instanceof Error ? err.message : 'Connection failed');
        reconnectTimeoutRef.current = setTimeout(connect, 5000);
      }
    }

    connect();

    return () => {
      mounted = false;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      setIsConnected(false);
    };
  }, [enabled, queryClient, onNotification]);

  return {
    isConnected,
    connectionError,
  };
}
