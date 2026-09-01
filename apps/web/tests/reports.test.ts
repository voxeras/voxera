import { reportsApi } from '../lib/api/reports';

describe('Frontend Phase G: Reports & BI API', () => {
  it('should list configured analytical reports', async () => {
    const list = await reportsApi.list();
    expect(list).toBeDefined();
    expect(list.length).toBeGreaterThan(0);
    expect(list[0].sections).toBeDefined();
  });

  it('should create and retrieve custom report dossier', async () => {
    const created = await reportsApi.create({
      title: 'Automated Test Report',
      dateRange: '30d',
      sections: [],
    });
    expect(created).toBeDefined();
    expect(created.id).toBeDefined();

    const fetched = await reportsApi.getById(created.id);
    expect(fetched).toBeDefined();
  });

  it('should update scheduled report configuration', async () => {
    const result = await reportsApi.updateSchedule('rep-1', {
      frequency: 'weekly',
      time: '10:00',
      recipients: ['exec@voxera.com'],
      format: 'pdf',
      enabled: true,
    });
    expect(result.success).toBe(true);
  });
});
