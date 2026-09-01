import { AppError } from './app-error';

export class RateLimitError extends AppError {
  constructor(message: string = 'Too many requests', details?: unknown) {
    super(message, 429, 'RATE_LIMITED', true, details);
  }
}
