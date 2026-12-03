import Joi from 'joi';

import {
  AUTH_HASH_BYTES,
  KDF_NAME,
  KDF_SALT_BYTES,
  Kdf,
  MAX_KDF_ITERATIONS,
  MIN_KDF_ITERATIONS,
  USER_KEY_BYTES,
} from '../../domain/auth/kdf';
import { EncString } from '../../domain/shared/types';
import { base64Bytes, createEncStringSchema } from '../shared/encString';

export interface ZeroKnowledgeCredentials {
  authHash: string;
  kdf: Kdf;
  protectedUserKey: EncString;
}

export interface RegisterUserInput extends ZeroKnowledgeCredentials {
  firstName: string;
  lastName: string;
  email: string;
  displayName?: string;
}

export interface LoginInput {
  email: string;
  authHash: string;
}

export interface PreloginInput {
  email: string;
}

export interface UserKeysInput {
  kdf: Kdf;
  protectedUserKey: EncString;
}

const email = Joi.string().trim().email().max(254);

export const authHashSchema = base64Bytes(AUTH_HASH_BYTES);

export const kdfSchema = Joi.object<Kdf>({
  name: Joi.string().valid(KDF_NAME).required(),
  iterations: Joi.number().integer().min(MIN_KDF_ITERATIONS).max(MAX_KDF_ITERATIONS).required(),
  salt: base64Bytes(KDF_SALT_BYTES).required(),
});

export const protectedUserKeySchema = createEncStringSchema(USER_KEY_BYTES);

export const registerUserValidator = Joi.object<RegisterUserInput>({
  firstName: Joi.string().trim().min(1).max(50).required(),
  lastName: Joi.string().trim().min(1).max(50).required(),
  email: email.required(),
  displayName: Joi.string().trim().min(1).max(50),
  authHash: authHashSchema.required(),
  kdf: kdfSchema.required(),
  protectedUserKey: protectedUserKeySchema.required(),
});

export const preloginValidator = Joi.object<PreloginInput>({
  email: email.required(),
});

export const loginValidator = Joi.object<LoginInput>({
  email: email.required(),
  authHash: authHashSchema.required(),
});

export const userKeysValidator = Joi.object<UserKeysInput>({
  kdf: kdfSchema.required(),
  protectedUserKey: protectedUserKeySchema.required(),
});

export const oauthExchangeValidator = Joi.object<{ code: string }>({
  code: Joi.string().pattern(/^[\w-]{20,100}$/).required(),
});
