export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface CircuitBreakerOptions {
  failureThreshold?: number;     // Number of failures before tripping OPEN (default: 5)
  resetTimeoutMs?: number;       // Cooldown duration in ms before HALF_OPEN probe (default: 30000)
  halfOpenMaxRequests?: number;  // Number of probe requests allowed in HALF_OPEN (default: 3)
  rollingWindowMs?: number;      // Rolling window for counting failures (default: 60000)
  onStateChange?: (from: CircuitState, to: CircuitState, name: string) => void;
}

export class CircuitBreakerOpenError extends Error {
  constructor(public readonly serviceName: string, public readonly resetTimeMs: number) {
    super(`Circuit breaker for '${serviceName}' is OPEN. Cooldown active for ${Math.ceil(resetTimeMs / 1000)}s.`);
    this.name = 'CircuitBreakerOpenError';
  }
}

export class CircuitBreaker {
  public readonly name: string;
  private state: CircuitState = 'CLOSED';
  private failureTimestamps: number[] = [];
  private lastStateChangeTime: number = Date.now();
  private halfOpenSuccesses = 0;
  private halfOpenRequests = 0;

  private readonly failureThreshold: number;
  private readonly resetTimeoutMs: number;
  private readonly halfOpenMaxRequests: number;
  private readonly rollingWindowMs: number;
  private readonly onStateChange?: (from: CircuitState, to: CircuitState, name: string) => void;

  constructor(name: string, options: CircuitBreakerOptions = {}) {
    this.name = name;
    this.failureThreshold = options.failureThreshold ?? 5;
    this.resetTimeoutMs = options.resetTimeoutMs ?? 30000;
    this.halfOpenMaxRequests = options.halfOpenMaxRequests ?? 3;
    this.rollingWindowMs = options.rollingWindowMs ?? 60000;
    this.onStateChange = options.onStateChange;
  }

  public getState(): CircuitState {
    const now = Date.now();
    if (this.state === 'OPEN' && now - this.lastStateChangeTime >= this.resetTimeoutMs) {
      this.transitionTo('HALF_OPEN');
    }
    return this.state;
  }

  private transitionTo(newState: CircuitState): void {
    if (this.state === newState) return;
    const oldState = this.state;
    this.state = newState;
    this.lastStateChangeTime = Date.now();
    if (newState === 'HALF_OPEN') {
      this.halfOpenRequests = 0;
      this.halfOpenSuccesses = 0;
    } else if (newState === 'CLOSED') {
      this.failureTimestamps = [];
      this.halfOpenRequests = 0;
      this.halfOpenSuccesses = 0;
    }
    this.onStateChange?.(oldState, newState, this.name);
  }

  public async execute<T>(fn: () => Promise<T>): Promise<T> {
    const currentState = this.getState();

    if (currentState === 'OPEN') {
      const remainingCooldown = Math.max(0, this.resetTimeoutMs - (Date.now() - this.lastStateChangeTime));
      throw new CircuitBreakerOpenError(this.name, remainingCooldown);
    }

    if (currentState === 'HALF_OPEN') {
      if (this.halfOpenRequests >= this.halfOpenMaxRequests) {
        throw new CircuitBreakerOpenError(this.name, this.resetTimeoutMs);
      }
      this.halfOpenRequests += 1;
    }

    try {
      const result = await fn();
      this.recordSuccess();
      return result;
    } catch (error) {
      this.recordFailure();
      throw error;
    }
  }

  public recordSuccess(): void {
    if (this.state === 'HALF_OPEN') {
      this.halfOpenSuccesses += 1;
      if (this.halfOpenSuccesses >= this.halfOpenMaxRequests) {
        this.transitionTo('CLOSED');
      }
    }
  }

  public recordFailure(): void {
    const now = Date.now();
    if (this.state === 'HALF_OPEN') {
      // In HALF_OPEN, any failure immediately trips back to OPEN
      this.transitionTo('OPEN');
      return;
    }

    // In CLOSED state, record failure within rolling window
    this.failureTimestamps.push(now);
    const windowStart = now - this.rollingWindowMs;
    this.failureTimestamps = this.failureTimestamps.filter((t) => t >= windowStart);

    if (this.failureTimestamps.length >= this.failureThreshold) {
      this.transitionTo('OPEN');
    }
  }

  public reset(): void {
    this.transitionTo('CLOSED');
  }

  public getStats(): {
    name: string;
    state: CircuitState;
    recentFailures: number;
    lastStateChange: string;
  } {
    return {
      name: this.name,
      state: this.getState(),
      recentFailures: this.failureTimestamps.length,
      lastStateChange: new Date(this.lastStateChangeTime).toISOString(),
    };
  }
}
