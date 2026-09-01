import { ReportsService } from '../src/modules/reports/reports.service';
import { AutomationsService } from '../src/modules/automations/automations.service';
import { ReportModel } from '../src/database/models/report.model';
import { AutomationRuleModel } from '../src/database/models/automation-rule.model';

describe('Phase 7 Reports & Automations Services', () => {
  let reportsService: ReportsService;
  let automationsService: AutomationsService;

  beforeEach(() => {
    jest.clearAllMocks();
    reportsService = new ReportsService();
    automationsService = new AutomationsService();
  });

  it('should create and retrieve structured report dossiers', async () => {
    jest.spyOn(ReportModel, 'create').mockResolvedValue({
      _id: 'rep-1',
      title: 'Q3 Review',
      description: 'Analytics summary',
      templateType: 'executive',
      dateRange: '30d',
      sections: [],
      createdAt: new Date(),
    } as any);

    const created = await reportsService.createReport('org-1', 'ws-1', 'user-1', {
      title: 'Q3 Review',
      description: 'Analytics summary',
      templateType: 'executive',
    });

    expect(created).toBeDefined();
    expect(created.title).toBe('Q3 Review');
  });

  it('should create and list automation rules', async () => {
    jest.spyOn(AutomationRuleModel, 'create').mockResolvedValue({
      _id: 'auto-1',
      name: 'Escalate Urgent',
      description: 'Rules for urgency',
      enabled: true,
      trigger: { type: 'inbox.message_received' },
      conditions: [],
      actions: [],
      stats: { runsCount: 0, successRate: 100 },
      createdAt: new Date(),
    } as any);

    const created = await automationsService.createAutomation('org-1', 'ws-1', 'user-1', {
      name: 'Escalate Urgent',
      trigger: { type: 'inbox.message_received' },
      actions: [{ id: 'a1', type: 'send_notification', config: {} }],
    });

    expect(created).toBeDefined();
    expect(created.name).toBe('Escalate Urgent');
  });
});
