'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { articlesForPath, searchHelp, type HelpArticle } from '../../lib/help/articles';
import { HelpArticleBody } from './help-article';
import { T } from '../i18n/t';
import { useI18n } from '../../lib/i18n/provider';

/** Slide-over with help for the current page, search across all articles, and a link to /help. */
export function HelpPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, locale } = useI18n();
  const pathname = usePathname() || '/';
  const [query, setQuery] = React.useState('');
  const [article, setArticle] = React.useState<HelpArticle | null>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (!open) return;
    setArticle(null);
    setQuery('');
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, pathname]);

  if (!open || typeof document === 'undefined') return null;
  const forPage = articlesForPath(pathname, locale);
  const results = query.trim() ? searchHelp(query, locale) : forPage.length ? forPage : searchHelp('', locale);

  // Portal: the top bar's backdrop blur would otherwise trap this fixed panel inside it.
  return createPortal(
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label={t('help.title')}>
      <button type="button" className="absolute inset-0 bg-slate-950/30" aria-label={t('help.close')} onClick={onClose} tabIndex={-1} />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-line bg-card shadow-xl">
        <header className="flex items-center justify-between border-b border-line px-4 py-3">
          {article ? (
            <button type="button" className="text-sm font-semibold text-indigo-600" onClick={() => setArticle(null)}>
              {t('help.back')}
            </button>
          ) : (
            <h2 className="text-sm font-semibold text-ink"><T k="help.title" /></h2>
          )}
          <button ref={closeRef} type="button" onClick={onClose} className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-canvas" aria-label={t('help.close')}>
            ✕
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-4">
          {article ? (
            <article className="space-y-3">
              <h3 className="text-base font-semibold text-ink"><T k={article.title} /></h3>
              <HelpArticleBody article={article} compact />
              <Link href={`/help/${article.slug}`} target="_blank" className="inline-block pt-2 text-xs font-semibold text-indigo-600">
                <T k="ui.helpHelpPanel.openInANewTab" />
              </Link>
            </article>
          ) : (
            <div className="space-y-3">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('help.search')}
                aria-label={t('help.search')}
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm dark:bg-slate-900"
              />
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{query.trim() ? `${results.length} result${results.length === 1 ? '' : 's'}` : forPage.length ? t('help.forPage') : t('help.popular')}</p>
              <ul className="space-y-2">
                {results.map((a) => (
                  <li key={a.slug}>
                    <button type="button" onClick={() => setArticle(a)} className="w-full rounded-xl border border-line p-3 text-left hover:border-indigo-300">
                      <span className="block text-sm font-semibold text-ink"><T k={a.title} /></span>
                      <span className="block text-xs text-slate-500">{a.summary}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {query.trim() && !results.length ? <p className="text-sm text-slate-500"><T k="help.noMatch" /></p> : null}
            </div>
          )}
        </div>
        <footer className="border-t border-line px-4 py-3 text-xs">
          <Link href="/help" target="_blank" className="font-semibold text-indigo-600">
            {t('help.browseAll')}
          </Link>
        </footer>
      </aside>
    </div>,
    document.body
  );
}
