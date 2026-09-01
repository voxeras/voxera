import { generateTraceId, generateSpanId, formatTraceParent, parseTraceParent, type TraceContext } from './w3c';
import { runWithContext, getContext, updateContext } from '../logger/context';

export interface SpanOptions {
  parentSpanId?: string;
  attributes?: Record<string, string | number | boolean>;
}

export class Span {
  public readonly traceId: string;
  public readonly spanId: string;
  public readonly parentSpanId?: string;
  public readonly name: string;
  public readonly startTime: number;
  public endTime?: number;
  public status: 'ok' | 'error' = 'ok';
  public attributes: Record<string, string | number | boolean> = {};
  public events: Array<{ name: string; timestamp: number; attributes?: Record<string, unknown> }> = [];

  constructor(name: string, traceId: string, parentSpanId?: string, attributes?: Record<string, string | number | boolean>) {
    this.name = name;
    this.traceId = traceId;
    this.spanId = generateSpanId();
    this.parentSpanId = parentSpanId;
    this.startTime = Date.now();
    if (attributes) {
      this.attributes = { ...attributes };
    }
  }

  public setAttribute(key: string, value: string | number | boolean): this {
    this.attributes[key] = value;
    return this;
  }

  public addEvent(name: string, attributes?: Record<string, unknown>): this {
    this.events.push({ name, timestamp: Date.now(), attributes });
    return this;
  }

  public recordError(error: unknown): this {
    this.status = 'error';
    if (error instanceof Error) {
      this.addEvent('exception', {
        'exception.type': error.name,
        'exception.message': error.message,
        'exception.stack': error.stack,
      });
    } else {
      this.addEvent('exception', { 'exception.message': String(error) });
    }
    return this;
  }

  public end(): void {
    if (!this.endTime) {
      this.endTime = Date.now();
    }
  }

  public toTraceParent(): string {
    return formatTraceParent({
      traceId: this.traceId,
      spanId: this.spanId,
      traceFlags: '01',
    });
  }
}

export interface TracerConfig {
  serviceName: string;
  enabled?: boolean;
  sampleRate?: number; // 0.0 to 1.0
}

export class Tracer {
  private readonly serviceName: string;
  private readonly enabled: boolean;
  private readonly sampleRate: number;

  constructor(config: TracerConfig) {
    this.serviceName = config.serviceName;
    this.enabled = config.enabled ?? process.env.OTEL_ENABLED !== 'false';
    this.sampleRate = config.sampleRate ?? 1.0;
  }

  /**
   * Starts a new root or child span within the current async context.
   */
  public startSpan(name: string, options?: SpanOptions): Span {
    const parentContext = getContext();
    const traceId = parentContext?.traceId || generateTraceId();
    const parentSpanId = options?.parentSpanId || parentContext?.spanId;

    const span = new Span(name, traceId, parentSpanId, {
      'service.name': this.serviceName,
      ...options?.attributes,
    });

    updateContext({ traceId, spanId: span.spanId });
    return span;
  }

  /**
   * Wraps an async function with span tracking and error recording.
   */
  public async trace<T>(name: string, fn: (span: Span) => Promise<T>, options?: SpanOptions): Promise<T> {
    if (!this.enabled || Math.random() > this.sampleRate) {
      const dummySpan = new Span(name, generateTraceId());
      return fn(dummySpan);
    }

    const span = this.startSpan(name, options);

    return runWithContext(
      {
        ...getContext(),
        traceId: span.traceId,
        spanId: span.spanId,
      },
      async () => {
        try {
          const result = await fn(span);
          span.status = 'ok';
          return result;
        } catch (error) {
          span.recordError(error);
          throw error;
        } finally {
          span.end();
        }
      }
    );
  }

  /**
   * Extracts W3C tracecontext from headers or generates fresh context.
   */
  public extractContext(headers?: Record<string, string | string[] | undefined>): TraceContext {
    const headerValue = headers?.['traceparent'] || headers?.['Traceparent'];
    const parsed = parseTraceParent(Array.isArray(headerValue) ? headerValue[0] : headerValue);
    if (parsed) return parsed;

    return {
      traceId: generateTraceId(),
      spanId: generateSpanId(),
      traceFlags: '01',
    };
  }
}
