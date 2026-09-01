export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: unknown;
  requestId?: string;
}

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly requestId?: string;

  constructor(statusCode: number, payload: ApiErrorPayload) {
    super(payload.message || 'API request failed');
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.code = payload.code || 'UNKNOWN_ERROR';
    this.details = payload.details;
    this.requestId = payload.requestId;
    Object.setPrototypeOf(this, ApiClientError.prototype);
  }

  isUnauthorized(): boolean {
    return this.statusCode === 401;
  }

  isForbidden(): boolean {
    return this.statusCode === 403;
  }

  isNotFound(): boolean {
    return this.statusCode === 404;
  }

  isConflict(): boolean {
    return this.statusCode === 409;
  }

  isValidationError(): boolean {
    return this.statusCode === 400 || this.statusCode === 422;
  }

  isRateLimited(): boolean {
    return this.statusCode === 429;
  }

  isServerError(): boolean {
    return this.statusCode >= 500;
  }
}
