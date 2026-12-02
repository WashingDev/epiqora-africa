import * as argon2 from 'argon2';

const ARGON2_OPTIONS: argon2.HashOptions = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  hashLength: 32,
};

export class PasswordService {
  async hash(password: string): Promise<string> {
    if (typeof password !== 'string' || password.length === 0) {
      throw new TypeError('Password must be a non-empty string.');
    }

    return argon2.hash(password, ARGON2_OPTIONS);
  }

  async verify(password: string, passwordHash: string): Promise<boolean> {
    if (
      typeof password !== 'string' ||
      password.length === 0 ||
      typeof passwordHash !== 'string' ||
      passwordHash.length === 0
    ) {
      return false;
    }

    try {
      return await argon2.verify(passwordHash, password);
    } catch {
      // Malformed or unsupported hashes must never authenticate a user.
      return false;
    }
  }
}