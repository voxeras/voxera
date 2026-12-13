import { Model, Document, QueryFilter, UpdateQuery } from 'mongoose';
import { NotFoundError } from '../errors/not-found-error';

export class WorkspaceScopedRepository<TDocument extends Document> {
  constructor(protected readonly model: Model<TDocument>) {}

  async findById(
    organizationId: string,
    workspaceId: string,
    id: string
  ): Promise<TDocument | null> {
    return this.model
      .findOne({ _id: id, organizationId, workspaceId, deletedAt: null } as QueryFilter<TDocument>)
      .exec();
  }

  async findMany(
    organizationId: string,
    workspaceId: string,
    filter: QueryFilter<TDocument> = {},
    options?: { limit?: number; skip?: number; sort?: Record<string, 1 | -1 | 'asc' | 'desc'> | string }
  ): Promise<TDocument[]> {
    const query = this.model.find({ ...filter, organizationId, workspaceId, deletedAt: null });

    if (options?.sort) query.sort(options.sort);
    if (options?.skip) query.skip(options.skip);
    if (options?.limit) query.limit(options.limit);

    return query.exec();
  }

  async create(
    organizationId: string,
    workspaceId: string,
    data: Partial<TDocument>
  ): Promise<TDocument> {
    const created = new this.model({ ...data, organizationId, workspaceId });
    return created.save();
  }

  async updateById(
    organizationId: string,
    workspaceId: string,
    id: string,
    update: UpdateQuery<TDocument>
  ): Promise<TDocument> {
    const updated = await this.model
      .findOneAndUpdate(
        { _id: id, organizationId, workspaceId, deletedAt: null } as QueryFilter<TDocument>,
        update,
        { returnDocument: 'after' }
      )
      .exec();

    if (!updated) {
      throw new NotFoundError(`${this.model.modelName} not found`);
    }
    return updated;
  }

  async softDelete(
    organizationId: string,
    workspaceId: string,
    id: string
  ): Promise<boolean> {
    const result = await this.model
      .findOneAndUpdate(
        { _id: id, organizationId, workspaceId, deletedAt: null } as QueryFilter<TDocument>,
        { $set: { deletedAt: new Date() } } as UpdateQuery<TDocument>
      )
      .exec();

    return result !== null;
  }

  async count(
    organizationId: string,
    workspaceId: string,
    filter: QueryFilter<TDocument> = {}
  ): Promise<number> {
    return this.model
      .countDocuments({ ...filter, organizationId, workspaceId, deletedAt: null })
      .exec();
  }
}
