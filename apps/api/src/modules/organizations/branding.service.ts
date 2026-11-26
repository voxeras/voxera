import { OrganizationModel } from '../../database/models/organization.model';
import { entitlementService } from '../billing/entitlement.service';

/** What a client (not a Voxera user) sees on approval links, the client portal, bio pages and reports. */
export interface PublicBranding {
  name: string;
  logoUrl: string | null;
  primaryColor: string | null;
  showPoweredBy: boolean;
}

const DEFAULT_COLOR = '#4F46E5';

/**
 * Resolves the organization's client-facing branding. Custom branding only applies while
 * the plan includes it; after a downgrade, pages quietly fall back to the plain org name.
 */
export async function getPublicBranding(organizationId: string): Promise<PublicBranding> {
  const org = (await OrganizationModel.findById(organizationId).lean()) as {
    name?: string;
    logo?: string | null;
    branding?: { displayName?: string | null; primaryColor?: string | null; hidePoweredBy?: boolean };
  } | null;
  const name = org?.name || 'Voxera';
  let entitled = false;
  try {
    entitled = (await entitlementService.getEntitlement(organizationId)).features.includes('branding');
  } catch {
    entitled = false;
  }
  if (!entitled) {
    return { name, logoUrl: org?.logo || null, primaryColor: null, showPoweredBy: true };
  }
  return {
    name: org?.branding?.displayName?.trim() || name,
    logoUrl: org?.logo || null,
    primaryColor: org?.branding?.primaryColor || null,
    showPoweredBy: !org?.branding?.hidePoweredBy,
  };
}

export function brandColor(branding: PublicBranding): string {
  return branding.primaryColor || DEFAULT_COLOR;
}
