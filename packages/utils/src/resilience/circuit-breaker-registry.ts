import { CircuitBreaker, type CircuitBreakerOptions, type CircuitState } from './circuit-breaker';

export class CircuitBreakerRegistry {
  private breakers = new Map<string, CircuitBreaker>();

  public getOrCreate(name: string, options?: CircuitBreakerOptions): CircuitBreaker {
    if (!this.breakers.has(name)) {
      this.breakers.set(name, new CircuitBreaker(name, options));
    }
    return this.breakers.get(name)!;
  }

  public async execute<T>(name: string, fn: () => Promise<T>, options?: CircuitBreakerOptions): Promise<T> {
    const breaker = this.getOrCreate(name, options);
    return breaker.execute(fn);
  }

  public getState(name: string): CircuitState {
    const breaker = this.breakers.get(name);
    return breaker ? breaker.getState() : 'CLOSED';
  }

  public getAllStats(): Array<{
    name: string;
    state: CircuitState;
    recentFailures: number;
    lastStateChange: string;
  }> {
    return Array.from(this.breakers.values()).map((b) => b.getStats());
  }

  public reset(name: string): void {
    this.breakers.get(name)?.reset();
  }

  public resetAll(): void {
    this.breakers.forEach((b) => b.reset());
  }
}

export const defaultCircuitBreakerRegistry = new CircuitBreakerRegistry();
