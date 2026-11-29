import { Router } from 'express';
import { authController } from './auth.controller';
import { validate } from '../../common/middleware/validate';
import { authenticate } from './middleware/authenticate';
import { createAuthRateLimiter } from './middleware/auth-rate-limiter';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  resendVerificationSchema,
  sessionIdParamSchema,
  updateOnboardingStepSchema,
  updateChecklistSchema,
  updatePreferencesSchema,
} from '@voxera/validation';

const router: Router = Router();
const authRateLimiter = createAuthRateLimiter();

// Public Authentication Endpoints
router.post(
  '/register',
  authRateLimiter,
  validate(registerSchema, 'body'),
  (req, res, next) => authController.register(req, res, next)
);

router.post(
  '/login',
  authRateLimiter,
  validate(loginSchema, 'body'),
  (req, res, next) => authController.login(req, res, next)
);

router.post('/logout', authenticate, (req, res, next) =>
  authController.logout(req, res, next)
);

router.get('/me', authenticate, (req, res, next) =>
  authController.me(req, res, next)
);

router.patch(
  '/me',
  authenticate,
  validate(updatePreferencesSchema, 'body'),
  (req, res, next) => authController.updatePreferences(req, res, next)
);

router.post('/refresh', (req, res, next) =>
  authController.refresh(req, res, next)
);

// Password Management
router.post(
  '/password/forgot',
  authRateLimiter,
  validate(forgotPasswordSchema, 'body'),
  (req, res, next) => authController.forgotPassword(req, res, next)
);

router.post(
  '/password/reset',
  authRateLimiter,
  validate(resetPasswordSchema, 'body'),
  (req, res, next) => authController.resetPassword(req, res, next)
);

// Email Verification
router.post(
  '/email/verify',
  validate(verifyEmailSchema, 'body'),
  (req, res, next) => authController.verifyEmail(req, res, next)
);

router.post(
  '/email/resend',
  authRateLimiter,
  validate(resendVerificationSchema, 'body'),
  (req, res, next) => authController.resendVerification(req, res, next)
);

router.post(
  '/email/resend-verification',
  authRateLimiter,
  validate(resendVerificationSchema, 'body'),
  (req, res, next) => authController.resendVerification(req, res, next)
);

// Session Management (Authenticated)
router.get('/sessions', authenticate, (req, res, next) =>
  authController.getSessions(req, res, next)
);

router.delete(
  '/sessions/:sessionId',
  authenticate,
  validate(sessionIdParamSchema, 'params'),
  (req, res, next) => authController.revokeSession(req, res, next)
);

router.delete('/sessions', authenticate, (req, res, next) =>
  authController.revokeAllSessions(req, res, next)
);

// Google OAuth
router.get('/google', (req, res, next) =>
  authController.getGoogleAuthUrl(req, res, next)
);

router.get('/google/callback', (req, res, next) =>
  authController.handleGoogleCallback(req, res, next)
);

// User Onboarding & Checklist
router.patch(
  '/onboarding',
  authenticate,
  validate(updateOnboardingStepSchema, 'body'),
  (req, res, next) => authController.updateOnboarding(req, res, next)
);

router.post('/onboarding/complete', authenticate, (req, res, next) =>
  authController.completeOnboarding(req, res, next)
);

router.patch(
  '/onboarding/checklist',
  authenticate,
  validate(updateChecklistSchema, 'body'),
  (req, res, next) => authController.updateChecklist(req, res, next)
);

export default router;
