import PDFDocument from 'pdfkit';
import { pdfSafeText } from '../reports/report-pdf';

export interface ReviewReportInput {
  reviews: Array<{ provider: string; source: string; rating: number | null; recommendation: 'positive' | 'negative' | null; text: string; reviewedAt: Date; reply: { at: Date } | null; authorName?: string }>;
}

const PROVIDER_LABEL: Record<string, string> = { google_business: 'Google', facebook: 'Facebook', trustpilot: 'Trustpilot', yelp: 'Yelp' };

// Common words that say nothing about why a review is negative.
const STOP = new Set(
  'a an and are as at be been but by can could did do does dont for from had has have he her here him his how i if in into is it its just me more most my no not of on once one only or our out over said she so some than that the their them then there these they this to too up us very was we were what when where which who why will with would you your get got go went also all any been being even ever really place time back service'.split(
    ' '
  )
);

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
};
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Words and two-word phrases that come up most in 1–2 star reviews. */
export function lowRatingThemes(texts: string[], limit = 8) {
  const counts = new Map<string, number>();
  for (const text of texts) {
    const words = text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s']/gu, ' ')
      .split(/\s+/)
      .map((w) => w.replace(/^'+|'+$/g, ''))
      .filter((w) => w.length > 2 && !STOP.has(w));
    // Count each term once per review so one long rant doesn't dominate.
    const seen = new Set<string>();
    words.forEach((w, i) => {
      seen.add(w);
      if (words[i + 1]) seen.add(`${w} ${words[i + 1]}`);
    });
    for (const term of seen) counts.set(term, (counts.get(term) || 0) + 1);
  }
  return [...counts.entries()]
    .filter(([term, n]) => n >= 2 || (texts.length < 4 && n >= 1 && term.includes(' ')))
    .sort((a, b) => b[1] - a[1] || b[0].split(' ').length - a[0].split(' ').length)
    .slice(0, limit)
    .map(([term, count]) => ({ term, count }));
}

export function buildReviewReport(input: ReviewReportInput, now = new Date()) {
  const { reviews } = input;
  const isLow = (r: ReviewReportInput['reviews'][number]) => (r.rating !== null && r.rating <= 2) || r.recommendation === 'negative';
  const rated = reviews.filter((r) => r.rating !== null);
  const replied = reviews.filter((r) => r.reply);
  const hours = replied.map((r) => (new Date(r.reply!.at).getTime() - new Date(r.reviewedAt).getTime()) / 3_600_000).filter((h) => h >= 0);

  const months = new Map<string, { count: number; ratingSum: number; rated: number }>();
  for (const r of reviews) {
    const d = new Date(r.reviewedAt);
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const m = months.get(key) || { count: 0, ratingSum: 0, rated: 0 };
    m.count++;
    if (r.rating !== null) {
      m.ratingSum += r.rating;
      m.rated++;
    }
    months.set(key, m);
  }

  const sources = new Map<string, typeof reviews>();
  for (const r of reviews) {
    const key = `${r.provider}|${r.source}`;
    sources.set(key, [...(sources.get(key) || []), r]);
  }

  const low = reviews.filter(isLow);
  return {
    generatedAt: now.toISOString(),
    total: reviews.length,
    averageRating: rated.length ? round1(rated.reduce((n, r) => n + (r.rating || 0), 0) / rated.length) : null,
    distribution: [5, 4, 3, 2, 1].map((stars) => ({ stars, count: rated.filter((r) => r.rating === stars).length })),
    responseRate: reviews.length ? Math.round((replied.length / reviews.length) * 100) : null,
    medianResponseHours: hours.length ? round1(median(hours)!) : null,
    trend: [...months.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, m]) => ({ month, count: m.count, averageRating: m.rated ? round1(m.ratingSum / m.rated) : null })),
    bySource: [...sources.entries()].map(([key, rows]) => {
      const [provider, source] = key.split('|');
      const r = rows.filter((x) => x.rating !== null);
      return {
        provider: provider!,
        source: source!,
        count: rows.length,
        averageRating: r.length ? round1(r.reduce((n, x) => n + (x.rating || 0), 0) / r.length) : null,
        responseRate: Math.round((rows.filter((x) => x.reply).length / rows.length) * 100),
      };
    }),
    lowCount: low.length,
    themes: lowRatingThemes(low.map((r) => r.text).filter(Boolean)),
    recentLow: low
      .sort((a, b) => new Date(b.reviewedAt).getTime() - new Date(a.reviewedAt).getTime())
      .slice(0, 5)
      .map((r) => ({ provider: r.provider, rating: r.rating, text: r.text.slice(0, 300), reviewedAt: new Date(r.reviewedAt).toISOString(), replied: Boolean(r.reply) })),
  };
}

export type ReviewReport = ReturnType<typeof buildReviewReport>;

const INK = '#111827';
const MUTED = '#6B7280';
const BORDER = '#E5E7EB';

