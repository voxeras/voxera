import { Model, Document, UpdateQuery } from 'mongoose';
import { NotFoundError } from '../errors/not-found-error';

export class BaseRepository<TDocument extends Document> {
  constructor(protected readonly model: Model<TDocument>) {}

  async findOneById(id: string): Promise<TDocument | null> {
    return this.model.findById(id).exec();
  }

  async create(data: Partial<TDocument>): Promise<TDocument> {
    const created = new this.model(data);
    return created.save();
  }

  async updateById(id: string, update: UpdateQuery<TDocument>): Promise<TDocument> {
    const updated = await this.model.findByIdAndUpdate(id, update, { returnDocument: 'after' }).exec();
    if (!updated) {
      throw new NotFoundError(`${this.model.modelName} not found`);
    }
    return updated;
  }

  async deleteById(id: string): Promise<boolean> {
    const result = await this.model.findByIdAndDelete(id).exec();
    return result !== null;
  }
}
