import { T } from '@/components/i18n/t';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { HELP_ARTICLES, helpArticle } from '../../../../lib/help/articles';
import { HelpArticleBody } from '../../../../components/help/help-article';
import { LEGAL } from '../../../../lib/legal';

export function generateStaticParams() {
  return HELP_ARTICLES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = helpArticle((await params).slug);
  return a ? { title: `${a.title} · ${LEGAL.product} help`, description: a.summary } : {};
}

export default async function HelpArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const article = helpArticle((await params).slug);
  if (!article) notFound();
  const related = HELP_ARTICLES.filter((a) => a.category === article.category && a.slug !== article.slug).slice(0, 3);
  return (
    <article className="space-y-6">
      <nav className="text-sm">
        <Link href="/help" className="text-indigo-600">
          ← Help
        </Link>
        <span className="text-slate-400"> · {article.categoryLabel}</span>
      </nav>
      <header>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white"><T k={article.title} /></h1>
        <p className="mt-2 text-slate-500">{article.summary}</p>
      </header>
      <HelpArticleBody article={article} />
      {related.length ? (
        <aside className="border-t border-slate-200 pt-6 dark:border-slate-800">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400"><T k="ui.helpSlug.related" /></h2>
          <ul className="mt-2 space-y-1">
            {related.map((a) => (
              <li key={a.slug}>
                <Link href={`/help/${a.slug}`} className="text-indigo-600">
                  <T k={a.title} />
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      ) : null}
    </article>
  );
}
