import { GetFilteredUserDataUseCase } from '../../users/UseCases';
import { AuthService } from '../services/AuthService';
import { SessionService } from '../services/SessionService';
import { LoginInput } from '../AuthValidator';

import { IRefreshTokenRepository } from '../../../domain/auth/repository/IRefreshTokenRepository';
import { IUserRepository } from '../../../domain/users/repository/IUserRepository';

import { InvalidCredentialsError } from '../../shared';
import { env } from '../../../infrastructure/shared/config';
import { logger } from '../../../infrastructure/shared/logger';

export class LoginUserUseCase {
  private readonly authService = new AuthService();

  constructor(
    private readonly userRepository: IUserRepository,
    private readonly refreshTokenRepository: IRefreshTokenRepository,
  ) {}

  async execute({ email, authHash }: LoginInput) {
    const user = await this.userRepository.getUserByEmail(email);
    const isLocked = Boolean(user?.lockUntil && user.lockUntil.getTime() > Date.now());

    const validAuthHash = await this.authService.verifyAuthHash(authHash, user?.authVerifier);

    if (!user || !user.kdf || !user.protectedUserKey) throw new InvalidCredentialsError();
    const userId = user._id.toString();

    if (isLocked) {
      logger.warn({ userId }, 'Sign-in attempt on a locked account');
      throw new InvalidCredentialsError();
    }

    if (!validAuthHash) {
      await this.userRepository.registerFailedLogin(
        userId,
        env.LOGIN_MAX_FAILED_ATTEMPTS,
        env.LOGIN_LOCKOUT_MINUTES,
      );
      throw new InvalidCredentialsError();
    }

    await this.userRepository.resetFailedLogins(userId);
    const profile = await new GetFilteredUserDataUseCase(this.userRepository).execute(userId);

    return {
      user: profile,
      kdf: user.kdf,
      protectedUserKey: user.protectedUserKey,
      ...(await new SessionService(this.refreshTokenRepository).start(userId)),
    };
  }
}
