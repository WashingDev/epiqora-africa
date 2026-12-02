import { jest } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { CsrfService } from './csrf.service';

describe('CsrfService', () => {
  const config = {
    get: jest.fn().mockReturnValue(
      'test-only-csrf-secret-with-at-least-32-bytes',
    ),
  } as unknown as ConfigService;

  let service: CsrfService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new CsrfService(config);
  });

  it('creates a token that verifies for its session', () => {
    const session = 'A'.repeat(43);
    const token = service.createToken(session);

    expect(service.verifyToken(session, token, token)).toBe(true);
  });

  it('rejects a token submitted for another session', () => {
    const token = service.createToken('A'.repeat(43));

    expect(
      service.verifyToken('B'.repeat(43), token, token),
    ).toBe(false);
  });

  it('rejects a mismatched submitted header', () => {
    const token = service.createToken('A'.repeat(43));

    expect(
      service.verifyToken('A'.repeat(43), token, 'different-token'),
    ).toBe(false);
  });

  it('rejects a modified signature', () => {
    const token = service.createToken('A'.repeat(43));
    const modified = `${token.slice(0, -1)}X`;

    expect(
      service.verifyToken('A'.repeat(43), modified, modified),
    ).toBe(false);
  });

  it('rejects malformed tokens', () => {
    expect(
      service.verifyToken('invalid', 'invalid', 'invalid'),
    ).toBe(false);
  });

  it('fails closed when the CSRF secret is missing', () => {
    const missingSecret = {
      get: jest.fn().mockReturnValue(undefined),
    } as unknown as ConfigService;

    const unconfigured = new CsrfService(missingSecret);

    expect(() => unconfigured.createToken('A'.repeat(43))).toThrow();
  });
});