import request from 'supertest';

import { createApp } from '../../src/presentation/rest/app';
import UserModel from '../../src/infrastructure/persistance/mongoose/database/users/models/UserSchema';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db';
import { API } from '../helpers/auth';
import { zeroKnowledgeCredentials } from '../helpers/zeroKnowledge';

describe('prelogin', () => {
  const app = createApp();
  const prelogin = (email: string) => request(app).post(`${API}/auth/prelogin`).send({ email });

  beforeAll(connectTestDb);
  afterEach(clearTestDb);
  afterAll(disconnectTestDb);

  it('returns the stored KDF parameters of an account, without authentication', async () => {
    const credentials = zeroKnowledgeCredentials();
    await request(app)
      .post(`${API}/auth/register`)
      .send({ firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com', ...credentials })
      .expect(201);

    const response = await prelogin('Jane@Example.com').expect(200);

    expect(response.body).toEqual({ kdf: credentials.kdf });
  });

  describe('for unknown emails', () => {
    it('returns plausible parameters with the same shape', async () => {
      const response = await prelogin('nobody@example.com').expect(200);

      expect(Object.keys(response.body)).toEqual(['kdf']);
      expect(response.body.kdf).toMatchObject({ name: 'PBKDF2-SHA256', iterations: 600000 });
      expect(Buffer.from(response.body.kdf.salt, 'base64')).toHaveLength(16);
    });

    it('returns the same salt every time, so repeated queries reveal nothing', async () => {
      const first = await prelogin('nobody@example.com');
      const second = await prelogin(' NOBODY@example.com ');

      expect(second.body).toEqual(first.body);
    });

    it('returns different salts for different emails', async () => {
      const first = await prelogin('a@example.com');
      const second = await prelogin('b@example.com');

      expect(first.body.kdf.salt).not.toBe(second.body.kdf.salt);
    });
  });

  it('treats accounts without keys (Google sign-in) like unknown emails', async () => {
    const unknown = await prelogin('google@example.com');
    await UserModel.create({ email: 'google@example.com', firstName: 'G', lastName: 'User', provider: 'google' });
    const withoutKeys = await prelogin('google@example.com');

    expect(withoutKeys.body).toEqual(unknown.body);
  });

  it('validates the email', async () => {
    await prelogin('not-an-email').expect(400);
  });
});
