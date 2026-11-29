import { ServiceCheckModel } from '@voxera/db/models/service-check.model';
import { IncidentModel } from '@voxera/db/models/incident.model';
import { getPublicStatus, overallState, resetStatusCache, uptimePercent } from '../src/modules/status/status.service';
import { mockQuery } from './setup/mock-query';

describe('status page maths', () => {
  it('counts only outage minutes against uptime', () => {
    expect(uptimePercent({ total: 1440, outage: 0 })).toBe(100);
    expect(uptimePercent({ total: 1440, outage: 2 })).toBe(99.86);
    expect(uptimePercent({ total: 0, outage: 0 })).toBeNull();
  });
  it('rolls component states up to the worst one', () => {
    expect(overallState(['operational', 'degraded'])).toBe('degraded');
    expect(overallState(['operational', 'outage', 'degraded'])).toBe('outage');
    expect(overallState(['unknown', 'unknown'])).toBe('unknown');
    expect(overallState(['operational', 'unknown'])).toBe('operational');
  });
});

describe('public status', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    resetStatusCache();
  });

  it('shows stale components as unknown and builds 90 daily bars', async () => {
    const now = new Date('2026-11-27T12:00:00Z');
    const agg = jest.spyOn(ServiceCheckModel, 'aggregate');
    agg.mockResolvedValueOnce([
      { _id: 'api', state: 'operational', checkedAt: new Date('2026-11-27T11:59:30Z') },
      { _id: 'web', state: 'operational', checkedAt: new Date('2026-11-27T11:30:00Z') },
    ] as never);
    agg.mockResolvedValueOnce([{ _id: { component: 'api', day: '2026-11-27' }, total: 720, outage: 3, degraded: 10 }] as never);
    jest.spyOn(IncidentModel, 'find').mockReturnValue(mockQuery([]));

    const data = (await getPublicStatus(now)) as any;
    const api = data.components.find((c: any) => c.id === 'api');
    const web = data.components.find((c: any) => c.id === 'web');
    expect(api.state).toBe('operational');
    expect(web.state).toBe('unknown');
    expect(api.history).toHaveLength(90);
    expect(api.history[89]).toMatchObject({ date: '2026-11-27', state: 'outage', uptime: 99.58 });
    expect(api.history[0].state).toBe('nodata');
    expect(api.uptime90d).toBe(99.58);
    expect(data.target).toBe(99.9);
  });
});
