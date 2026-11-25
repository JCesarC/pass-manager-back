
import { Kdf } from '../../auth/kdf';
import { EncString } from '../../shared/types';

export interface IUserModel {
  email: string;
  firstName: string;
  lastName: string;
  active: boolean;
  displayName: string,
  authVerifier?: string,
  kdf?: Kdf,
  protectedUserKey?: EncString,
  roles?: string [];
  phone? : string;
  photoURL?: string,
  provider?: string,
  verified?: boolean,
  failedLoginAttempts?: number,
  lockUntil?: Date | null
};
