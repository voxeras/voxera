import { Request, Response } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { enterpriseSsoService } from './enterprise-sso.service';
import { enterpriseDomainService } from './enterprise-domain.service';

export class EnterpriseSsoController extends BaseController {
  public getConfiguration = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const config = await enterpriseSsoService.getConfiguration(orgId);
    this.ok(res, config);
  };

  public configureSso = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const config = await enterpriseSsoService.configureSso(orgId, req.body);
    this.ok(res, config);
  };

  public deleteConfiguration = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    // Disables SSO
    await enterpriseSsoService.configureSso(orgId, { providerType: 'saml', enabled: false, enforceSso: false });
    this.ok(res, { success: true, message: 'SSO configuration disabled' });
  };

  public initiateLogin = async (req: Request, res: Response): Promise<void> => {
    const { organizationSlug } = req.params;
    const loginData = await enterpriseSsoService.initiateLogin(organizationSlug);
    this.ok(res, loginData);
  };

  public handleCallback = async (req: Request, res: Response): Promise<void> => {
    const result = await enterpriseSsoService.handleCallback(req.body);
    this.ok(res, result);
  };

  // --- Domains ---
  public listDomains = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const domains = await enterpriseDomainService.listDomains(orgId);
    this.ok(res, domains);
  };

  public addDomain = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const { domain, verificationMethod } = req.body;
    const result = await enterpriseDomainService.addDomain(orgId, domain, verificationMethod);
    this.created(res, result);
  };

  public verifyDomain = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const { domainId } = req.params;
    const result = await enterpriseDomainService.verifyDomain(orgId, domainId);
    this.ok(res, result);
  };

  public deleteDomain = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const { domainId } = req.params;
    const result = await enterpriseDomainService.deleteDomain(orgId, domainId);
    this.ok(res, result);
  };
}

export const enterpriseSsoController = new EnterpriseSsoController();
