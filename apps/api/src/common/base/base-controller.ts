import { Response } from 'express';
import { success } from '../utils/response';
import type { ApiMeta } from '@voxera/types';

export abstract class BaseController {
  protected ok<T>(res: Response, data: T, meta?: ApiMeta): void {
    res.status(200).json(success(data, meta));
  }

  protected created<T>(res: Response, data: T): void {
    res.status(201).json(success(data));
  }

  protected noContent(res: Response): void {
    res.status(204).send();
  }
}
