import { UserModel, IUserDocument } from '../../database/models/user.model';
import { AuthIdentityModel } from '../../database/models/auth-identity.model';
import { PasswordResetTokenModel } from '../../database/models/password-reset-token.model';
import { EmailVerificationTokenModel } from '../../database/models/email-verification-token.model';
import { SessionModel } from '../../database/models/session.model';
import { passwordService, IPasswordService } from './password.service';
import { tokenService, ITokenService } from './token.service';
import { sessionService, ISessionService } from './session.service';
import { emailService, IEmailService } from './email/email.service';
import { googleOAuthProvider } from './oauth/google-oauth.provider';
import { oAuthStateService } from './oauth/oauth-state.service';
import { ConflictError } from '../../common/errors/conflict-error';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { ForbiddenError } from '../../common/errors/forbidden-error';
import { OrganizationModel } from '../../database/models/organization.model';
import { OrganizationMembershipModel } from '../../database/models/organization-membership.model';
import { WorkspaceModel } from '../../database/models/workspace.model';
import { organizationService } from '../organizations/organization.service';
import { billingService } from '../billing/billing.service';
import type {
  RegisterInput,
  LoginInput,
  ResetPasswordInput,
  UpdateOnboardingStepInput,
  UpdateChecklistInput,
  UpdatePreferencesInput,
} from '@voxera/validation';
import type { AuthenticatedUser } from '@voxera/types';

export interface AuthResult {
  user: AuthenticatedUser;
  accessToken: string;
  refreshToken: string;
  sessionId: string;
  expiresIn: number;
}

export class AuthService {
  constructor(
    private readonly passwords: IPasswordService = passwordService,
    private readonly tokens: ITokenService = tokenService,
    private readonly sessions: ISessionService = sessionService,
    private readonly emails: IEmailService = emailService
  ) {}

  private mapUser(user: IUserDocument): AuthenticatedUser {
    return {
      id: user._id.toString(),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      avatar: user.avatar,
      status: user.status,
      platformRole: user.platformRole,
      emailVerified: user.emailVerified,
      onboardingCompleted: user.onboardingCompleted ?? false,
      onboardingStep: user.onboardingStep ?? 1,
      onboardingMetadata: user.onboardingMetadata,
      checklistDismissed: user.checklistDismissed ?? false,
      locale: user.locale || 'en',
      timezone: user.timezone || 'UTC',
      theme: user.theme || 'system',
      density: user.density || 'comfortable',
    };
  }

  async updatePreferences(userId: string, input: UpdatePreferencesInput): Promise<AuthenticatedUser> {
    const user = await UserModel.findById(userId);
    if (!user || user.deletedAt) throw new UnauthorizedError('User account not found');
    if (input.locale) user.locale = input.locale;
    if (input.theme) user.theme = input.theme;
    if (input.density) user.density = input.density;
    await user.save();
    return this.mapUser(user);
  }

