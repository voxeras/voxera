import { SafeFormulaEvaluator, MetricNormalizer } from '@voxera/data-platform';

describe('Phase 10: Data Platform & Sandboxed Formula Evaluator', () => {
  it('should parse and evaluate arithmetic expressions with operator precedence', () => {
    // 2 + 3 * 4 = 14
    expect(SafeFormulaEvaluator.evaluate('2 + 3 * 4')).toBe(14);
    // (2 + 3) * 4 = 20
    expect(SafeFormulaEvaluator.evaluate('(2 + 3) * 4')).toBe(20);
    // Exponentiation: 2 ^ 3 = 8
    expect(SafeFormulaEvaluator.evaluate('2 ^ 3')).toBe(8);
  });

  it('should evaluate custom formulas with variables safely', () => {
    const vars = {
      likes: 150,
      comments: 50,
      shares: 20,
      impressions: 5000,
    };

    // ((likes + comments + shares) / impressions) * 100
    // ((150 + 50 + 20) / 5000) * 100 = (220 / 5000) * 100 = 4.4
    const result = SafeFormulaEvaluator.evaluate(
      '((likes + comments + shares) / impressions) * 100',
      vars
    );

    expect(result).toBeCloseTo(4.4, 2);
  });

  it('should protect against division by zero by returning 0 without throwing or returning Infinity', () => {
    const vars = {
      engagement: 100,
      reach: 0,
    };

    const result = SafeFormulaEvaluator.evaluate('(engagement / reach) * 100', vars);
    expect(result).toBe(0);
    expect(Number.isFinite(result)).toBe(true);
  });

  it('should extract variables from formula strings for dependency tracking', () => {
    const vars = SafeFormulaEvaluator.extractVariables(
      '(clicks + conversions * 2) / (impressions - bounces)'
    );
    expect(vars).toContain('clicks');
    expect(vars).toContain('conversions');
    expect(vars).toContain('impressions');
    expect(vars).toContain('bounces');
  });

  it('should normalize heterogeneous social metrics into standard snapshots', () => {
    const rawInstagram = {
      likes: 340,
      comments: 45,
      impressions: 4800,
      reach: 3200,
      saves: 88,
      videoViews: 1200,
    };

    const snapshot = MetricNormalizer.normalize('instagram', rawInstagram, {
      organizationId: 'org-1',
      workspaceId: 'ws-1',
      socialProviderAccountId: 'sa-ig-1',
      metricDate: new Date('2026-08-28'),
    });

    expect(snapshot.provider).toBe('instagram');
    expect(snapshot.metrics.likes).toBe(340);
    expect(snapshot.metrics.comments).toBe(45);
    expect(snapshot.metrics.impressions).toBe(4800);
    expect(snapshot.metrics.reach).toBe(3200);
    expect(snapshot.metrics.engagement).toBe(473); // likes + comments + shares + saves
  });
});
