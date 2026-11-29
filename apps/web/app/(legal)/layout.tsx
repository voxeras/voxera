import { T } from '@/components/i18n/t';
import Link from 'next/link';
import { LEGAL } from '../../lib/legal';

/** Public shell for legal pages: readable without signing in, no app chrome. */
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white text-slate-800 dark:bg-slate-950 dark:text-slate-200">
      <header className="border-b border-slate-200 dark:border-slate-800">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2 font-bold">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-black text-white">V</span>
            {LEGAL.product}
          </Link>
          <nav className="flex gap-4 text-sm text-slate-500">
            <Link href="/help" className="hover:text-slate-900 dark:hover:text-white"><T k="help.title" /></Link>
            <Link href="/privacy" className="hover:text-slate-900 dark:hover:text-white"><T k="ui.pinterest.privacy" /></Link>
            <Link href="/terms" className="hover:text-slate-900 dark:hover:text-white"><T k="ui.layout.terms" /></Link>
            <Link href="/data-deletion" className="hover:text-slate-900 dark:hover:text-white"><T k="ui.layout.dataDeletion" /></Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-6 py-10">{children}</main>
      <footer className="border-t border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-slate-800">
        © {new Date().getFullYear()} {LEGAL.entity}. Questions: {LEGAL.privacyEmail}
      </footer>
    </div>
  );
}
