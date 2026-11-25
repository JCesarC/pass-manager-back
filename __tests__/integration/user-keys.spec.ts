import request from 'supertest';

import { createApp } from '../../src/presentation/rest/app';
import { TokenService } from '../../src/application/auth/services/TokenService';
import UserModel from '../../src/infrastructure/persistance/mongoose/database/users/models/UserSchema';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db';
import { API, createAuthenticatedUser } from '../helpers/auth';
import { fakeEncString, fakeKdf, zeroKnowledgeCredentials } from '../helpers/zeroKnowledge';

const keysOf = ({ kdf, protectedUserKey }: ReturnType<typeof zeroKnowledgeCredentials>) => ({ kdf, protectedUserKey });

describe('user keys', () => {
  const app = createApp();

  const googleUserAuthHeader = async () => {
    const user = await UserModel.create({
      email: 'google@example.com',
      firstName: 'G',
      lastName: 'User',
      provider: 'google',
      verified: true,
    });
    return `Bearer ${new TokenService().signAccessToken(user._id.toString())}`;
  };

  beforeAll(connectTestDb);
  afterEach(clearTestDb);
  afterAll(disconnectTestDb);

  it('returns the keys stored at registration', async () => {
    const credentials = zeroKnowledgeCredentials();
    await request(app)
      .post(`${API}/auth/register`)
      .send({ firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com', ...credentials })
      .expect(201);
    const login = await request(app)
      .post(`${API}/auth/login`)
      .send({ email: 'jane@example.com', authHash: credentials.authHash })
      .expect(200);

    const response = await request(app)
      .get(`${API}/users/me/keys`)
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(200);

    expect(response.body).toEqual(keysOf(credentials));
  });

  it('reports KEYS_NOT_SET for an account created through Google', async () => {
    const response = await request(app).get(`${API}/users/me/keys`).set('Authorization', await googleUserAuthHeader());

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('KEYS_NOT_SET');
  });

  it('lets a Google account set its keys exactly once', async () => {
    const authHeader = await googleUserAuthHeader();
    const keys = { kdf: fakeKdf(), protectedUserKey: fakeEncString() };

    await request(app).put(`${API}/users/me/keys`).set('Authorization', authHeader).send(keys).expect(200);
    const stored = await request(app).get(`${API}/users/me/keys`).set('Authorization', authHeader).expect(200);
    const replaced = await request(app)
      .put(`${API}/users/me/keys`)
      .set('Authorization', authHeader)
      .send({ kdf: fakeKdf(), protectedUserKey: fakeEncString() });

    expect(stored.body).toEqual(keys);
    expect(replaced.status).toBe(409);
    expect((await request(app).get(`${API}/users/me/keys`).set('Authorization', authHeader)).body).toEqual(keys);
  });

  it('does not let a registered account replace its keys', async () => {
    const user = await createAuthenticatedUser(app);

    const response = await request(app)
      .put(`${API}/users/me/keys`)
      .set('Authorization', user.authHeader)
      .send({ kdf: fakeKdf(), protectedUserKey: fakeEncString() });

    expect(response.status).toBe(409);
  });

  it.each([
    ['too few iterations', { kdf: fakeKdf(1000), protectedUserKey: fakeEncString() }],
    ['a malformed wrapped key', { kdf: fakeKdf(), protectedUserKey: { v: 1, alg: 'A256GCM', iv: 'x', ct: 'y' } }],
    ['unknown fields', { kdf: fakeKdf(), protectedUserKey: fakeEncString(), authVerifier: 'x' }],
  ])('rejects %s', async (_case, body) => {
    await request(app)
      .put(`${API}/users/me/keys`)
      .set('Authorization', await googleUserAuthHeader())
      .send(body)
      .expect(400);
  });

  it('requires authentication', async () => {
    await request(app).get(`${API}/users/me/keys`).expect(401);
    await request(app).put(`${API}/users/me/keys`).send({}).expect(401);
  });
});
