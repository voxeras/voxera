import { reportsApi } from '../lib/api/reports';
import { mockApi } from './helpers/mock-api';

describe('Frontend Phase G: Reports & BI API', () => {
  it('lists reports and propagates server errors', async () => {
    mockApi({ 'GET /api/v1/reports': [{ id: 'rep-1', title: 'Monthly' }] });
    expect(await reportsApi.list()).toHaveLength(1);

    mockApi({ 'GET /api/v1/reports': { status: 500, error: { code: 'INTERNAL', message: 'boom' } } });
    await expect(reportsApi.list()).rejects.toMatchObject({ statusCode: 500 });
  });

  it('creates a report and retrieves it by id', async () => {
    const report = { id: 'rep-2', title: 'Q4 dossier' };
    const { calls } = mockApi({ 'POST /api/v1/reports': report, 'GET /api/v1/reports/rep-2': report });
    const created = await reportsApi.create({ title: 'Q4 dossier' } as any);
    expect(calls[0].body).toMatchObject({ title: 'Q4 dossier' });
    await expect(reportsApi.getById(created.id)).resolves.toEqual(report);
  });

  it('sends schedule settings to the schedule endpoint', async () => {
    const { calls } = mockApi({ 'POST /api/v1/reports/rep-1/schedule': { success: true } });
    await reportsApi.updateSchedule('rep-1', { frequency: 'weekly', recipients: ['a@b.co'], format: 'pdf' } as any);
    expect(calls[0].body).toMatchObject({ frequency: 'weekly', format: 'pdf' });
  });
});
