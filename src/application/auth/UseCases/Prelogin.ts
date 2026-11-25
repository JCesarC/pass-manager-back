import { createHmac, hkdfSync } from 'crypto';

import { KDF_NAME, KDF_SALT_BYTES, Kdf, MIN_KDF_ITERATIONS } from '../../../domain/auth/kdf';
import { IUserRepository } from '../../../domain/users/repository/IUserRepository';
import { env } from '../../../infrastructure/shared/config';

const fakeSaltKey = Buffer.from(
  hkdfSync('sha256', env.JWT_SECRET, Buffer.alloc(0), 'pass-manager/prelogin/v1', 32),
);

const fakeKdfFor = (email: string): Kdf => ({
  name: KDF_NAME,
  iterations: MIN_KDF_ITERATIONS,
  salt: createHmac('sha256', fakeSaltKey)
    .update(email.trim().toLowerCase())
    .digest()
    .subarray(0, KDF_SALT_BYTES)
    .toString('base64'),
});

export class PreloginUseCase {
  constructor(private readonly userRepository: IUserRepository) {}

  async execute(email: string): Promise<Kdf> {
    const user = await this.userRepository.getUserByEmail(email);
    return user?.kdf && user.authVerifier ? user.kdf : fakeKdfFor(email);
  }
}
