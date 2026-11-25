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
    const appReturn = req.query.appReturn === '1';
    const loginData = await enterpriseSsoService.initiateLogin(organizationSlug, appReturn);
    if (appReturn && loginData.redirectUrl) {
      res.redirect(loginData.redirectUrl);
      return;
    }
    this.ok(res, loginData);
  };

  public handleCallback = async (req: Request, res: Response): Promise<void> => {
    const body = { ...req.body };
    let appReturn = req.query.appReturn === '1' || body.appReturn === '1';
    const relayRaw = typeof body.RelayState === 'string' ? body.RelayState : typeof body.state === 'string' ? body.state : '';
    if (relayRaw) {
      try {
        const decoded = relayRaw.includes('{')
          ? relayRaw
          : Buffer.from(relayRaw, 'base64url').toString('utf8');
        const relay = JSON.parse(decoded);
        if (relay.organizationId && !body.organizationId) body.organizationId = relay.organizationId;
        if (relay.appReturn === '1') appReturn = true;
      } catch {
        // IdP state that is not ours stays unused.
      }
    }
    const result = await enterpriseSsoService.handleCallback(body);
    if (appReturn && result.accessToken && result.refreshToken) {
      const dest = `voxera://auth?access=${encodeURIComponent(result.accessToken)}&refresh=${encodeURIComponent(result.refreshToken)}`;
      res.redirect(dest);
      return;
    }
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
