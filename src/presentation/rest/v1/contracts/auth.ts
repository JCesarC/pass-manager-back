import { IssuedRefreshToken } from '../../../../application/auth/services/RefreshTokenService';
import { Kdf } from '../../../../domain/auth/kdf';
import { EncString } from '../../../../domain/shared/types';
import { UserProfile } from './users';

export type { EncString, Kdf };

export interface AccessTokenResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
}

export interface SessionResponse extends AccessTokenResponse {
  user: UserProfile;
}

export interface UserKeys {
  kdf: Kdf;
  protectedUserKey: EncString;
}

export interface LoginResponse extends SessionResponse, UserKeys {}

export interface PreloginResponse {
  kdf: Kdf;
}

export type RefreshTokenSink = (refreshToken: IssuedRefreshToken) => void;

export interface OAuthExchangeInput {
  code: string;
}
