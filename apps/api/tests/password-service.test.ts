import { PasswordService } from '../src/modules/auth/password.service';

describe('PasswordService (Phase 2 Validation)', () => {
  const service = new PasswordService();

  it('should hash passwords using bcrypt with salt rounds 12', async () => {
    const password = 'StrongPassword123!';
    const hash = await service.hashPassword(password);

    expect(hash).toBeDefined();
    expect(hash).toMatch(/^\$2[aby]\$12\$/); // Verify cost factor 12
    expect(await service.comparePassword(password, hash)).toBe(true);
    expect(await service.comparePassword('WrongPassword123!', hash)).toBe(false);
  });

  it('should validate password strength rules', () => {
    // Valid password
    expect(service.validateStrength('StrongPass1').isValid).toBe(true);

    // Too short
    expect(service.validateStrength('Short1').isValid).toBe(false);

    // Missing uppercase
    expect(service.validateStrength('nouppercase1').isValid).toBe(false);

    // Missing lowercase
    expect(service.validateStrength('NOLOWERCASE1').isValid).toBe(false);

    // Missing number
    expect(service.validateStrength('NoNumberPass').isValid).toBe(false);
  });
});
