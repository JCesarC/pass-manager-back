import Joi from 'joi';

export interface EncString {
  v: 1;
  alg: 'A256GCM';
  iv: string;
  ct: string;
}

export const ENC_STRING = Object.freeze({
  VERSION: 1,
  ALGORITHM: 'A256GCM',
  IV_BYTES: 12,
  TAG_BYTES: 16,
  DEFAULT_MAX_PLAINTEXT_BYTES: 64 * 1024,
});

const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

const decodedBytes = (value: string) =>
  (value.length / 4) * 3 - (value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0);

export const base64Bytes = (min: number, max: number = min) =>
  Joi.string()
    .pattern(BASE64, 'base64')
    .custom((value: string, helpers) => {
      const bytes = decodedBytes(value);
      return bytes < min || bytes > max ? helpers.error('base64.bytes', { min, max }) : value;
    })
    .messages({
      'string.pattern.name': '{{#label}} must be base64',
      'base64.bytes': min === max ? `{{#label}} must decode to ${min} bytes` : `{{#label}} must decode to ${min}-${max} bytes`,
    });

export const createEncStringSchema = (maxPlaintextBytes: number = ENC_STRING.DEFAULT_MAX_PLAINTEXT_BYTES) =>
  Joi.object<EncString>({
    v: Joi.number().valid(ENC_STRING.VERSION).required(),
    alg: Joi.string().valid(ENC_STRING.ALGORITHM).required(),
    iv: base64Bytes(ENC_STRING.IV_BYTES).required(),
    ct: base64Bytes(ENC_STRING.TAG_BYTES + 1, maxPlaintextBytes + ENC_STRING.TAG_BYTES).required(),
  });

export const encStringSchema = createEncStringSchema();
