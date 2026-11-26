import { Request, Response } from 'express';
import { authenticate } from '../src/modules/auth/middleware/authenticate';
import { tokenService } from '../src/modules/auth/token.service';
import { UserModel } from '../src/database/models/user.model';
import { UnauthorizedError } from '../src/common/errors/unauthorized-error';
import { ForbiddenError } from '../src/common/errors/forbidden-error';

describe('Authenticate Middleware (Phase 2 Validation)', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: jest.Mock;

  beforeEach(() => {
    mockReq = { headers: {} };
    mockRes = {};
    mockNext = jest.fn();
    jest.restoreAllMocks();
  });

  it('should reject request when Authorization header is missing', async () => {
    mockReq.headers = {};
    await authenticate(mockReq as Request, mockRes as Response, mockNext);

    expect(mockNext).toHaveBeenCalledWith(expect.any(UnauthorizedError));
    expect(mockNext.mock.calls[0][0].message).toContain('Missing or malformed Authorization header');
  });

  it('should reject request when Authorization header is not Bearer format', async () => {
    mockReq.headers = { authorization: 'Basic dXNlcjpwYXNz' };
    await authenticate(mockReq as Request, mockRes as Response, mockNext);

    expect(mockNext).toHaveBeenCalledWith(expect.any(UnauthorizedError));
  });

  it('should authenticate active user and attach user context to req', async () => {
    const validToken = tokenService.generateAccessToken({
      userId: '507f1f77bcf86cd799439011',
      email: 'mid.test@voxera.io',
      sessionId: 'sess-mid-1',
    });

    mockReq.headers = { authorization: `Bearer ${validToken}` };

    const mockUser: any = {
      _id: '507f1f77bcf86cd799439011',
      email: 'mid.test@voxera.io',
      firstName: 'Mid',
      lastName: 'Test',
      status: 'active',
      platformRole: 'user',
      emailVerified: true,
    };
    jest.spyOn(UserModel, 'findById').mockResolvedValue(mockUser);

    await authenticate(mockReq as Request, mockRes as Response, mockNext);

    expect(mockNext).toHaveBeenCalledWith(); // Called with no error
    expect((mockReq as any).user).toBeDefined();
    expect((mockReq as any).user.email).toBe('mid.test@voxera.io');
    expect((mockReq as any).sessionId).toBe('sess-mid-1');
  });

  it('should reject request when user is suspended or deactivated', async () => {
    const validToken = tokenService.generateAccessToken({
      userId: '507f1f77bcf86cd799439011',
      email: 'suspended@voxera.io',
      sessionId: 'sess-mid-2',
    });

    mockReq.headers = { authorization: `Bearer ${validToken}` };

    const mockUser: any = {
      _id: '507f1f77bcf86cd799439011',
      email: 'suspended@voxera.io',
      status: 'suspended',
    };
    jest.spyOn(UserModel, 'findById').mockResolvedValue(mockUser);

    await authenticate(mockReq as Request, mockRes as Response, mockNext);

    expect(mockNext).toHaveBeenCalledWith(expect.any(ForbiddenError));
  });

  it('should reject request when user is not found or deleted', async () => {
    const validToken = tokenService.generateAccessToken({
      userId: '507f1f77bcf86cd799439011',
      email: 'deleted@voxera.io',
      sessionId: 'sess-mid-3',
    });

    mockReq.headers = { authorization: `Bearer ${validToken}` };
    jest.spyOn(UserModel, 'findById').mockResolvedValue(null);

    await authenticate(mockReq as Request, mockRes as Response, mockNext);

    expect(mockNext).toHaveBeenCalledWith(expect.any(UnauthorizedError));
  });
});
