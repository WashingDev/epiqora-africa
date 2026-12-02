import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import {
  createHash,
  randomBytes,
} from 'node:crypto';
import {
  DataSource,
  IsNull,
  Repository,
} from 'typeorm';

import { Session } from '../../entities/session.entity';
import { User } from '../../entities/user.entity';

export interface IssuedSession {
  token: string;
  expiresAt: Date;
}

export function generateSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

@Injectable()
export class SessionService {
  private readonly sessionTtlSeconds: number;

  constructor(
    @InjectRepository(Session)
    private readonly sessionRepository: Repository<Session>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly dataSource: DataSource,
    configService: ConfigService,
  ) {
    const configuredTtl = Number(
      configService.get<string>('SESSION_TTL_SECONDS') ?? 28800,
    );

    if (
      !Number.isSafeInteger(configuredTtl) ||
      configuredTtl < 300 ||
      configuredTtl > 2592000
    ) {
      throw new Error(
        'SESSION_TTL_SECONDS must be an integer between 300 and 2592000.',
      );
    }

    this.sessionTtlSeconds = configuredTtl;
  }

  async create(userId: string): Promise<IssuedSession> {
    const user = await this.userRepository.findOne({
      where: { id: userId, status: 'ACTIVE' },
    });

    if (!user) {
      throw new UnauthorizedException('Account is not available.');
    }

    return this.issueSession(this.sessionRepository, userId);
  }

  async validate(token: string): Promise<User | null> {
    if (!this.isValidTokenShape(token)) {
      return null;
    }

    const tokenHash = hashSessionToken(token);
    const now = new Date();

    const session = await this.sessionRepository.findOne({
      where: {
        tokenHash,
        revokedAt: IsNull(),
      },
      relations: {
        user: true,
      },
    });

    if (
      !session ||
      session.expiresAt.getTime() <= now.getTime() ||
      !session.user ||
      session.user.status !== 'ACTIVE'
    ) {
      return null;
    }

    // Avoid writing to the database on every authenticated request.
    const lastUsed = session.lastUsedAt?.getTime() ?? 0;
    if (now.getTime() - lastUsed >= 5 * 60 * 1000) {
      await this.sessionRepository.update(
        { id: session.id, revokedAt: IsNull() },
        { lastUsedAt: now },
      );
    }

    return session.user;
  }

  async rotate(token: string): Promise<IssuedSession> {
    if (!this.isValidTokenShape(token)) {
      throw new UnauthorizedException('Invalid session.');
    }

    const tokenHash = hashSessionToken(token);

    return this.dataSource.transaction(async (manager) => {
      const sessions = manager.getRepository(Session);
      const users = manager.getRepository(User);
      const now = new Date();

      const oldSession = await sessions.findOne({
        where: {
          tokenHash,
          revokedAt: IsNull(),
        },
        relations: {
          user: true,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (
        !oldSession ||
        oldSession.expiresAt.getTime() <= now.getTime() ||
        !oldSession.user ||
        oldSession.user.status !== 'ACTIVE'
      ) {
        throw new UnauthorizedException('Invalid or expired session.');
      }

      const activeUser = await users.findOne({
        where: {
          id: oldSession.userId,
          status: 'ACTIVE',
        },
      });

      if (!activeUser) {
        throw new UnauthorizedException('Account is not available.');
      }

      oldSession.revokedAt = now;
      await sessions.save(oldSession);

      return this.issueSession(sessions, activeUser.id);
    });
  }

  async revoke(token: string): Promise<void> {
    if (!this.isValidTokenShape(token)) {
      return;
    }

    await this.sessionRepository.update(
      {
        tokenHash: hashSessionToken(token),
        revokedAt: IsNull(),
      },
      {
        revokedAt: new Date(),
      },
    );
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.sessionRepository.update(
      {
        userId,
        revokedAt: IsNull(),
      },
      {
        revokedAt: new Date(),
      },
    );
  }

  private async issueSession(
    repository: Repository<Session>,
    userId: string,
  ): Promise<IssuedSession> {
    const token = generateSessionToken();
    const expiresAt = new Date(
      Date.now() + this.sessionTtlSeconds * 1000,
    );

    const session = repository.create({
      userId,
      tokenHash: hashSessionToken(token),
      expiresAt,
      lastUsedAt: null,
      revokedAt: null,
    });

    await repository.save(session);

    return {
      token,
      expiresAt,
    };
  }

  private isValidTokenShape(token: unknown): token is string {
    // 32 random bytes encoded as unpadded base64url produce 43 characters.
    return typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token);
  }
}
