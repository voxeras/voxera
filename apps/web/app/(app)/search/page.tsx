'use client';

import { useI18n } from '@/lib/i18n/provider';
import { T } from '../../../components/i18n/t';

import * as React from 'react';
import Link from 'next/link';
import { useGlobalSearch } from '../../../lib/query/hooks/use-search';
import { SearchInput, Tabs, Badge, Spinner, EmptyState } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';

export default function SearchPage() {
  const { t } = useI18n();
  const [query, setQuery] = React.useState('');
  const [category, setCategory] = React.useState('all');

  const { data: results = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useGlobalSearch(query, category);

  const tabs = [
    { id: 'all', label: 'All Results' },
    { id: 'content', label: 'Content Posts' },
    { id: 'publication', label: 'Publications' },
    { id: 'media', label: 'Media Files' },
    { id: 'social_account', label: 'Social Accounts' },
    { id: 'conversation', label: 'Inbox' },
    { id: 'report', label: 'Reports' },
    { id: 'automation', label: 'Automations' },
    { id: 'audit_log', label: 'Audit Trail' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
          <T k="pages.search" />
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
          <T k="ui.search.searchAcrossPostsMediaPublications" />
        </p>
      </div>

      {/* Main Search Input */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <SearchInput
          placeholder={t('ui.search.searchKeywordsTitlesTagsFile')}
          value={query}
          onChange={(val) => setQuery(val)}
          onClear={() => setQuery('')}
          autoFocus
          className="w-full text-sm"
        />

        <Tabs tabs={tabs} activeTab={category} onChange={setCategory} variant="pills" />
      </div>

      {/* Results Container */}
      <div className="space-y-3">
        {loadFailed ? (
        <QueryErrorState error={loadError} what="search results" onRetry={() => retryLoad()} />
      ) : isLoading ? (
          <div className="flex h-48 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <Spinner size="lg" color="primary" />
          </div>
        ) : query.trim().length < 2 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs text-slate-400">
              <T k="ui.search.typeAtLeast2Characters" />
            </p>
          </div>
        ) : results.length === 0 ? (
          <EmptyState
            title={t('ui.search.noResultsFound')}
            description={`No items matching "${query}" were found under the selected category.`}
          />
        ) : (
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-xs dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
            {results.map((item) => (
              <Link
                key={item.id}
                href={item.deepLink || '/home'}
                className="group flex flex-col gap-1 p-4 transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" size="sm" className="capitalize text-[10px]">
                      {item.category ? item.category.replace('_', ' ') : 'ITEM'}
                    </Badge>
                    <h3 className="text-xs font-bold text-slate-900 group-hover:text-primary-600 dark:text-white dark:group-hover:text-primary-400">
                      <T k={item.title} />
                    </h3>
                  </div>
                  {item.subtitle && (
                    <span className="text-[11px] text-slate-400 font-mono">
                      <T k={item.subtitle} />
                    </span>
                  )}
                </div>

                {item.preview && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {item.preview}
                  </p>
                )}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
