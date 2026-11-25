import { Body, Example, Get, Inject, OperationId, Put, Response, Route, Security, Tags } from 'tsoa';

import {
  GetFilteredUserDataUseCase,
  GetUserKeysUseCase,
  SetUserKeysUseCase,
} from '../../../../../../application/users/UseCases';
import { UserKeysInput, userKeysValidator } from '../../../../../../application/auth/AuthValidator';
import { NotFoundError, validate } from '../../../../../../application/shared';

import { UserRepository } from '../../../../../../infrastructure/persistance/mongoose/database/users/repository/UserRepository';

import { ErrorResponseBody, presentUser, UserKeys, UserResponse } from '../../../contracts';

@Route('/api/v1/users')
@Tags('Users')
@Security('bearer')
@Response<ErrorResponseBody>(401, 'Missing, invalid or expired access token', {
  error: { code: 'UNAUTHORIZED', message: 'Authentication is required.' },
})
export class UserController {
  /**
   * @summary Get the authenticated user's profile
   */
  @Get('/me')
  @OperationId('getMe')
  @Example<UserResponse>({
    user: {
      _id: '6650f1a2b3c4d5e6f7a8b9c0',
      email: 'jane.doe@example.com',
      firstName: 'Jane',
      lastName: 'Doe',
      displayName: 'Jane',
      roles: [],
      active: true,
      verified: true,
    },
  })
  async getMe(@Inject() userId: string): Promise<UserResponse> {
    const user = await new GetFilteredUserDataUseCase(new UserRepository()).execute(userId);
    if (!user) throw new NotFoundError('User');
    return { user: presentUser(user) };
  }

  /**
   * Used to unlock the vault after a reload or an auto-lock: the client derives the wrap key from the
   * master password and decrypts protectedUserKey locally.
   * @summary Get the authenticated user's KDF parameters and wrapped user key
   */
  @Get('/me/keys')
  @OperationId('getMyKeys')
  @Example<UserKeys>({
    kdf: { name: 'PBKDF2-SHA256', iterations: 600000, salt: 'AAECAwQFBgcICQoLDA0ODw==' },
    protectedUserKey: {
      v: 1,
      alg: 'A256GCM',
      iv: 'oKGio6Slpqeoqaqr',
      ct: 'DxjqXwPIh0vrRR8idll+yxz34hFBIibyVsE3t7BPcm3f0PunK+Hcy57eYfqUkeQ6',
    },
  })
  @Response<ErrorResponseBody>(404, 'The account has no keys yet (first Google sign-in)', {
    error: {
      code: 'KEYS_NOT_SET',
      message: 'This account has no encryption keys yet. Set a master password first.',
    },
  })
  async getMyKeys(@Inject() userId: string): Promise<UserKeys> {
    return new GetUserKeysUseCase(new UserRepository()).execute(userId);
  }

  /**
   * Sets the keys of an account created through Google sign-in. Allowed only once, so a stolen session
   * cannot replace them.
   * @summary Set the authenticated user's KDF parameters and wrapped user key
   */
  @Put('/me/keys')
  @OperationId('setMyKeys')
  @Response<ErrorResponseBody>(400, 'Invalid KDF parameters or wrapped key', {
    error: {
      code: 'VALIDATION_ERROR',
      message: 'The request is invalid.',
      details: [{ path: 'kdf.iterations', message: '"kdf.iterations" must be greater than or equal to 600000' }],
    },
  })
  @Response<ErrorResponseBody>(409, 'The account already has keys', {
    error: { code: 'CONFLICT', message: 'Encryption keys are already set for this account.' },
  })
  async setMyKeys(@Body() body: UserKeysInput, @Inject() userId: string): Promise<UserKeys> {
    const keys = validate(userKeysValidator, body);
    return new SetUserKeysUseCase(new UserRepository()).execute(userId, keys);
  }
}
