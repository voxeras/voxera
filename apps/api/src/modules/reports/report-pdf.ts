import PDFDocument from 'pdfkit';

/**
 * Renders a generated report payload into a branded, paginated PDF.
 * Uses pdfkit's built-in Helvetica, so no font files or headless browser are needed.
 */

export interface ReportPdfBlock {
  id: string;
  type: string;
  title: string;
  config: Record<string, unknown>;
}

export interface ReportPdfPayload {
  title: string;
  description?: string;
  generatedAt: string;
  dateRange?: string | null;
  totals: { impressions: number; engagements: number; reach: number; postsPublished: number };
  timeline: { categories: string[]; impressions: number[]; engagements: number[] };
  posts: Array<{ text: string; provider: string; publishedAt: string | null; impressions: number; engagements: number }>;
  sections: Array<{ id: string; title: string; description?: string | null; blocks: ReportPdfBlock[] }>;
}

export interface ReportPdfOptions {
  organizationName?: string;
  accentColor?: string;
  /** Footer credit; white-label plans can turn it off. Defaults to true. */
  poweredBy?: boolean;
}

const PAGE_MARGIN = 48;
const FOOTER_HEIGHT = 28;
const INK = '#111827';
const MUTED = '#6B7280';
const BORDER = '#E5E7EB';
const SURFACE = '#F9FAFB';
const SECOND_SERIES = '#0EA5E9';

