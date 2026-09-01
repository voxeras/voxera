import { Request, Response } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { securityPolicyService } from './security-policy.service';

export class SecurityPolicyController extends BaseController {
  public getPolicy = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const policy = await securityPolicyService.getPolicy(orgId);
    this.ok(res, policy);
  };

  public updatePolicy = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const updated = await securityPolicyService.updatePolicy(orgId, req.body);
    this.ok(res, updated);
  };

  public getDataResidency = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const residency = await securityPolicyService.getDataResidency(orgId);
    this.ok(res, residency);
  };

  public updateDataResidency = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const updated = await securityPolicyService.updateDataResidency(orgId, req.body);
    this.ok(res, updated);
  };
}

export const securityPolicyController = new SecurityPolicyController();
