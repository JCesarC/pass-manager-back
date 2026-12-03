import { randomBytes } from 'crypto';

import { createEncStringSchema, encStringSchema, validate, ValidationError } from '../../src/application/shared';

const designVector = {
  v: 1,
  alg: 'A256GCM',
  iv: 'oKGio6Slpqeoqaqr',
  ct: 'DxjqXwPIh0vrRR8idll+yxz34hFBIibyVsE3t7BPcm3f0PunK+Hcy57eYfqUkeQ6',
};

const withCt = (bytes: number) => ({ ...designVector, ct: randomBytes(bytes).toString('base64') });

describe('encStringSchema', () => {
  it('accepts the protected user key vector from the security design', () => {
    expect(validate(encStringSchema, designVector)).toEqual(designVector);
  });

  it('accepts the smallest possible ciphertext (1 byte + tag)', () => {
    expect(() => validate(encStringSchema, withCt(17))).not.toThrow();
  });

  it.each([
    ['an unknown version', { ...designVector, v: 2 }],
    ['an unknown algorithm', { ...designVector, alg: 'A128GCM' }],
    ['an IV that is not 12 bytes', { ...designVector, iv: randomBytes(8).toString('base64') }],
    ['an IV that is not base64', { ...designVector, iv: '!!!!!!!!!!!!!!!!' }],
    ['a ciphertext that is not base64', { ...designVector, ct: 'not base64 at all' }],
    ['a ciphertext shorter than the tag', withCt(16)],
    ['a ciphertext larger than the default limit', withCt(64 * 1024 + 17)],
    ['a missing field', { v: 1, alg: 'A256GCM', iv: designVector.iv }],
    ['an unknown field', { ...designVector, plaintext: 'oops' }],
    ['a string instead of an object', JSON.stringify(designVector)],
  ])('rejects %s', (_case, value) => {
    expect(() => validate(encStringSchema, value)).toThrow(ValidationError);
  });

  it('supports a custom plaintext size limit', () => {
    const schema = createEncStringSchema(32);

    expect(() => validate(schema, withCt(32 + 16))).not.toThrow();
    expect(() => validate(schema, withCt(33 + 16))).toThrow(ValidationError);
  });
});
