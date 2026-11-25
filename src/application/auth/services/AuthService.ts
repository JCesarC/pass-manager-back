import bcrypt from 'bcrypt';

import { USER_EXISTS_TYPES } from '../../../domain/shared/constants/AuthContants';
import { ConflictError, InvalidCredentialsError, NotFoundError } from '../../shared';

import { IUserResponseModel } from '../../../domain/users/interfaces';

const BCRYPT_COST = 12;
const DUMMY_VERIFIER = bcrypt.hashSync('pass-manager-dummy-auth-hash', BCRYPT_COST);

export class AuthService {

  validateUserExistsByEmail(
    foundUser: IUserResponseModel | null,
    email: string,
    validationType: string,
  ): IUserResponseModel | null {

    switch (validationType) {
    case USER_EXISTS_TYPES.EXIST_ON_LOGIN:
      if (!foundUser) throw new InvalidCredentialsError();
      return foundUser;
    case USER_EXISTS_TYPES.EXISTS:
      if (!foundUser) throw new NotFoundError('User');
      return foundUser;
    case USER_EXISTS_TYPES.NOT_EXISTS:
      if (foundUser) throw new ConflictError('This email is already registered.');
      return null;
    default:
      return null;
    }
  }

  hashAuthHash(authHash: string): Promise<string> {
    return bcrypt.hash(authHash, BCRYPT_COST);
  }

  async verifyAuthHash(authHash: string, authVerifier: string | undefined): Promise<boolean> {
    const matches = await bcrypt.compare(authHash, authVerifier ?? DUMMY_VERIFIER);
    return Boolean(authVerifier) && matches;
  }
}