  /**
   * Registers a new user with password authentication and sends verification email.
   */
  async register(
    input: RegisterInput,
    meta: { userAgent?: string; ipAddress?: string }
  ): Promise<AuthResult> {
    const existing = await UserModel.findOne({ email: input.email.toLowerCase() });
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await this.passwords.hashPassword(input.password);

    const user = await UserModel.create({
      email: input.email.toLowerCase(),
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
      timezone: input.timezone || 'UTC',
      locale: input.locale || 'en',
      emailVerified: false,
      status: 'active',
      platformRole: 'user',
    });

    // Create local auth identity
    await AuthIdentityModel.create({
      userId: user._id.toString(),
      provider: 'local',
      providerAccountId: user._id.toString(),
      providerEmail: user.email,
    });

    // Create email verification token
    const verificationToken = this.tokens.generateSecureToken(32);
    const tokenHash = this.tokens.hashToken(verificationToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h

    await EmailVerificationTokenModel.create({
      userId: user._id.toString(),
      tokenHash,
      expiresAt,
    });

    // Trigger verification email asynchronously
    this.emails
      .sendVerificationEmail(user.email, verificationToken, user.firstName, user.locale)
      .catch(() => {});

    // Create session and access token
    const { session, refreshToken } = await this.sessions.createSession({
      userId: user._id.toString(),
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
    });

    const accessToken = this.tokens.generateAccessToken({
      userId: user._id.toString(),
      email: user.email,
      sessionId: session._id.toString(),
    });

    return {
      user: this.mapUser(user),
      accessToken,
      refreshToken,
      sessionId: session._id.toString(),
      expiresIn: 900, // 15m in seconds
    };
  }

  /**
   * Logs in a user via email and password.
   */
  async login(
    input: LoginInput,
    meta: { userAgent?: string; ipAddress?: string }
  ): Promise<AuthResult> {
    const user = await UserModel.findOne({
      email: input.email.toLowerCase(),
      deletedAt: null,
    });

    if (!user || !user.passwordHash) {
      // Dummy compare to avoid timing attacks
      await this.passwords.comparePassword(
        input.password,
        '$2a$12$e8rP9pG1c1072x7B85iKpe3B53X5Gg6yXf2yD3x3m4x5g6yXf2yD3'
      );
      throw new UnauthorizedError('Invalid email or password');
    }

    const isMatch = await this.passwords.comparePassword(input.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedError('Invalid email or password');
    }

    if (user.status !== 'active') {
      throw new ForbiddenError(`Account is ${user.status}`);
    }

    user.lastLoginAt = new Date();
    await user.save();

    const { session, refreshToken } = await this.sessions.createSession({
      userId: user._id.toString(),
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
    });

    const accessToken = this.tokens.generateAccessToken({
      userId: user._id.toString(),
      email: user.email,
      sessionId: session._id.toString(),
    });

    return {
      user: this.mapUser(user),
      accessToken,
      refreshToken,
      sessionId: session._id.toString(),
      expiresIn: 900,
    };
  }

  /**
   * Logs out a session.
   */
  async logout(sessionId: string, userId: string): Promise<void> {
    await this.sessions.revokeSession(sessionId, userId);
  }

  /**
   * Logs out a session by presented refresh token value.
   */
  async logoutByRefreshToken(presentedRefreshToken: string): Promise<void> {
    const presentedHash = this.tokens.hashToken(presentedRefreshToken);
    const session = await SessionModel.findOne({ refreshTokenHash: presentedHash });
    if (session) {
      await this.sessions.revokeSession(session._id.toString(), session.userId.toString());
    }
  }

  /**
   * Refreshes an access token and rotates the refresh token.
   */
  async refresh(
    presentedRefreshToken: string,
    meta: { userAgent?: string; ipAddress?: string }
  ): Promise<{ user: AuthenticatedUser; accessToken: string; refreshToken: string; expiresIn: number }> {
    const presentedHash = this.tokens.hashToken(presentedRefreshToken);
    const session = await SessionModel.findOne({ refreshTokenHash: presentedHash });

    if (!session) {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    const user = await UserModel.findById(session.userId);
    if (!user || user.deletedAt || user.status !== 'active') {
      throw new UnauthorizedError('User account not active');
    }

    const { session: rotatedSession, newRefreshToken } = await this.sessions.rotateSession({
      sessionId: session._id.toString(),
      presentedRefreshToken,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
    });

    const accessToken = this.tokens.generateAccessToken({
      userId: user._id.toString(),
      email: user.email,
      sessionId: rotatedSession._id.toString(),
    });

    return {
      user: this.mapUser(user),
      accessToken,
      refreshToken: newRefreshToken,
      expiresIn: 900,
    };
  }

  /**
   * Requests a password reset. Never leaks whether an account exists.
   */
  async forgotPassword(email: string): Promise<{ message: string }> {
    const user = await UserModel.findOne({
      email: email.toLowerCase(),
      deletedAt: null,
    });

    if (user && user.status === 'active') {
      // Invalidate any older unused tokens
      await PasswordResetTokenModel.updateMany(
        { userId: user._id.toString(), usedAt: null },
        { usedAt: new Date() }
      );

      const resetToken = this.tokens.generateSecureToken(32);
      const tokenHash = this.tokens.hashToken(resetToken);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await PasswordResetTokenModel.create({
        userId: user._id.toString(),
        tokenHash,
        expiresAt,
      });

      this.emails
        .sendPasswordResetEmail(user.email, resetToken, user.firstName, user.locale)
        .catch(() => {});
    }

    return {
      message: 'If an account exists with this email, a password reset link has been sent.',
    };
  }

  /**
   * Resets a password using a valid token and invalidates all existing sessions.
   */
  async resetPassword(input: ResetPasswordInput): Promise<{ message: string }> {
    const tokenHash = this.tokens.hashToken(input.token);

    const tokenDoc = await PasswordResetTokenModel.findOne({
      tokenHash,
      usedAt: null,
      expiresAt: { $gt: new Date() },
    });

    if (!tokenDoc) {
      throw new UnauthorizedError('Invalid or expired password reset token');
    }

    const user = await UserModel.findById(tokenDoc.userId);
    if (!user || user.deletedAt) {
      throw new UnauthorizedError('User account not found');
    }

    // Hash new password
    const passwordHash = await this.passwords.hashPassword(input.newPassword);
    user.passwordHash = passwordHash;
    await user.save();

    // Mark token as used
    tokenDoc.usedAt = new Date();
    await tokenDoc.save();

    // Revoke all existing sessions for security
    await this.sessions.revokeAllUserSessions(user._id.toString());

    return {
      message: 'Password has been successfully reset. You may now log in with your new password.',
    };
  }

  /**
   * Verifies an email address using a verification token.
   */
  async verifyEmail(token: string): Promise<{ message: string }> {
    const tokenHash = this.tokens.hashToken(token);

    const tokenDoc = await EmailVerificationTokenModel.findOne({
      tokenHash,
      usedAt: null,
      expiresAt: { $gt: new Date() },
    });

    if (!tokenDoc) {
      throw new UnauthorizedError('Invalid or expired email verification token');
    }

    const user = await UserModel.findById(tokenDoc.userId);
    if (!user || user.deletedAt) {
      throw new UnauthorizedError('User not found');
    }

    user.emailVerified = true;
    await user.save();

    tokenDoc.usedAt = new Date();
    await tokenDoc.save();

    return {
      message: 'Email address has been successfully verified.',
    };
  }

  /**
   * Resends verification email without leaking account existence.
   */
  async resendVerification(email: string): Promise<{ message: string }> {
    const user = await UserModel.findOne({
      email: email.toLowerCase(),
      deletedAt: null,
    });

    if (user && !user.emailVerified && user.status === 'active') {
      await EmailVerificationTokenModel.updateMany(
        { userId: user._id.toString(), usedAt: null },
        { usedAt: new Date() }
      );

      const verificationToken = this.tokens.generateSecureToken(32);
      const tokenHash = this.tokens.hashToken(verificationToken);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await EmailVerificationTokenModel.create({
        userId: user._id.toString(),
        tokenHash,
        expiresAt,
      });

      this.emails
        .sendVerificationEmail(user.email, verificationToken, user.firstName, user.locale)
        .catch(() => {});
    }

    return {
      message: 'If the account exists and is unverified, a new verification email has been sent.',
    };
  }

  /**
   * Initiates Google OAuth redirect URL with signed state.
   */
  getGoogleAuthUrl(redirectUri: string, returnUrl?: string): string {
    const state = oAuthStateService.generateState(returnUrl);
    return googleOAuthProvider.getAuthorizationUrl(state, redirectUri);
  }

  /**
   * Handles Google OAuth callback, profile fetching, account linking, and session creation.
   */
  async handleGoogleCallback(
    code: string,
    state: string,
    redirectUri: string,
    meta: { userAgent?: string; ipAddress?: string }
  ): Promise<AuthResult> {
    oAuthStateService.verifyState(state);

    const tokens = await googleOAuthProvider.exchangeCode(code, redirectUri);
    const profile = await googleOAuthProvider.getUserProfile(tokens);

    let identity = await AuthIdentityModel.findOne({
      provider: 'google',
      providerAccountId: profile.providerAccountId,
    });

    let user: IUserDocument | null = null;

    if (identity) {
      user = await UserModel.findById(identity.userId);
    } else {
      // Identity not found. Check if user exists by email
      user = await UserModel.findOne({ email: profile.email.toLowerCase() });

      if (user) {
        // Link Google identity to existing verified user
        identity = await AuthIdentityModel.create({
          userId: user._id.toString(),
          provider: 'google',
          providerAccountId: profile.providerAccountId,
          providerEmail: profile.email,
          profileData: profile.rawProfile,
        });
      } else {
        // Create new user
        user = await UserModel.create({
          email: profile.email.toLowerCase(),
          passwordHash: null,
          firstName: profile.firstName,
          lastName: profile.lastName,
          avatar: profile.avatar,
          emailVerified: profile.emailVerified,
          status: 'active',
          platformRole: 'user',
        });

        identity = await AuthIdentityModel.create({
          userId: user._id.toString(),
          provider: 'google',
          providerAccountId: profile.providerAccountId,
          providerEmail: profile.email,
          profileData: profile.rawProfile,
        });
      }
    }

    if (!user || user.status !== 'active') {
      throw new ForbiddenError('User account is suspended or inactive');
    }

    user.lastLoginAt = new Date();
    await user.save();

    const { session, refreshToken } = await this.sessions.createSession({
      userId: user._id.toString(),
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
    });

    const accessToken = this.tokens.generateAccessToken({
      userId: user._id.toString(),
      email: user.email,
      sessionId: session._id.toString(),
    });

    return {
      user: this.mapUser(user),
      accessToken,
      refreshToken,
      sessionId: session._id.toString(),
      expiresIn: 900,
    };
  }

  /**
   * Updates onboarding step and metadata for a user.
   */
  async updateOnboarding(
    userId: string,
    input: UpdateOnboardingStepInput
  ): Promise<{ user: AuthenticatedUser }> {
    const user = await UserModel.findById(userId);
    if (!user || user.deletedAt) {
      throw new UnauthorizedError('User not found');
    }

    if (input.timezone) {
      user.timezone = input.timezone;
    }

    if (input.step !== undefined) {
      user.onboardingStep = input.step;
    }

    const currentMeta = user.onboardingMetadata || {};
    user.onboardingMetadata = {
      ...currentMeta,
      role: input.role || currentMeta.role,
      companySize: input.companySize || currentMeta.companySize,
      primaryGoals: input.primaryGoals || currentMeta.primaryGoals,
      intendedChannels: input.intendedChannels || currentMeta.intendedChannels,
      selectedPlan: input.selectedPlan || currentMeta.selectedPlan,
      billingInterval: input.billingInterval || currentMeta.billingInterval,
      currency: input.currency || currentMeta.currency,
    };

    if (input.skip || input.step === 5 || (input as any).completed) {
      user.onboardingCompleted = true;
      if (input.skip) {
        user.onboardingMetadata.skippedAt = new Date();
      } else {
        user.onboardingMetadata.completedAt = new Date();
      }
    }

    let resolvedOrgId: string | null = null;

    // Handle Organization & Workspace creation/update if provided
    if (input.organizationName || input.workspaceName) {
      const membership = await OrganizationMembershipModel.findOne({
        userId: user._id.toString(),
        orgRole: 'owner',
      });

      if (membership) {
        resolvedOrgId = membership.organizationId;
        if (input.organizationName) {
          await OrganizationModel.findByIdAndUpdate(membership.organizationId, {
            name: input.organizationName,
          });
        }
        if (input.workspaceName) {
          await WorkspaceModel.findOneAndUpdate(
            { organizationId: membership.organizationId },
            { name: input.workspaceName }
          );
        }
      } else if (input.organizationName) {
        const { organization } = await organizationService.createOrganization(
          user._id.toString(),
          user.email,
          { name: input.organizationName }
        );
        resolvedOrgId = organization._id.toString();
        if (input.workspaceName) {
          await WorkspaceModel.findOneAndUpdate(
            { organizationId: organization._id.toString() },
            { name: input.workspaceName }
          );
        }
      }
    }

    if (input.selectedPlan === 'free') {
      if (!resolvedOrgId) {
        const membership = await OrganizationMembershipModel.findOne({
          userId: user._id.toString(),
          orgRole: 'owner',
        });
        resolvedOrgId = membership?.organizationId || null;
      }

      if (resolvedOrgId) {
        await billingService.syncOrganizationPlan(
          resolvedOrgId,
          'free',
          input.currency || 'INR',
          'IN'
        );
      }
    }

    await user.save();

    return {
      user: this.mapUser(user),
    };
  }

  /**
   * Completes onboarding flow for a user.
   */
  async completeOnboarding(userId: string): Promise<{ user: AuthenticatedUser }> {
    const user = await UserModel.findById(userId);
    if (!user || user.deletedAt) {
      throw new UnauthorizedError('User not found');
    }

    user.onboardingCompleted = true;
    user.onboardingStep = 5;
    user.onboardingMetadata = {
      ...(user.onboardingMetadata || {}),
      completedAt: new Date(),
    };

    await user.save();

    return {
      user: this.mapUser(user),
    };
  }

  /**
   * Updates getting started checklist status.
   */
  async updateChecklist(
    userId: string,
    input: UpdateChecklistInput
  ): Promise<{ user: AuthenticatedUser }> {
    const user = await UserModel.findById(userId);
    if (!user || user.deletedAt) {
      throw new UnauthorizedError('User not found');
    }

    user.checklistDismissed = input.dismissed ?? true;
    await user.save();

    return {
      user: this.mapUser(user),
    };
  }
}

export const authService = new AuthService();
