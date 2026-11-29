import { T } from '@/components/i18n/t';
import * as React from 'react';
import type { HelpArticle } from '../../lib/help/articles';

/** Renders an article's sections. Shared by the help panel and the public /help pages. */
export function HelpArticleBody({ article, compact = false }: { article: HelpArticle; compact?: boolean }) {
  const text = compact ? 'text-sm' : 'text-[15px] leading-7';
  return (
    <div className={`space-y-5 ${text} text-slate-700 dark:text-slate-300`}>
      {article.body.map((section, i) => (
        <section key={i} className="space-y-3">
          {section.heading ? <h3 className={`${compact ? 'text-sm' : 'text-lg'} font-semibold text-slate-900 dark:text-white`}><T k={section.heading} /></h3> : null}
          {section.blocks.map((b, j) =>
            'p' in b ? (
              <p key={j}>{b.p}</p>
            ) : 'note' in b ? (
              <p key={j} className="rounded-xl bg-amber-50 p-3 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                {b.note}
              </p>
            ) : 'steps' in b ? (
              <ol key={j} className="list-decimal space-y-1 pl-5">
                {b.steps.map((s, k) => (
                  <li key={k}>{s}</li>
                ))}
              </ol>
            ) : (
              <ul key={j} className="list-disc space-y-1 pl-5">
                {b.list.map((s, k) => (
                  <li key={k}>{s}</li>
                ))}
              </ul>
            )
          )}
        </section>
      ))}
    </div>
  );
}
