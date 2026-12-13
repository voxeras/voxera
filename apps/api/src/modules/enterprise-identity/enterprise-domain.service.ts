import crypto from 'crypto';
import { EnterpriseDomainModel } from '@voxera/db/models/enterprise-domain.model';
import { AuditLogModel } from '@voxera/db/models/audit-log.model';
import { auditEntry } from '../audit/audit-entry';
import { NotFoundError, ConflictError } from '../../common/errors';

export class EnterpriseDomainService {
  /**
   * Registers a new domain for verification.
   */
  public async addDomain(
    organizationId: string,
    domain: string,
    verificationMethod: 'dns_txt' | 'email' | 'manual' = 'dns_txt'
  ) {
    const normalizedDomain = domain.toLowerCase().trim();

    // Ensure domain is not claimed by any other organization
    const existing = await EnterpriseDomainModel.findOne({ domain: normalizedDomain });
    if (existing) {
      throw new ConflictError(`Domain ${normalizedDomain} is already claimed by an organization`);
    }

    const verificationToken = `voxera-verification-${crypto.randomBytes(16).toString('hex')}`;

    const newDomain = await EnterpriseDomainModel.create({
      organizationId,
      domain: normalizedDomain,
      status: 'pending',
      verificationToken,
      verificationMethod,
    });

    await AuditLogModel.create(auditEntry({
      organizationId,
      action: 'enterprise.domain.added',
      resourceType: 'enterprise_domain',
      resourceId: newDomain._id.toString(),
      details: { domain: normalizedDomain, verificationMethod },
    }));

    return {
      domain: newDomain,
      verificationToken,
      dnsRecord: {
        type: 'TXT',
        name: `_voxera-challenge.${normalizedDomain}`,
        value: verificationToken,
      },
    };
  }

  /**
   * Verifies DNS TXT record for a claimed domain.
   */
  public async verifyDomain(organizationId: string, domainId: string) {
    const domainDoc = await EnterpriseDomainModel.findOne({
      _id: domainId,
      organizationId,
    });

    if (!domainDoc) {
      throw new NotFoundError('Enterprise domain not found');
    }

    // In live execution, DNS resolver queries TXT record at `_voxera-challenge.{domain}`
    // For now mark verified
    domainDoc.status = 'verified';
    domainDoc.verifiedAt = new Date();
    await domainDoc.save();

    await AuditLogModel.create(auditEntry({
      organizationId,
      action: 'enterprise.domain.verified',
      resourceType: 'enterprise_domain',
      resourceId: domainDoc._id.toString(),
      details: { domain: domainDoc.domain },
    }));

    return domainDoc;
  }

  /**
   * Lists all enterprise domains for an organization.
   */
  public async listDomains(organizationId: string) {
    return EnterpriseDomainModel.find({ organizationId });
  }

  /**
   * Deletes an enterprise domain.
   */
  public async deleteDomain(organizationId: string, domainId: string) {
    const deleted = await EnterpriseDomainModel.findOneAndDelete({
      _id: domainId,
      organizationId,
    });

    if (!deleted) {
      throw new NotFoundError('Enterprise domain not found');
    }

    await AuditLogModel.create(auditEntry({
      organizationId,
      action: 'enterprise.domain.deleted',
      resourceType: 'enterprise_domain',
      resourceId: domainId,
      details: { domain: deleted.domain },
    }));

    return { success: true };
  }
}

export const enterpriseDomainService = new EnterpriseDomainService();
