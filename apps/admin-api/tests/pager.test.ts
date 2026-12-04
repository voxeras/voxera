import { dedupKey, Pager } from '../src/modules/monitoring/pager';

const logger = { info: jest.fn(), error: jest.fn() };
const down = { component: 'api' as const, state: 'outage' as const, latencyMs: null, detail: 'HTTP 502' };
const up = { component: 'api' as const, state: 'operational' as const, latencyMs: 20 };
const body = (call: unknown[]) => JSON.parse((call[1] as { body: string }).body);

describe('pager', () => {
  it('does nothing without a key', async () => {
    const fetchImpl = jest.fn();
    const p = new Pager({ logger, fetchImpl: fetchImpl as never });
    expect(p.enabled).toBe(false);
    await p.handle({ api: 'operational' }, [down]);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('triggers PagerDuty on outage and resolves on recovery with the same dedup key', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({ ok: true });
    const p = new Pager({ pagerDutyRoutingKey: 'rk', adminUrl: 'https://admin.voxera.test', logger, fetchImpl: fetchImpl as never });
    await p.handle({ api: 'operational' }, [down]);
    await p.handle({ api: 'outage' }, [up]);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls[0][0]).toBe('https://events.pagerduty.com/v2/enqueue');
    expect(body(fetchImpl.mock.calls[0])).toMatchObject({ routing_key: 'rk', event_action: 'trigger', dedup_key: dedupKey('api'), payload: { severity: 'critical', summary: 'Voxera API is down: HTTP 502' } });
    expect(body(fetchImpl.mock.calls[1])).toMatchObject({ event_action: 'resolve', dedup_key: dedupKey('api') });
  });

  it('only pages for outages, not degraded components', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({ ok: true });
    const p = new Pager({ pagerDutyRoutingKey: 'rk', logger, fetchImpl: fetchImpl as never });
    await p.handle({ api: 'operational' }, [{ ...up, state: 'degraded' }]);
    await p.handle({ api: 'degraded' }, [up]);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('opens and closes an Opsgenie alert by alias, on the EU endpoint when set', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({ ok: true });
    const p = new Pager({ opsgenieApiKey: 'gk', opsgenieApiUrl: 'https://api.eu.opsgenie.com', logger, fetchImpl: fetchImpl as never });
    await p.handle({ api: 'operational' }, [down]);
    await p.handle({ api: 'outage' }, [up]);
    expect(fetchImpl.mock.calls[0][0]).toBe('https://api.eu.opsgenie.com/v2/alerts');
    expect(fetchImpl.mock.calls[0][1].headers.Authorization).toBe('GenieKey gk');
    expect(body(fetchImpl.mock.calls[0])).toMatchObject({ alias: dedupKey('api'), priority: 'P1' });
    expect(fetchImpl.mock.calls[1][0]).toBe(`https://api.eu.opsgenie.com/v2/alerts/${dedupKey('api')}/close?identifierType=alias`);
  });

  it('logs and carries on when the pager is unreachable', async () => {
    const p = new Pager({ pagerDutyRoutingKey: 'rk', logger, fetchImpl: jest.fn().mockRejectedValue(new Error('offline')) as never });
    await expect(p.handle({ api: 'operational' }, [down])).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalled();
  });
});