export function renderReviewReportPdf(report: ReviewReport, opts: { title: string; periodLabel: string; accentColor?: string; poweredBy?: boolean }): Promise<Buffer> {
  const accent = /^#[0-9a-f]{6}$/i.test(opts.accentColor || '') ? opts.accentColor! : '#4F46E5';
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48, info: { Title: pdfSafeText(opts.title) } });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    const left = 48;
    const width = doc.page.width - 96;
    const ensure = (h: number) => {
      if (doc.y + h > doc.page.height - 60) doc.addPage();
    };
    const heading = (t: string) => {
      ensure(40);
      doc.moveDown(0.8).fillColor(INK).font('Helvetica-Bold').fontSize(13).text(t, left, doc.y);
      doc.moveDown(0.3);
    };

    doc.rect(0, 0, doc.page.width, 6).fill(accent);
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(20).text(pdfSafeText(opts.title), left, 36);
    doc.font('Helvetica').fontSize(10).fillColor(MUTED).text(`${pdfSafeText(opts.periodLabel)} - generated ${new Date(report.generatedAt).toUTCString().slice(0, 16)}`);

    // KPI row
    const kpis: Array<[string, string]> = [
      ['Reviews', String(report.total)],
      ['Average rating', report.averageRating === null ? '-' : `${report.averageRating} / 5`],
      ['Response rate', report.responseRate === null ? '-' : `${report.responseRate}%`],
      ['Median response', report.medianResponseHours === null ? '-' : report.medianResponseHours < 48 ? `${report.medianResponseHours} h` : `${round1(report.medianResponseHours / 24)} days`],
    ];
    const boxW = (width - 3 * 8) / 4;
    const top = doc.y + 14;
    kpis.forEach(([label, value], i) => {
      const x = left + i * (boxW + 8);
      doc.roundedRect(x, top, boxW, 54, 6).strokeColor(BORDER).lineWidth(1).stroke();
      doc.fillColor(MUTED).font('Helvetica').fontSize(8).text(label.toUpperCase(), x + 10, top + 10, { width: boxW - 20 });
      doc.fillColor(INK).font('Helvetica-Bold').fontSize(16).text(value, x + 10, top + 24, { width: boxW - 20 });
    });
    doc.y = top + 66;

    heading('Rating distribution');
    const maxCount = Math.max(1, ...report.distribution.map((d) => d.count));
    for (const d of report.distribution) {
      ensure(18);
      const y = doc.y;
      doc.fillColor(INK).font('Helvetica').fontSize(9).text(`${d.stars} star${d.stars === 1 ? '' : 's'}`, left, y, { width: 50 });
      const barW = ((width - 110) * d.count) / maxCount;
      doc.rect(left + 56, y + 1, width - 110, 9).fill('#F3F4F6');
      if (barW > 0) doc.rect(left + 56, y + 1, barW, 9).fill(d.stars <= 2 ? '#DC2626' : accent);
      doc.fillColor(MUTED).text(String(d.count), left + width - 46, y, { width: 46, align: 'right' });
      doc.y = y + 16;
    }

    if (report.trend.length) {
      heading('By month');
      for (const t of report.trend) {
        ensure(16);
        const y = doc.y;
        doc.fillColor(INK).font('Helvetica').fontSize(9).text(t.month, left, y, { width: 80 });
        doc.text(`${t.count} review${t.count === 1 ? '' : 's'}`, left + 90, y, { width: 100 });
        doc.fillColor(MUTED).text(t.averageRating === null ? 'no star ratings' : `average ${t.averageRating}`, left + 200, y, { width: 150 });
        doc.y = y + 14;
      }
    }

    if (report.bySource.length) {
      heading('By source');
      for (const s of report.bySource) {
        ensure(16);
        const y = doc.y;
        doc.fillColor(INK).font('Helvetica').fontSize(9).text(pdfSafeText(`${PROVIDER_LABEL[s.provider] || s.provider}: ${s.source}`), left, y, { width: 220 });
        doc.text(`${s.count} reviews`, left + 230, y, { width: 80 });
        doc.text(s.averageRating === null ? '-' : `avg ${s.averageRating}`, left + 310, y, { width: 70 });
        doc.fillColor(MUTED).text(`${s.responseRate}% answered`, left + 380, y, { width: 100 });
        doc.y = y + 14;
      }
    }

    heading('What low ratings mention');
    if (!report.lowCount) {
      doc.fillColor(MUTED).font('Helvetica').fontSize(9).text('No 1-2 star or negative reviews in this period.', left);
    } else {
      doc.fillColor(MUTED).font('Helvetica').fontSize(9).text(`${report.lowCount} low rating${report.lowCount === 1 ? '' : 's'}. Most-mentioned words and phrases:`, left);
      doc.moveDown(0.3);
      doc.fillColor(INK).text(report.themes.length ? report.themes.map((t) => `${pdfSafeText(t.term)} (${t.count})`).join('   ') : 'Too few reviews with text to show themes.', left, doc.y, { width });
      for (const r of report.recentLow) {
        ensure(50);
        doc.moveDown(0.6);
        doc.fillColor(MUTED).fontSize(8).text(`${PROVIDER_LABEL[r.provider] || r.provider} - ${r.rating === null ? 'negative' : `${r.rating} star`} - ${r.reviewedAt.slice(0, 10)}${r.replied ? ' - answered' : ' - not answered'}`, left);
        doc.fillColor(INK).fontSize(9).text(`"${pdfSafeText(r.text) || '(rating only)'}"`, left, doc.y, { width });
      }
    }

    if (opts.poweredBy !== false) {
      doc.fillColor(MUTED).fontSize(7).text('Made with Voxera', left, doc.page.height - 40, { width, align: 'right', lineBreak: false });
    }
    doc.end();
  });
}
