import { MetricsRegistry } from './registry';

/**
 * Formats all metrics from a MetricsRegistry into standard Prometheus text format.
 */
export function formatPrometheusMetrics(registry: MetricsRegistry): string {
  const lines: string[] = [];

  // 1. Counters
  for (const counter of registry.getCounters()) {
    lines.push(`# HELP ${counter.name} ${counter.help}`);
    lines.push(`# TYPE ${counter.name} counter`);
    const values = counter.getValues();
    if (values.length === 0) {
      lines.push(`${counter.name} 0`);
    } else {
      for (const { labels, value } of values) {
        const labelStr = labels ? `{${labels}}` : '';
        lines.push(`${counter.name}${labelStr} ${value}`);
      }
    }
  }

  // 2. Gauges
  for (const gauge of registry.getGauges()) {
    lines.push(`# HELP ${gauge.name} ${gauge.help}`);
    lines.push(`# TYPE ${gauge.name} gauge`);
    const values = gauge.getValues();
    if (values.length === 0) {
      lines.push(`${gauge.name} 0`);
    } else {
      for (const { labels, value } of values) {
        const labelStr = labels ? `{${labels}}` : '';
        lines.push(`${gauge.name}${labelStr} ${value}`);
      }
    }
  }

  // 3. Histograms
  for (const histogram of registry.getHistograms()) {
    lines.push(`# HELP ${histogram.name} ${histogram.help}`);
    lines.push(`# TYPE ${histogram.name} histogram`);
    const buckets = histogram.getBuckets();
    for (const entry of histogram.getValues()) {
      const baseLabel = entry.labels ? `${entry.labels},` : '';
      for (let i = 0; i < buckets.length; i++) {
        lines.push(`${histogram.name}_bucket{${baseLabel}le="${buckets[i]}"} ${entry.bucketCounts[i]}`);
      }
      lines.push(`${histogram.name}_bucket{${baseLabel}le="+Inf"} ${entry.count}`);
      lines.push(`${histogram.name}_sum{${entry.labels ? `{${entry.labels}}` : ''}} ${entry.sum}`);
      lines.push(`${histogram.name}_count{${entry.labels ? `{${entry.labels}}` : ''}} ${entry.count}`);
    }
  }

  return lines.join('\n') + '\n';
}
