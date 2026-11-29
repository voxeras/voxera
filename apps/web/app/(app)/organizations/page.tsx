'use client';

import { useI18n } from '@/lib/i18n/provider';
import { T } from '../../../components/i18n/t';

import * as React from 'react';
import { useOrganizations } from '../../../lib/query/hooks/use-organizations';
import { useTenantStore } from '../../../lib/tenant/tenant-store';
import { OrganizationCard } from '../../../components/organizations/organization-card';
import { CreateOrganizationModal } from '../../../components/organizations/create-organization-modal';
import { Button, Spinner, EmptyState } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';

export default function OrganizationsPage() {
  const { t } = useI18n();
  const { data: organizations = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useOrganizations();
  const { activeOrganization, setActiveOrganization } = useTenantStore();
  const [isCreateModalOpen, setIsCreateModalOpen] = React.useState(false);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="pages.organizations" />
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.organizations.switchBetweenOrganizationsOrEstablish" />
          </p>
        </div>

        <Button
          variant="default"
          size="sm"
          onClick={() => setIsCreateModalOpen(true)}
          className="font-semibold shadow-xs"
        >
          + New Organization
        </Button>
      </div>

      {loadFailed ? (
        <QueryErrorState error={loadError} what="your organizations" onRetry={() => retryLoad()} />
      ) : isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : organizations.length === 0 ? (
        <EmptyState
          title={t('ui.organizations.noOrganizationsFound')}
          description="Create your first organization to get started with Voxera."
          action={{
            label: 'Create Organization',
            onClick: () => setIsCreateModalOpen(true),
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {organizations.map((org) => (
            <OrganizationCard
              key={org._id}
              organization={org}
              isActive={activeOrganization?._id === org._id}
              onSelect={() => setActiveOrganization(org)}
            />
          ))}
        </div>
      )}

      {isCreateModalOpen && (
        <CreateOrganizationModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
        />
      )}
    </div>
  );
}
