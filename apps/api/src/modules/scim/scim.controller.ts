import { Request, Response } from 'express';
import { scimService } from './scim.service';

export class ScimController {
  public listUsers = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const startIndex = parseInt(req.query.startIndex as string) || 1;
    const count = parseInt(req.query.count as string) || 100;
    const result = await scimService.listUsers(orgId, startIndex, count);
    res.status(200).json(result);
  };

  public getUser = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const { id } = req.params;
    const result = await scimService.getUser(orgId, id);
    res.status(200).json(result);
  };

  public createUser = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const result = await scimService.createUser(orgId, req.body);
    res.status(201).json(result);
  };

  public patchUser = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const { id } = req.params;
    const operations = req.body.Operations || [];
    const result = await scimService.patchUser(orgId, id, operations);
    res.status(200).json(result);
  };

  public putUser = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const { id } = req.params;
    const result = await scimService.patchUser(orgId, id, [
      { op: 'replace', value: req.body },
    ]);
    res.status(200).json(result);
  };

  public deleteUser = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const { id } = req.params;
    await scimService.deleteUser(orgId, id);
    res.status(204).send();
  };
}

export const scimController = new ScimController();
