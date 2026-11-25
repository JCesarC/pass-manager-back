import request from 'supertest';

import { createApp } from '../../src/presentation/rest/app';
import UserModel from '../../src/infrastructure/persistance/mongoose/database/users/models/UserSchema';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db';
import { API } from '../helpers/auth';
import { fakeEncString, fakeKdf, randomAuthHash, zeroKnowledgeCredentials } from '../helpers/zeroKnowledge';

const designVector = {
  authHash: 'Vag9Er+DhEz1f7j4JGeokExpjW64Zx5dd6cVb83nH9Y=',
  kdf: { name: 'PBKDF2-SHA256', iterations: 600000, salt: 'AAECAwQFBgcICQoLDA0ODw==' },
  protectedUserKey: {
    v: 1,
    alg: 'A256GCM',
    iv: 'oKGio6Slpqeoqaqr',
    ct: 'DxjqXwPIh0vrRR8idll+yxz34hFBIibyVsE3t7BPcm3f0PunK+Hcy57eYfqUkeQ6',
  },
};

const profile = { firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com' };

describe('zero-knowledge registration and login', () => {
  const app = createApp();
  const register = (body: object) => request(app).post(`${API}/auth/register`).send(body);
  const login = (body: object) => request(app).post(`${API}/auth/login`).send(body);

  beforeAll(connectTestDb);
  afterEach(clearTestDb);
  afterAll(disconnectTestDb);

  it('creates an inactive, unverified user without roles', async () => {
    const response = await register({ ...profile, ...zeroKnowledgeCredentials() });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({
      email: profile.email,
      displayName: profile.firstName,
      roles: [],
      active: false,
      verified: false,
    });
  });

  it('accepts the credentials of the security design test vector and signs in with them', async () => {
    await register({ ...profile, ...designVector }).expect(201);

    const response = await login({ email: profile.email, authHash: designVector.authHash }).expect(200);

    expect(response.body.kdf).toEqual(designVector.kdf);
    expect(response.body.protectedUserKey).toEqual(designVector.protectedUserKey);
    expect(response.body.accessToken).toBeDefined();
  });

  it('stores a bcrypt verifier instead of the authHash and never exposes key material in the profile', async () => {
    const response = await register({ ...profile, ...designVector }).expect(201);
    const stored = await UserModel.findOne({ email: profile.email }).lean();

    expect(stored?.authVerifier).toMatch(/^\$2[aby]\$12\$/);
    expect(JSON.stringify(stored)).not.toContain(designVector.authHash);
    expect(stored?.kdf).toEqual(designVector.kdf);
    expect(response.body.user).not.toHaveProperty('authVerifier');
    expect(response.body.user).not.toHaveProperty('kdf');
    expect(response.body.user).not.toHaveProperty('protectedUserKey');
  });

  it('never accepts a master password', async () => {
    const response = await register({ ...profile, ...zeroKnowledgeCredentials(), password: 'hunter2' });

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: 'password' })]),
    );
  });

  it.each([
    ['roles', ['admin']],
    ['active', true],
    ['verified', true],
    ['provider', 'google'],
    ['authVerifier', '$2b$12$forged'],
  ])('rejects the server-controlled field "%s"', async (field, value) => {
    const response = await register({ ...profile, ...zeroKnowledgeCredentials(), [field]: value });

    expect(response.status).toBe(400);
    expect(await UserModel.countDocuments()).toBe(0);
  });

  it.each([
    ['too few KDF iterations', { kdf: fakeKdf(100_000) }, 'kdf.iterations'],
    ['an unknown KDF', { kdf: { ...fakeKdf(), name: 'MD5' } }, 'kdf.name'],
    ['a salt that is not 16 bytes', { kdf: { ...fakeKdf(), salt: 'AAAA' } }, 'kdf.salt'],
    ['an authHash that is not 32 bytes', { authHash: 'c2hvcnQ=' }, 'authHash'],
    ['a protectedUserKey that does not wrap a 32-byte key', { protectedUserKey: fakeEncString(64) }, 'protectedUserKey.ct'],
    ['a protectedUserKey in an unknown format', { protectedUserKey: { ...fakeEncString(), v: 2 } }, 'protectedUserKey.v'],
  ])('rejects %s', async (_case, override, path) => {
    const response = await register({ ...profile, ...zeroKnowledgeCredentials(), ...override });

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual(expect.arrayContaining([expect.objectContaining({ path })]));
  });

  it('does not let accounts without keys (Google sign-in) log in with an authHash', async () => {
    await UserModel.create({ email: 'google@example.com', firstName: 'G', lastName: 'User', provider: 'google' });

    const response = await login({ email: 'google@example.com', authHash: randomAuthHash() });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects login bodies that still send a password', async () => {
    await register({ ...profile, ...designVector }).expect(201);

    const response = await login({ email: profile.email, password: 'correct horse battery staple' });

    expect(response.status).toBe(400);
  });
});
