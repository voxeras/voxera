import { CircuitBreaker, CircuitBreakerOpenError, defaultCircuitBreakerRegistry } from '@voxera/utils';

describe('Phase 9: Circuit Breaker & Resilience', () => {
  it('should initialize in CLOSED state and execute successful operations', async () => {
    const cb = new CircuitBreaker('test-service', { failureThreshold: 3, resetTimeoutMs: 1000 });
    expect(cb.getState()).toBe('CLOSED');

    const result = await cb.execute(async () => 'success_payload');
    expect(result).toBe('success_payload');
    expect(cb.getState()).toBe('CLOSED');
  });

  it('should trip to OPEN state when failure threshold is reached within rolling window', async () => {
    const cb = new CircuitBreaker('flaky-api', { failureThreshold: 3, resetTimeoutMs: 1000 });

    // 1st failure
    await expect(cb.execute(async () => { throw new Error('API 500'); })).rejects.toThrow('API 500');
    expect(cb.getState()).toBe('CLOSED');

    // 2nd failure
    await expect(cb.execute(async () => { throw new Error('API 502'); })).rejects.toThrow('API 502');
    expect(cb.getState()).toBe('CLOSED');

    // 3rd failure -> trips OPEN
    await expect(cb.execute(async () => { throw new Error('API 503'); })).rejects.toThrow('API 503');
    expect(cb.getState()).toBe('OPEN');

    // Subsequent call fails fast with CircuitBreakerOpenError without invoking the function
    const mockFn = jest.fn();
    await expect(cb.execute(mockFn)).rejects.toBeInstanceOf(CircuitBreakerOpenError);
    expect(mockFn).not.toHaveBeenCalled();
  });

  it('should transition to HALF_OPEN after cooldown and recover to CLOSED on consecutive successes', async () => {
    const cb = new CircuitBreaker('recovering-api', {
      failureThreshold: 2,
      resetTimeoutMs: 50, // fast cooldown for testing
      halfOpenMaxRequests: 2,
    });

    // Trip OPEN
    await expect(cb.execute(async () => { throw new Error('Fail 1'); })).rejects.toThrow();
    await expect(cb.execute(async () => { throw new Error('Fail 2'); })).rejects.toThrow();
    expect(cb.getState()).toBe('OPEN');

    // Wait for cooldown
    await new Promise((resolve) => setTimeout(resolve, 70));
    expect(cb.getState()).toBe('HALF_OPEN');

    // 1st successful probe in HALF_OPEN
    const res1 = await cb.execute(async () => 'probe_1');
    expect(res1).toBe('probe_1');
    expect(cb.getState()).toBe('HALF_OPEN');

    // 2nd successful probe in HALF_OPEN -> closes circuit
    const res2 = await cb.execute(async () => 'probe_2');
    expect(res2).toBe('probe_2');
    expect(cb.getState()).toBe('CLOSED');
  });

  it('should isolate states across different providers in the registry', async () => {
    const registry = defaultCircuitBreakerRegistry;

    const openai = registry.getOrCreate('openai', { failureThreshold: 2 });
    const anthropic = registry.getOrCreate('anthropic', { failureThreshold: 2 });

    // Trip openai
    await expect(openai.execute(async () => { throw new Error('OpenAI outage'); })).rejects.toThrow();
    await expect(openai.execute(async () => { throw new Error('OpenAI outage'); })).rejects.toThrow();
    expect(openai.getState()).toBe('OPEN');

    // Anthropic remains CLOSED and operational
    expect(anthropic.getState()).toBe('CLOSED');
    const claudeResult = await anthropic.execute(async () => 'Claude response');
    expect(claudeResult).toBe('Claude response');
  });
});
