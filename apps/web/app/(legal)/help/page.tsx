import { T } from '@/components/i18n/t';
import Link from 'next/link';
import type { Metadata } from 'next';
import { HELP_ARTICLES } from '../../../lib/help/articles';
import { LEGAL } from '../../../lib/legal';

export const metadata: Metadata = { title: `Help · ${LEGAL.product}`, description: `How to use ${LEGAL.product}: publishing, inbox, reviews, ads and more.` };

const ORDER = ['Getting started', 'Publishing', 'Engagement', 'Growth', 'Account'] as const;

export default function HelpIndex() {
  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white"><T k="help.title" /></h1>
        <p className="mt-2 text-slate-500">Guides for every part of {LEGAL.product}. In the app, select ? in the top bar for help with the page you&apos;re on.</p>
      </div>
      {ORDER.map((category) => {
        const items = HELP_ARTICLES.filter((a) => a.category === category);
        if (!items.length) return null;
        return (
          <section key={category} className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">{category}</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {items.map((a) => (
                <li key={a.slug}>
                  <Link href={`/help/${a.slug}`} className="block h-full rounded-2xl border border-slate-200 p-4 hover:border-indigo-300 dark:border-slate-800">
                    <span className="block font-semibold text-slate-900 dark:text-white"><T k={a.title} /></span>
                    <span className="mt-1 block text-sm text-slate-500">{a.summary}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
