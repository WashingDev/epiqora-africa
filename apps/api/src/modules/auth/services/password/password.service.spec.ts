import { PasswordService } from './password.service';

describe('PasswordService', () => {
  let service: PasswordService;

  beforeEach(() => {
    service = new PasswordService();
  });

  it('hashes passwords using Argon2id', async () => {
    const hash = await service.hash('A-Strong-Test-Password-2026!');

    expect(hash).toMatch(/^\$argon2id\$/);
  });

  it('accepts the correct password', async () => {
    const password = 'A-Strong-Test-Password-2026!';
    const hash = await service.hash(password);

    await expect(service.verify(password, hash)).resolves.toBe(true);
  });

  it('rejects an incorrect password', async () => {
    const hash = await service.hash('A-Strong-Test-Password-2026!');

    await expect(
      service.verify('An-Incorrect-Password-2026!', hash),
    ).resolves.toBe(false);
  });

  it('uses a different salt for each password hash', async () => {
    const password = 'A-Strong-Test-Password-2026!';

    const firstHash = await service.hash(password);
    const secondHash = await service.hash(password);

    expect(firstHash).not.toBe(secondHash);
    await expect(service.verify(password, firstHash)).resolves.toBe(true);
    await expect(service.verify(password, secondHash)).resolves.toBe(true);
  });

  it('rejects malformed password hashes safely', async () => {
    await expect(
      service.verify('A-Strong-Test-Password-2026!', 'not-a-valid-hash'),
    ).resolves.toBe(false);
  });

  it('rejects empty passwords when hashing', async () => {
    await expect(service.hash('')).rejects.toThrow(TypeError);
  });

  it('rejects empty passwords during verification', async () => {
    await expect(
      service.verify('', '$argon2id$invalid'),
    ).resolves.toBe(false);
  });
});