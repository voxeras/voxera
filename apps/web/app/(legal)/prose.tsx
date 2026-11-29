/** Typography for long-form legal text without pulling in a typography plugin. */
export function Prose({ title, updated, children }: { title: React.ReactNode; updated: string; children: React.ReactNode }) {
  return (
    <article className="space-y-4 text-[15px] leading-7 [&_a]:text-indigo-600 [&_a]:underline [&_h2]:mt-10 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-slate-900 dark:[&_h2]:text-white [&_h3]:mt-6 [&_h3]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{title}</h1>
      <p className="text-sm text-slate-500">Effective {updated}</p>
      {children}
    </article>
  );
}
