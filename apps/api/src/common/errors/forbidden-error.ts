import { AppError } from './app-error';

export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden', details?: unknown, code: string = 'FORBIDDEN') {
    super(message, 403, code, true, details);
  }
}