/** Standard PDF fonts only cover WinAnsi; drop anything else (emoji, CJK) instead of printing garbage. */
export function pdfSafeText(value: unknown): string {
  return String(value ?? '')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    // eslint-disable-next-line no-control-regex -- tab/newline are deliberately allowed through
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

export function formatCompact(value: unknown): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return pdfSafeText(value) || '0';
  const abs = Math.abs(num);
  if (abs >= 1e9) return `${(num / 1e9).toFixed(1).replace(/\.0$/, '')}B`;
  if (abs >= 1e6) return `${(num / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
  if (abs >= 1e4) return `${(num / 1e3).toFixed(1).replace(/\.0$/, '')}K`;
  return Math.round(num).toLocaleString('en-US');
}

/** Rounds an axis maximum up so four gridlines land on clean numbers (1, 2, 2.5 or 5 x 10^n per step). */
export function niceAxisMax(value: number): number {
  const rawStep = Math.max(value, 1) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rawStep) as number;
  return step * 4;
}

function describeRange(range?: string | null) {
  const days = Number(/^(\d+)d$/.exec(range || '')?.[1] || 30);
  return `Last ${days} days`;
}

function formatDate(iso: string | null | undefined) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function renderReportPdf(payload: ReportPdfPayload, options: ReportPdfOptions = {}): Promise<Buffer> {
  const accent = /^#[0-9a-f]{6}$/i.test(options.accentColor || '') ? (options.accentColor as string) : '#4F46E5';
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: PAGE_MARGIN, bottom: PAGE_MARGIN + FOOTER_HEIGHT, left: PAGE_MARGIN, right: PAGE_MARGIN },
    bufferPages: true,
    info: {
      Title: pdfSafeText(payload.title) || 'Report',
      Author: pdfSafeText(options.organizationName) || 'Voxera',
      Creator: options.poweredBy === false ? pdfSafeText(options.organizationName) || 'Report' : 'Voxera',
    },
  });

  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const left = PAGE_MARGIN;
  const contentWidth = doc.page.width - PAGE_MARGIN * 2;
  const bottomLimit = () => doc.page.height - PAGE_MARGIN - FOOTER_HEIGHT;

  const ensureSpace = (height: number) => {
    if (doc.y + height > bottomLimit()) {
      doc.addPage();
      doc.y = PAGE_MARGIN;
    }
  };

  // ---- Header band ----
  const headerHeight = 128;
  doc.rect(0, 0, doc.page.width, headerHeight).fill(accent);
  doc
    .fillColor('#FFFFFF')
    .font('Helvetica-Bold')
    .fontSize(10)
    .text((pdfSafeText(options.organizationName) || 'Voxera').toUpperCase(), left, 34, {
      width: contentWidth,
      characterSpacing: 1.2,
    });
  doc.font('Helvetica-Bold').fontSize(24).text(pdfSafeText(payload.title) || 'Report', left, 52, {
    width: contentWidth,
    height: 34,
    ellipsis: true,
  });
  doc
    .font('Helvetica')
    .fontSize(10)
    .fillColor('#FFFFFF', 0.85)
    .text(`${describeRange(payload.dateRange)}  ·  Generated ${formatDate(payload.generatedAt)}`, left, 92, {
      width: contentWidth,
    });
  doc.fillOpacity(1);
  doc.y = headerHeight + 24;

  const description = pdfSafeText(payload.description);
  if (description) {
    doc.font('Helvetica').fontSize(11).fillColor(MUTED).text(description, left, doc.y, { width: contentWidth });
    doc.moveDown(1);
  }

  // ---- KPI tiles ----
  const drawTiles = (tiles: Array<{ label: string; value: string; change?: string }>) => {
    const gap = 12;
    const perRow = Math.min(4, tiles.length);
    const tileWidth = (contentWidth - gap * (perRow - 1)) / perRow;
    const tileHeight = 64;
    for (let i = 0; i < tiles.length; i += perRow) {
      ensureSpace(tileHeight + 8);
      const rowY = doc.y;
      tiles.slice(i, i + perRow).forEach((tile, index) => {
        const x = left + index * (tileWidth + gap);
        doc.roundedRect(x, rowY, tileWidth, tileHeight, 6).fillAndStroke(SURFACE, BORDER);
        doc
          .fillColor(MUTED)
          .font('Helvetica')
          .fontSize(8.5)
          .text(tile.label.toUpperCase(), x + 12, rowY + 12, { width: tileWidth - 24, characterSpacing: 0.6, lineBreak: false, ellipsis: true });
        doc
          .fillColor(INK)
          .font('Helvetica-Bold')
          .fontSize(18)
          .text(tile.value, x + 12, rowY + 28, { width: tileWidth - 24, lineBreak: false, ellipsis: true });
        if (tile.change) {
          const positive = !tile.change.trim().startsWith('-');
          doc
            .fillColor(positive ? '#059669' : '#DC2626')
            .font('Helvetica')
            .fontSize(8.5)
            .text(tile.change, x + 12, rowY + 49, { width: tileWidth - 24, lineBreak: false });
        }
      });
      doc.y = rowY + tileHeight + 8;
    }
    doc.x = left;
    doc.moveDown(0.8);
  };

  const sectionHeading = (title: string, subtitle?: string | null) => {
    ensureSpace(60);
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(14).text(pdfSafeText(title), left, doc.y, { width: contentWidth });
    const sub = pdfSafeText(subtitle);
    if (sub) doc.fillColor(MUTED).font('Helvetica').fontSize(9.5).text(sub, { width: contentWidth });
    doc.moveDown(0.6);
  };

  const blockTitle = (title: string) => {
    const text = pdfSafeText(title);
    if (!text) return;
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(10.5).text(text, left, doc.y, { width: contentWidth });
    doc.moveDown(0.35);
  };

  // ---- Line chart ----
  const drawChart = (title: string, data: { categories?: unknown; impressions?: unknown; engagements?: unknown }) => {
    const categories = Array.isArray(data.categories) ? data.categories.map((c) => pdfSafeText(c)) : [];
    const series = [
      { name: 'Impressions', color: accent, values: Array.isArray(data.impressions) ? data.impressions.map(Number) : [] },
      { name: 'Engagements', color: SECOND_SERIES, values: Array.isArray(data.engagements) ? data.engagements.map(Number) : [] },
    ].filter((s) => s.values.length > 0);

    const chartHeight = 170;
    ensureSpace(chartHeight + 50);
    blockTitle(title);
    const top = doc.y;

    if (!series.length || categories.length < 2) {
      doc.roundedRect(left, top, contentWidth, 60, 6).fillAndStroke(SURFACE, BORDER);
      doc.fillColor(MUTED).font('Helvetica').fontSize(9.5).text('Not enough data for this period yet.', left, top + 24, {
        width: contentWidth,
        align: 'center',
      });
      doc.y = top + 72;
      doc.x = left;
      return;
    }

    const axisWidth = 40;
    const plotLeft = left + axisWidth;
    const plotWidth = contentWidth - axisWidth;
    const plotTop = top + 6;
    const plotHeight = chartHeight - 34;
    const max = niceAxisMax(Math.max(1, ...series.flatMap((s) => s.values.filter(Number.isFinite))));

    doc.font('Helvetica').fontSize(7.5);
    for (let i = 0; i <= 4; i += 1) {
      const y = plotTop + plotHeight - (plotHeight * i) / 4;
      doc.moveTo(plotLeft, y).lineTo(plotLeft + plotWidth, y).lineWidth(0.5).strokeColor(BORDER).stroke();
      doc.fillColor(MUTED).text(formatCompact((max * i) / 4), left, y - 4, { width: axisWidth - 6, align: 'right', lineBreak: false });
    }

    const stepX = plotWidth / Math.max(1, categories.length - 1);
    series.forEach((s) => {
      s.values.forEach((value, index) => {
        const x = plotLeft + index * stepX;
        const y = plotTop + plotHeight - (plotHeight * (Number.isFinite(value) ? value : 0)) / max;
        if (index === 0) doc.moveTo(x, y);
        else doc.lineTo(x, y);
      });
      doc.lineWidth(1.8).strokeColor(s.color).lineJoin('round').stroke();
    });

    const labelEvery = Math.max(1, Math.ceil(categories.length / 8));
    const lastIndex = categories.length - 1;
    categories.forEach((category, index) => {
      const isLast = index === lastIndex;
      if (index % labelEvery !== 0 && !isLast) return;
      // Skip a regular tick that would collide with the always-shown last label.
      if (!isLast && lastIndex - index < labelEvery * 0.75) return;
      const x = plotLeft + index * stepX;
      doc.fillColor(MUTED).text(category, x - 30, plotTop + plotHeight + 6, { width: 60, align: 'center', lineBreak: false });
    });

    let legendX = plotLeft;
    const legendY = plotTop + plotHeight + 20;
    series.forEach((s) => {
      doc.rect(legendX, legendY + 1, 8, 8).fill(s.color);
      doc.fillColor(INK).fontSize(8).text(s.name, legendX + 12, legendY, { lineBreak: false });
      legendX += 12 + doc.widthOfString(s.name) + 18;
    });

    doc.y = top + chartHeight + 12;
    doc.x = left;
  };

  // ---- Table ----
  const drawTable = (title: string, headers: string[], rows: unknown[][]) => {
    ensureSpace(80);
    blockTitle(title);
    if (!rows.length) {
      doc.fillColor(MUTED).font('Helvetica').fontSize(9.5).text('No posts published in this period.', left, doc.y);
      doc.moveDown(1);
      return;
    }

    const columnCount = headers.length;
    // First column (usually post text) gets the most room.
    const firstWidth = columnCount > 1 ? contentWidth * 0.5 : contentWidth;
    const otherWidth = columnCount > 1 ? (contentWidth - firstWidth) / (columnCount - 1) : 0;
    const widths = headers.map((_, i) => (i === 0 ? firstWidth : otherWidth));
    const isNumeric = headers.map((_, i) => i > 0 && rows.every((row) => row[i] == null || Number.isFinite(Number(row[i]))));
    const padX = 8;
    const headerHeight = 22;

    const drawHeader = () => {
      const y = doc.y;
      doc.rect(left, y, contentWidth, headerHeight).fill(SURFACE);
      let x = left;
      headers.forEach((header, i) => {
        doc
          .fillColor(MUTED)
          .font('Helvetica-Bold')
          .fontSize(8)
          .text(pdfSafeText(header).toUpperCase(), x + padX, y + 7, {
            width: widths[i] - padX * 2,
            align: isNumeric[i] ? 'right' : 'left',
            lineBreak: false,
            ellipsis: true,
          });
        x += widths[i];
      });
      doc.y = y + headerHeight;
    };

    drawHeader();
    rows.forEach((row) => {
      doc.font('Helvetica').fontSize(9);
      const cells = headers.map((_, i) => (isNumeric[i] ? formatCompact(row[i]) : pdfSafeText(row[i]) || '-'));
      const textHeight = Math.min(
        36,
        Math.max(...cells.map((cell, i) => doc.heightOfString(cell, { width: widths[i] - padX * 2 })))
      );
      const rowHeight = textHeight + 12;
      if (doc.y + rowHeight > bottomLimit()) {
        doc.addPage();
        doc.y = PAGE_MARGIN;
        drawHeader();
      }
      const y = doc.y;
      let x = left;
      cells.forEach((cell, i) => {
        doc.fillColor(INK).font('Helvetica').fontSize(9).text(cell, x + padX, y + 6, {
          width: widths[i] - padX * 2,
          height: textHeight,
          align: isNumeric[i] ? 'right' : 'left',
          ellipsis: true,
        });
        x += widths[i];
      });
      doc.moveTo(left, y + rowHeight).lineTo(left + contentWidth, y + rowHeight).lineWidth(0.5).strokeColor(BORDER).stroke();
      doc.y = y + rowHeight;
    });
    doc.x = left;
    doc.moveDown(1);
  };

  const drawText = (title: string, content: unknown) => {
    const text = pdfSafeText(content);
    ensureSpace(40);
    blockTitle(title);
    if (text) doc.fillColor(INK).font('Helvetica').fontSize(10).text(text, left, doc.y, { width: contentWidth, lineGap: 2 });
    doc.moveDown(1);
  };

  // ---- Overview, unless the report's own sections already show metric tiles ----
  const sections = payload.sections || [];
  const hasMetricBlocks = sections.some((section) => (section.blocks || []).some((block) => block.type === 'metric'));
  if (!hasMetricBlocks) {
    sectionHeading('Overview');
    drawTiles([
      { label: 'Impressions', value: formatCompact(payload.totals.impressions) },
      { label: 'Engagements', value: formatCompact(payload.totals.engagements) },
      { label: 'Reach', value: formatCompact(payload.totals.reach) },
      { label: 'Posts published', value: formatCompact(payload.totals.postsPublished) },
    ]);
  }

  // ---- Sections ----
  if (!sections.length) {
    drawChart('Performance over time', payload.timeline);
    drawTable(
      'Top posts',
      ['Post', 'Network', 'Impressions', 'Engagements'],
      payload.posts.slice(0, 10).map((post) => [post.text || 'Untitled', post.provider, post.impressions, post.engagements])
    );
  }

  sections.forEach((section) => {
    sectionHeading(section.title, section.description);
    const blocks = section.blocks || [];
    for (let i = 0; i < blocks.length; i += 1) {
      const block = blocks[i];
      const config = block.config || {};
      if (block.type === 'metric') {
        // Group consecutive metric blocks into one tile row.
        const tiles: Array<{ label: string; value: string; change?: string }> = [];
        while (i < blocks.length && blocks[i].type === 'metric') {
          const c = blocks[i].config || {};
          const change = c.metricChange != null && c.metricChange !== '' ? Number(c.metricChange) : null;
          tiles.push({
            label: pdfSafeText(c.metricLabel || blocks[i].title) || 'Metric',
            value: formatCompact(c.metricValue ?? 0),
            change: change != null && Number.isFinite(change) ? `${change >= 0 ? '+' : ''}${change}%` : undefined,
          });
          i += 1;
        }
        i -= 1;
        drawTiles(tiles);
      } else if (block.type === 'chart') {
        drawChart(block.title, (config.chartData as Record<string, unknown>) || payload.timeline);
      } else if (block.type === 'table') {
        const headers = Array.isArray(config.tableHeaders) ? config.tableHeaders.map(String) : ['Post', 'Network', 'Impressions', 'Engagements'];
        const rows = Array.isArray(config.tableRows) ? (config.tableRows as unknown[][]) : [];
        drawTable(block.title, headers, rows);
      } else if (block.type === 'text') {
        drawText(block.title, config.textContent);
      }
    }
  });

  // ---- Footer on every page ----
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i += 1) {
    doc.switchToPage(i);
    const y = doc.page.height - PAGE_MARGIN - 6;
    // Temporarily lift the bottom margin so footer text doesn't trigger a new page.
    const bottomMargin = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc.moveTo(left, y - 8).lineTo(left + contentWidth, y - 8).lineWidth(0.5).strokeColor(BORDER).stroke();
    doc
      .fillColor(MUTED)
      .font('Helvetica')
      .fontSize(8)
      .text(
        options.poweredBy === false ? pdfSafeText(payload.title) : `${pdfSafeText(payload.title)} · Made with Voxera`,
        left,
        y,
        { width: contentWidth / 2, lineBreak: false, ellipsis: true }
      );
    doc.text(`Page ${i - range.start + 1} of ${range.count}`, left + contentWidth / 2, y, {
      width: contentWidth / 2,
      align: 'right',
      lineBreak: false,
    });
    doc.page.margins.bottom = bottomMargin;
  }

  doc.end();
  return done;
}

/** Flat CSV of the top posts plus totals, for spreadsheet users. */
export function renderReportCsv(payload: ReportPdfPayload): Buffer {
  const escape = (value: unknown) => {
    const text = String(value ?? '');
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = [
    ['Report', payload.title],
    ['Date range', describeRange(payload.dateRange)],
    ['Generated', payload.generatedAt],
    ['Impressions', payload.totals.impressions],
    ['Engagements', payload.totals.engagements],
    ['Reach', payload.totals.reach],
    ['Posts published', payload.totals.postsPublished],
    [],
    ['Post', 'Network', 'Published at', 'Impressions', 'Engagements'],
    ...payload.posts.map((post) => [post.text, post.provider, post.publishedAt || '', post.impressions, post.engagements]),
  ];
  return Buffer.from(lines.map((line) => line.map(escape).join(',')).join('\n'), 'utf8');
}
