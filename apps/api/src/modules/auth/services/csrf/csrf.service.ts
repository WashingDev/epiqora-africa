import {
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createHmac,
  createHash,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

@Injectable()
export class CsrfService {
  constructor(private readonly configService: ConfigService) {}

  createToken(sessionToken: string): string {
    this.validateSessionToken(sessionToken);

    const nonce = randomBytes(32).toString('base64url');
    const signature = this.sign(sessionToken, nonce);

    return `${nonce}.${signature}`;
  }

  verifyToken(
    sessionToken: string,
    cookieToken: string,
    submittedToken: string,
  ): boolean {
    try {
      this.validateSessionToken(sessionToken);

      if (
        typeof cookieToken !== 'string' ||
        typeof submittedToken !== 'string' ||
        !this.safeEqual(cookieToken, submittedToken)
      ) {
        return false;
      }

      const parts = cookieToken.split('.');
      if (parts.length !== 2) {
        return false;
      }

      const [nonce, signature] = parts;

      if (
        !/^[A-Za-z0-9_-]{43}$/.test(nonce) ||
        !/^[A-Za-z0-9_-]{43}$/.test(signature)
      ) {
        return false;
      }

      const expected = this.sign(sessionToken, nonce);
      return this.safeEqual(signature, expected);
    } catch {
      return false;
    }
  }

  private sign(sessionToken: string, nonce: string): string {
    const secret = this.configService.get<string>('CSRF_SECRET');

    if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
      throw new InternalServerErrorException(
        'CSRF protection is not configured correctly.',
      );
    }

    const sessionHash = createHash('sha256')
      .update(sessionToken, 'utf8')
      .digest('hex');

    return createHmac('sha256', secret)
      .update(`${sessionHash}.${nonce}`, 'utf8')
      .digest('base64url');
  }

  private safeEqual(left: string, right: string): boolean {
    const leftBuffer = Buffer.from(left, 'utf8');
    const rightBuffer = Buffer.from(right, 'utf8');

    return (
      leftBuffer.length === rightBuffer.length &&
      timingSafeEqual(leftBuffer, rightBuffer)
    );
  }

  private validateSessionToken(token: string): void {
    if (
      typeof token !== 'string' ||
      !/^[A-Za-z0-9_-]{43}$/.test(token)
    ) {
      throw new TypeError('Invalid session token.');
    }
  }
}