import { updateOrganizationSchema } from '@voxera/validation';
import { OrganizationModel } from '../src/database/models/organization.model';
import { entitlementService } from '../src/modules/billing/entitlement.service';
import { getPublicBranding } from '../src/modules/organizations/branding.service';
import { renderReportPdf } from '../src/modules/reports/report-pdf';

const lean = (value: unknown) => ({ lean: () => Promise.resolve(value) }) as never;
const withFeatures = (features: string[]) =>
  jest.spyOn(entitlementService, 'getEntitlement').mockResolvedValue({ features } as never);

describe('White-label branding', () => {
  const org = {
    name: 'Acme Agency Pvt Ltd',
    logo: 'https://acme.example/logo.png',
    branding: { displayName: 'Acme Studio', primaryColor: '#0EA5E9', hidePoweredBy: true },
  };

  afterEach(() => jest.restoreAllMocks());

  it('applies custom branding when the plan includes it', async () => {
    jest.spyOn(OrganizationModel, 'findById').mockReturnValue(lean(org));
    withFeatures(['branding']);
    await expect(getPublicBranding('org-1')).resolves.toEqual({
      name: 'Acme Studio',
      logoUrl: 'https://acme.example/logo.png',
      primaryColor: '#0EA5E9',
      showPoweredBy: false,
    });
  });

  it('falls back to the plain org name and keeps "Powered by" after a downgrade', async () => {
    jest.spyOn(OrganizationModel, 'findById').mockReturnValue(lean(org));
    withFeatures([]);
    await expect(getPublicBranding('org-1')).resolves.toEqual({
      name: 'Acme Agency Pvt Ltd',
      logoUrl: 'https://acme.example/logo.png',
      primaryColor: null,
      showPoweredBy: true,
    });
  });

  it('validates the brand color and name length', () => {
    expect(updateOrganizationSchema.safeParse({ branding: { primaryColor: '#0EA5E9' } }).success).toBe(true);
    expect(updateOrganizationSchema.safeParse({ branding: { primaryColor: 'blue' } }).success).toBe(false);
    expect(updateOrganizationSchema.safeParse({ branding: { displayName: 'x'.repeat(61) } }).success).toBe(false);
  });

  it('omits the Voxera credit from white-labelled PDFs', async () => {
    const base = {
      title: 'Report',
      generatedAt: new Date().toISOString(),
      totals: { impressions: 0, engagements: 0, reach: 0, postsPublished: 0 },
      timeline: { categories: [], impressions: [], engagements: [] },
      posts: [],
      sections: [],
    };
    const branded = await renderReportPdf(base, { organizationName: 'Acme Studio', poweredBy: false });
    const unbranded = await renderReportPdf(base, { organizationName: 'Acme Studio' });
    // Footer text is written as a PDF string; the credit appears only when allowed.
    expect(branded.toString('latin1')).not.toMatch(/Made with Voxera/);
    expect(unbranded.toString('latin1').length).toBeGreaterThan(branded.toString('latin1').length);
  });
});
