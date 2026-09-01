export type SupportedRegion = 'us-east' | 'us-west' | 'eu-west' | 'ap-south';

export interface TenantRegionPolicy {
  organizationId: string;
  primaryRegion: SupportedRegion;
  allowedRegions: SupportedRegion[];
  failoverRegions: SupportedRegion[];
  dataResidencyMode: 'global' | 'restricted';
}

export class RegionResolver {
  private static defaultRegion: SupportedRegion =
    (process.env.VOXERA_PRIMARY_REGION as SupportedRegion) || 'us-east';

  private static tenantPolicies = new Map<string, TenantRegionPolicy>();

  public static setTenantPolicy(policy: TenantRegionPolicy): void {
    this.tenantPolicies.set(policy.organizationId, policy);
  }

  public static getTenantPolicy(organizationId: string): TenantRegionPolicy {
    const existing = this.tenantPolicies.get(organizationId);
    if (existing) return existing;

    return {
      organizationId,
      primaryRegion: this.defaultRegion,
      allowedRegions: ['us-east', 'us-west', 'eu-west', 'ap-south'],
      failoverRegions: ['us-west'],
      dataResidencyMode: 'global',
    };
  }

  public static resolveRegion(organizationId?: string): SupportedRegion {
    if (!organizationId) return this.defaultRegion;
    return this.getTenantPolicy(organizationId).primaryRegion;
  }

  public static isRegionAllowed(organizationId: string, targetRegion: SupportedRegion): boolean {
    const policy = this.getTenantPolicy(organizationId);
    return policy.allowedRegions.includes(targetRegion);
  }
}

export class RegionalServiceResolver {
  public static getServiceEndpoint(serviceName: string, region: SupportedRegion): string {
    return `https://${serviceName}.${region}.voxera.internal`;
  }
}
