import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { organizationService, OrganizationService } from './organization.service';
import { organizationMemberService, OrganizationMemberService } from './organization-member.service';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';

export class OrganizationController extends BaseController {
  constructor(
    private readonly orgs: OrganizationService = organizationService,
    private readonly members: OrganizationMemberService = organizationMemberService
  ) {
    super();
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const result = await this.orgs.createOrganization(req.user.id, req.user.email, req.body);
      this.created(res, result);
    } catch (error) {
      next(error);
    }
  }

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const userOrgs = await this.orgs.getUserOrganizations(req.user.id);
      this.ok(res, userOrgs);
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { organizationId } = req.params;
      const org = await this.orgs.getOrganizationById(organizationId);
      this.ok(res, org);
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { organizationId } = req.params;
      const org = await this.orgs.updateOrganization(organizationId, req.body);
      this.ok(res, org);
    } catch (error) {
      next(error);
    }
  }

  async transferOwnership(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { organizationId } = req.params;
      const org = await this.orgs.transferOwnership(
        organizationId,
        req.user.id,
        req.body.newOwnerUserId
      );
      this.ok(res, { organization: org, message: 'Ownership transferred successfully' });
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { organizationId } = req.params;
      await this.orgs.deleteOrganization(organizationId, req.user.id);
      this.ok(res, { message: 'Organization deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async listMembers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { organizationId } = req.params;
      const memberList = await this.members.listMembers(organizationId);
      this.ok(res, memberList);
    } catch (error) {
      next(error);
    }
  }

  async updateMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { organizationId, memberId } = req.params;
      const updated = await this.members.updateMember(
        organizationId,
        memberId,
        req.body,
        req.user.id
      );
      this.ok(res, updated);
    } catch (error) {
      next(error);
    }
  }

  async removeMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { organizationId, memberId } = req.params;
      await this.members.removeMember(organizationId, memberId, req.user.id);
      this.ok(res, { message: 'Member removed successfully' });
    } catch (error) {
      next(error);
    }
  }

  async leave(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { organizationId } = req.params;
      await this.members.leaveOrganization(organizationId, req.user.id);
      this.ok(res, { message: 'Successfully left organization' });
    } catch (error) {
      next(error);
    }
  }
}

export const organizationController = new OrganizationController();
