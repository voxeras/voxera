export abstract class SocialError extends Error {
  public abstract readonly code: string;
  public abstract readonly statusCode: number;
  public readonly isOperational = true;

  constructor(
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class SocialProviderNotSupportedError extends SocialError {
  public readonly code = 'SOCIAL_PROVIDER_NOT_SUPPORTED';
  public readonly statusCode = 400;
}

export class SocialProviderNotConfiguredError extends SocialError {
  public readonly code = 'SOCIAL_PROVIDER_NOT_CONFIGURED';
  public readonly statusCode = 503;
}

export class SocialProviderDisabledError extends SocialError {
  public readonly code = 'SOCIAL_PROVIDER_DISABLED';
  public readonly statusCode = 503;
}

export class SocialOAuthFailedError extends SocialError {
  public readonly code = 'SOCIAL_OAUTH_FAILED';
  public readonly statusCode = 400;
}

export class SocialOAuthStateInvalidError extends SocialError {
  public readonly code = 'SOCIAL_OAUTH_STATE_INVALID';
  public readonly statusCode = 400;
}

export class SocialOAuthStateExpiredError extends SocialError {
  public readonly code = 'SOCIAL_OAUTH_STATE_EXPIRED';
  public readonly statusCode = 400;
}

export class SocialConnectionSessionNotFoundError extends SocialError {
  public readonly code = 'SOCIAL_CONNECTION_SESSION_NOT_FOUND';
  public readonly statusCode = 404;
}

export class SocialConnectionSessionExpiredError extends SocialError {
  public readonly code = 'SOCIAL_CONNECTION_SESSION_EXPIRED';
  public readonly statusCode = 400;
}

export class SocialAccountNotFoundError extends SocialError {
  public readonly code = 'SOCIAL_ACCOUNT_NOT_FOUND';
  public readonly statusCode = 404;
}

export class SocialAccountAlreadyConnectedError extends SocialError {
  public readonly code = 'SOCIAL_ACCOUNT_ALREADY_CONNECTED';
  public readonly statusCode = 409;
}

export class SocialAccountOwnedByAnotherOrganizationError extends SocialError {
  public readonly code = 'SOCIAL_ACCOUNT_OWNED_BY_ANOTHER_ORGANIZATION';
  public readonly statusCode = 409;
}

export class SocialAccountUnsupportedError extends SocialError {
  public readonly code = 'SOCIAL_ACCOUNT_UNSUPPORTED';
  public readonly statusCode = 400;
}

export class SocialCredentialExpiredError extends SocialError {
  public readonly code = 'SOCIAL_CREDENTIAL_EXPIRED';
  public readonly statusCode = 401;
}

export class SocialCredentialInvalidError extends SocialError {
  public readonly code = 'SOCIAL_CREDENTIAL_INVALID';
  public readonly statusCode = 401;
}

export class SocialCredentialRefreshFailedError extends SocialError {
  public readonly code = 'SOCIAL_CREDENTIAL_REFRESH_FAILED';
  public readonly statusCode = 502;
}

export class SocialWebhookSignatureInvalidError extends SocialError {
  public readonly code = 'SOCIAL_WEBHOOK_SIGNATURE_INVALID';
  public readonly statusCode = 401;
}

export class SocialProviderRateLimitedError extends SocialError {
  public readonly code = 'SOCIAL_PROVIDER_RATE_LIMITED';
  public readonly statusCode = 429;
}
