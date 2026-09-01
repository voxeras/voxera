export type MetricLabels = Record<string, string | number | boolean>;

function serializeLabels(labels?: MetricLabels): string {
  if (!labels || Object.keys(labels).length === 0) return '';
  return Object.entries(labels)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}="${String(v).replace(/"/g, '\\"')}"`)
    .join(',');
}

export class Counter {
  private values = new Map<string, number>();

  constructor(
    public readonly name: string,
    public readonly help: string,
    public readonly labelNames: string[] = []
  ) {}

  public inc(labels?: MetricLabels, value = 1): void {
    if (value < 0) throw new Error('Counter can only increase');
    const key = serializeLabels(labels);
    const current = this.values.get(key) || 0;
    this.values.set(key, current + value);
  }

  public get(labels?: MetricLabels): number {
    const key = serializeLabels(labels);
    return this.values.get(key) || 0;
  }

  public getValues(): Array<{ labels: string; value: number }> {
    return Array.from(this.values.entries()).map(([labels, value]) => ({ labels, value }));
  }

  public reset(): void {
    this.values.clear();
  }
}

export class Gauge {
  private values = new Map<string, number>();

  constructor(
    public readonly name: string,
    public readonly help: string,
    public readonly labelNames: string[] = []
  ) {}

  public set(value: number, labels?: MetricLabels): void {
    const key = serializeLabels(labels);
    this.values.set(key, value);
  }

  public inc(labels?: MetricLabels, value = 1): void {
    const key = serializeLabels(labels);
    const current = this.values.get(key) || 0;
    this.values.set(key, current + value);
  }

  public dec(labels?: MetricLabels, value = 1): void {
    const key = serializeLabels(labels);
    const current = this.values.get(key) || 0;
    this.values.set(key, current - value);
  }

  public get(labels?: MetricLabels): number {
    const key = serializeLabels(labels);
    return this.values.get(key) || 0;
  }

  public getValues(): Array<{ labels: string; value: number }> {
    return Array.from(this.values.entries()).map(([labels, value]) => ({ labels, value }));
  }

  public reset(): void {
    this.values.clear();
  }
}

export class Histogram {
  private buckets: number[];
  private counts = new Map<string, { count: number; sum: number; bucketCounts: number[] }>();

  constructor(
    public readonly name: string,
    public readonly help: string,
    public readonly labelNames: string[] = [],
    buckets = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10]
  ) {
    this.buckets = buckets.sort((a, b) => a - b);
  }

  public observe(value: number, labels?: MetricLabels): void {
    const key = serializeLabels(labels);
    let entry = this.counts.get(key);
    if (!entry) {
      entry = { count: 0, sum: 0, bucketCounts: new Array(this.buckets.length).fill(0) };
      this.counts.set(key, entry);
    }

    entry.count += 1;
    entry.sum += value;

    for (let i = 0; i < this.buckets.length; i++) {
      if (value <= this.buckets[i]) {
        entry.bucketCounts[i] += 1;
      }
    }
  }

  public getBuckets(): number[] {
    return this.buckets;
  }

  public getValues(): Array<{
    labels: string;
    count: number;
    sum: number;
    bucketCounts: number[];
  }> {
    return Array.from(this.counts.entries()).map(([labels, data]) => ({ labels, ...data }));
  }

  public reset(): void {
    this.counts.clear();
  }
}

export class MetricsRegistry {
  private counters = new Map<string, Counter>();
  private gauges = new Map<string, Gauge>();
  private histograms = new Map<string, Histogram>();

  public counter(name: string, help: string, labelNames: string[] = []): Counter {
    if (!this.counters.has(name)) {
      this.counters.set(name, new Counter(name, help, labelNames));
    }
    return this.counters.get(name)!;
  }

  public gauge(name: string, help: string, labelNames: string[] = []): Gauge {
    if (!this.gauges.has(name)) {
      this.gauges.set(name, new Gauge(name, help, labelNames));
    }
    return this.gauges.get(name)!;
  }

  public histogram(name: string, help: string, labelNames: string[] = [], buckets?: number[]): Histogram {
    if (!this.histograms.has(name)) {
      this.histograms.set(name, new Histogram(name, help, labelNames, buckets));
    }
    return this.histograms.get(name)!;
  }

  public getCounters(): Counter[] {
    return Array.from(this.counters.values());
  }

  public getGauges(): Gauge[] {
    return Array.from(this.gauges.values());
  }

  public getHistograms(): Histogram[] {
    return Array.from(this.histograms.values());
  }

  public reset(): void {
    this.counters.forEach((c) => c.reset());
    this.gauges.forEach((g) => g.reset());
    this.histograms.forEach((h) => h.reset());
  }
}

export const defaultMetricsRegistry = new MetricsRegistry();
