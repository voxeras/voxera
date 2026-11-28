import { Request, Response } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { enterpriseSsoService } from './enterprise-sso.service';
import { enterpriseDomainService } from './enterprise-domain.service';
import { completeHandoff, exchangeHandoff, isHandoffId, startHandoff } from './mobile-handoff';
import { BadRequestError } from '../../common/errors';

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
    // Mobile apps start with POST /mobile/start, which pairs the login with the app.
    const loginData = await enterpriseSsoService.initiateLogin(organizationSlug, false);
    this.ok(res, loginData);
  };

  /**
   * Mobile SSO, step 1: pair a login with this app. Returns the URL to open in the browser
   * and a one-time secret the app keeps; only the secret's hash is stored.
   */
  public startMobile = async (req: Request, res: Response): Promise<void> => {
    const slug = String(req.body?.organizationSlug || '').trim().toLowerCase();
    if (!/^[a-z0-9-]{1,80}$/.test(slug)) throw new BadRequestError('Enter your organization slug');
    const { handoffId, secret } = await startHandoff();
    const loginData = await enterpriseSsoService.initiateLogin(slug, true, handoffId);
    this.ok(res, { loginUrl: loginData.redirectUrl, handoffId, secret });
  };

  /** Mobile SSO, step 3: the app trades its handoff and secret for tokens, once. */
  public exchangeMobile = async (req: Request, res: Response): Promise<void> => {
    const tokens = await exchangeHandoff(String(req.body?.handoffId || ''), String(req.body?.secret || ''));
    this.ok(res, tokens);
  };

  public handleCallback = async (req: Request, res: Response): Promise<void> => {
    const body = { ...req.body };
    let appReturn = false;
    let handoffId: string | null = null;
    const relayRaw = typeof body.RelayState === 'string' ? body.RelayState : typeof body.state === 'string' ? body.state : '';
    if (relayRaw) {
      try {
        const decoded = relayRaw.includes('{')
          ? relayRaw
          : Buffer.from(relayRaw, 'base64url').toString('utf8');
        const relay = JSON.parse(decoded);
        if (relay.organizationId && !body.organizationId) body.organizationId = relay.organizationId;
        if (relay.appReturn === '1') appReturn = true;
        if (isHandoffId(relay.handoffId)) handoffId = relay.handoffId;
      } catch {
        // IdP state that is not ours stays unused.
      }
    }
    if (appReturn && !handoffId) {
      // Old app versions asked for tokens in the URL. Never put tokens in a link any app can open.
      res.redirect(`voxera://auth?error=${encodeURIComponent('Update the Voxera app to sign in with SSO.')}`);
      return;
    }
    const result = await enterpriseSsoService.handleCallback(body);
    if (appReturn && handoffId) {
      // Step 2: park the tokens on the app's handoff. The link carries only the handoff id,
      // which is useless without the secret the app kept.
      const paired = result.accessToken && result.refreshToken && (await completeHandoff(handoffId, { accessToken: result.accessToken, refreshToken: result.refreshToken }));
      res.redirect(paired ? `voxera://auth?handoff=${encodeURIComponent(handoffId)}` : `voxera://auth?error=${encodeURIComponent('This sign-in expired. Start SSO again from the app.')}`);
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
