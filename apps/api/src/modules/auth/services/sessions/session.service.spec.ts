import { jest } from '@jest/globals';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, Repository } from 'typeorm';

import { Session } from '../../entities/session.entity';
import { User } from '../../entities/user.entity';
import {
  generateSessionToken,
  hashSessionToken,
  SessionService,
} from './session.service';

describe('Session token utilities', () => {
  it('generates a 43-character base64url token', () => {
    expect(generateSessionToken()).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('generates different tokens on successive calls', () => {
    expect(generateSessionToken()).not.toBe(generateSessionToken());
  });

  it('produces a 64-character SHA-256 hexadecimal digest', () => {
    expect(hashSessionToken('test-session-token')).toMatch(/^[a-f0-9]{64}$/);
  });

  it('produces the same digest for the same token', () => {
    expect(hashSessionToken('test-session-token')).toBe(
      hashSessionToken('test-session-token'),
    );
  });

  it('produces different digests for different tokens', () => {
    expect(hashSessionToken('first-token')).not.toBe(
      hashSessionToken('second-token'),
    );
  });
});

describe('SessionService', () => {
  const activeUser = {
    id: 'user-123',
    email: 'user@example.com',
    status: 'ACTIVE',
  } as User;

  const inactiveUser = {
    ...activeUser,
    status: 'DISABLED',
  } as User;

  let service: SessionService;
  let sessionRepository: {
    findOne: ReturnType<typeof jest.fn>;
    create: ReturnType<typeof jest.fn>;
    save: ReturnType<typeof jest.fn>;
    update: ReturnType<typeof jest.fn>;
  };
  let userRepository: {
    findOne: ReturnType<typeof jest.fn>;
  };
  let dataSource: {
    transaction: ReturnType<typeof jest.fn>;
  };

  beforeEach(() => {
    sessionRepository = {
      findOne: jest.fn(),
      create: jest.fn((value) => value),
      save: jest.fn(async (value) => value),
      update: jest.fn(),
    };

    userRepository = {
      findOne: jest.fn(),
    };

    dataSource = {
      transaction: jest.fn(),
    };

    const config = {
      get: jest.fn().mockReturnValue('28800'),
    } as unknown as ConfigService;

    service = new SessionService(
      sessionRepository as unknown as Repository<Session>,
      userRepository as unknown as Repository<User>,
      dataSource as unknown as DataSource,
      config,
    );
  });

  describe('constructor', () => {
    it('rejects a session TTL below the minimum', () => {
      const config = {
        get: jest.fn().mockReturnValue('299'),
      } as unknown as ConfigService;

      expect(
        () =>
          new SessionService(
            sessionRepository as unknown as Repository<Session>,
            userRepository as unknown as Repository<User>,
            dataSource as unknown as DataSource,
            config,
          ),
      ).toThrow('SESSION_TTL_SECONDS must be an integer');
    });

    it('rejects a non-integer session TTL', () => {
      const config = {
        get: jest.fn().mockReturnValue('3600.5'),
      } as unknown as ConfigService;

      expect(
        () =>
          new SessionService(
            sessionRepository as unknown as Repository<Session>,
            userRepository as unknown as Repository<User>,
            dataSource as unknown as DataSource,
            config,
          ),
      ).toThrow('SESSION_TTL_SECONDS must be an integer');
    });
  });

  describe('create', () => {
    it('creates a session for an active user', async () => {
      userRepository.findOne.mockResolvedValue(activeUser);

      const result = await service.create(activeUser.id);

      expect(userRepository.findOne).toHaveBeenCalledWith({
        where: { id: activeUser.id, status: 'ACTIVE' },
      });

      expect(sessionRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: activeUser.id,
          tokenHash: expect.any(String),
          lastUsedAt: null,
          revokedAt: null,
        }),
      );

      expect(result.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now());
      expect(sessionRepository.save).toHaveBeenCalledTimes(1);
    });

    it('rejects session creation for an unavailable user', async () => {
      userRepository.findOne.mockResolvedValue(null);

      await expect(service.create(activeUser.id)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );

      expect(sessionRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('validate', () => {
    const validToken = 'A'.repeat(43);

    it('rejects malformed tokens without querying the database', async () => {
      const result = await service.validate('invalid-token');

      expect(result).toBeNull();
      expect(sessionRepository.findOne).not.toHaveBeenCalled();
    });

    it('returns the active user for a valid session', async () => {
      sessionRepository.findOne.mockResolvedValue({
        id: 'session-123',
        userId: activeUser.id,
        user: activeUser,
        expiresAt: new Date(Date.now() + 60_000),
        lastUsedAt: new Date(),
        revokedAt: null,
      });

      const result = await service.validate(validToken);

      expect(result).toEqual(activeUser);
      expect(sessionRepository.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tokenHash: hashSessionToken(validToken),
            revokedAt: expect.anything(),
          },
          relations: { user: true },
        }),
      );
    });

    it('rejects sessions that do not exist', async () => {
      sessionRepository.findOne.mockResolvedValue(null);

      expect(await service.validate(validToken)).toBeNull();
    });

    it('rejects expired sessions', async () => {
      sessionRepository.findOne.mockResolvedValue({
        user: activeUser,
        expiresAt: new Date(Date.now() - 1000),
        lastUsedAt: new Date(),
      });

      expect(await service.validate(validToken)).toBeNull();
    });

    it('rejects sessions belonging to disabled users', async () => {
      sessionRepository.findOne.mockResolvedValue({
        user: inactiveUser,
        expiresAt: new Date(Date.now() + 60_000),
        lastUsedAt: new Date(),
      });

      expect(await service.validate(validToken)).toBeNull();
    });

    it('updates lastUsedAt when the session has not been used recently', async () => {
      sessionRepository.findOne.mockResolvedValue({
        id: 'session-123',
        user: activeUser,
        expiresAt: new Date(Date.now() + 60_000),
        lastUsedAt: null,
      });

      await service.validate(validToken);

      expect(sessionRepository.update).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'session-123',
          revokedAt: expect.anything(),
        }),
        expect.objectContaining({
          lastUsedAt: expect.any(Date),
        }),
      );
    });

    it('does not update lastUsedAt when the session was used recently', async () => {
      sessionRepository.findOne.mockResolvedValue({
        id: 'session-123',
        user: activeUser,
        expiresAt: new Date(Date.now() + 60_000),
        lastUsedAt: new Date(),
      });

      await service.validate(validToken);

      expect(sessionRepository.update).not.toHaveBeenCalled();
    });
  });

  describe('revoke', () => {
    it('ignores malformed tokens', async () => {
      await service.revoke('invalid-token');

      expect(sessionRepository.update).not.toHaveBeenCalled();
    });

    it('revokes a valid session token by its hash', async () => {
      const token = 'B'.repeat(43);

      await service.revoke(token);

      expect(sessionRepository.update).toHaveBeenCalledWith(
        expect.objectContaining({
          tokenHash: hashSessionToken(token),
          revokedAt: expect.anything(),
        }),
        expect.objectContaining({
          revokedAt: expect.any(Date),
        }),
      );
    });
  });

  describe('revokeAllForUser', () => {
    it('revokes all active sessions belonging to a user', async () => {
      await service.revokeAllForUser(activeUser.id);

      expect(sessionRepository.update).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: activeUser.id,
          revokedAt: expect.anything(),
        }),
        expect.objectContaining({
          revokedAt: expect.any(Date),
        }),
      );
    });
  });
});
