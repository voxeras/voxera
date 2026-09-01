import bcrypt from 'bcryptjs';

export interface IPasswordService {
  hashPassword(password: string): Promise<string>;
  comparePassword(password: string, hash: string): Promise<boolean>;
  validateStrength(password: string): { isValid: boolean; errors: string[] };
}

export class PasswordService implements IPasswordService {
  private readonly BCRYPT_ROUNDS = 12;

  /**
   * Hashes a password using bcrypt with a cost factor of 12.
   */
  async hashPassword(password: string): Promise<string> {
    const salt = await bcrypt.genSalt(this.BCRYPT_ROUNDS);
    return bcrypt.hash(password, salt);
  }

  /**
   * Compares a plaintext password with a bcrypt hash.
   */
  async comparePassword(password: string, hash: string): Promise<boolean> {
    if (!password || !hash) return false;
    return bcrypt.compare(password, hash);
  }

  /**
   * Validates password complexity: min 8 chars, 1 uppercase, 1 lowercase, 1 digit.
   */
  validateStrength(password: string): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!password || password.length < 8) {
      errors.push('Password must be at least 8 characters long');
    }
    if (password && password.length > 128) {
      errors.push('Password must not exceed 128 characters');
    }
    if (!/[A-Z]/.test(password)) {
      errors.push('Password must contain at least one uppercase letter');
    }
    if (!/[a-z]/.test(password)) {
      errors.push('Password must contain at least one lowercase letter');
    }
    if (!/[0-9]/.test(password)) {
      errors.push('Password must contain at least one number');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }
}

export const passwordService = new PasswordService();
