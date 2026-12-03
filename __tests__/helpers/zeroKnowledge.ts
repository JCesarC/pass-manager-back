import { randomBytes } from 'crypto';

export const randomAuthHash = () => randomBytes(32).toString('base64');

export const fakeEncString = (plaintextBytes = 32) => ({
  v: 1,
  alg: 'A256GCM',
  iv: randomBytes(12).toString('base64'),
  ct: randomBytes(plaintextBytes + 16).toString('base64'),
});

export const fakeKdf = (iterations = 600_000) => ({
  name: 'PBKDF2-SHA256',
  iterations,
  salt: randomBytes(16).toString('base64'),
});

export const zeroKnowledgeCredentials = () => ({
  authHash: randomAuthHash(),
  kdf: fakeKdf(),
  protectedUserKey: fakeEncString(),
});
