import { Kdf } from '../../auth/kdf';
import { EncString } from '../../shared/types';

export interface UserKeys {
  kdf: Kdf;
  protectedUserKey: EncString;
}
