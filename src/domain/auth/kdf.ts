export const KDF_NAME: Kdf['name'] = 'PBKDF2-SHA256';
export const MIN_KDF_ITERATIONS = 600_000;
export const MAX_KDF_ITERATIONS = 10_000_000;
export const KDF_SALT_BYTES = 16;
export const AUTH_HASH_BYTES = 32;
export const USER_KEY_BYTES = 32;

export interface Kdf {
  name: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
}
