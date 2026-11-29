import { formatCompact, pdfSafeText, renderReportCsv, renderReportPdf, ReportPdfPayload } from './report-pdf';

function samplePayload(overrides: Partial<ReportPdfPayload> = {}): ReportPdfPayload {
  const categories = Array.from({ length: 14 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);
  return {
    title: 'Monthly performance',
    description: 'How our channels performed this month.',
    generatedAt: '2026-11-25T10:00:00.000Z',
    dateRange: '30d',
    totals: { impressions: 182340, engagements: 9120, reach: 120400, postsPublished: 42 },
    timeline: {
      categories,
      impressions: categories.map((_, i) => 8000 + i * 650),
      engagements: categories.map((_, i) => 400 + (i % 4) * 90),
    },
    posts: Array.from({ length: 30 }, (_, i) => ({
      text: `Post number ${i + 1} with "quotes", commas, and an emoji 🚀`,
      provider: i % 2 ? 'linkedin' : 'instagram',
      publishedAt: '2026-11-10T09:00:00.000Z',
      impressions: 5000 - i * 100,
      engagements: 300 - i * 5,
    })),
    sections: [],
    ...overrides,
  };
}

function pageCount(pdf: Buffer) {
  return (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
}

describe('report-pdf', () => {
  it('renders a valid PDF with a default overview when the report has no sections', async () => {
    const pdf = await renderReportPdf(samplePayload(), { organizationName: 'Acme Co' });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.subarray(-6).toString()).toContain('%%EOF');
    expect(pageCount(pdf)).toBeGreaterThanOrEqual(1);
  });

  it('renders every block type and paginates long tables', async () => {
    const rows = Array.from({ length: 60 }, (_, i) => [`A fairly long post caption number ${i}`, 'x', i * 10, i]);
    const pdf = await renderReportPdf(
      samplePayload({
        sections: [
          {
            id: 's1',
            title: 'Highlights',
            description: 'Key numbers',
            blocks: [
              { id: 'm1', type: 'metric', title: 'Impressions', config: { metricLabel: 'Impressions', metricValue: 182340, metricChange: 12.5 } },
              { id: 'm2', type: 'metric', title: 'Engagements', config: { metricLabel: 'Engagements', metricValue: 9120, metricChange: -3 } },
              { id: 't1', type: 'text', title: 'Summary', config: { textContent: 'Strong month for video.' } },
              { id: 'c1', type: 'chart', title: 'Trend', config: {} },
              { id: 'tb', type: 'table', title: 'All posts', config: { tableHeaders: ['Post', 'Network', 'Impressions', 'Engagements'], tableRows: rows } },
            ],
          },
        ],
      })
    );
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pageCount(pdf)).toBeGreaterThan(1);
  });

  it('handles an empty period without throwing', async () => {
    const pdf = await renderReportPdf(
      samplePayload({
        totals: { impressions: 0, engagements: 0, reach: 0, postsPublished: 0 },
        timeline: { categories: [], impressions: [], engagements: [] },
        posts: [],
      })
    );
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('strips characters the built-in fonts cannot draw', () => {
    expect(pdfSafeText('Launch 🚀 “day” — café')).toBe('Launch "day" - café');
  });

  it('formats large numbers compactly', () => {
    expect(formatCompact(950)).toBe('950');
    expect(formatCompact(12500)).toBe('12.5K');
    expect(formatCompact(2_000_000)).toBe('2M');
  });

  it('escapes CSV fields', () => {
    const csv = renderReportCsv(samplePayload()).toString('utf8');
    expect(csv).toContain('"Post number 1 with ""quotes"", commas, and an emoji 🚀"');
    expect(csv.split('\n')[8]).toBe('Post,Network,Published at,Impressions,Engagements');
  });
});
