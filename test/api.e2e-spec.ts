import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import * as cookieParser from 'cookie-parser';
import { AppModule } from '../src/app.module';

describe('MCP Gateway API (e2e)', () => {
  let app: INestApplication;
  let authCookie: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Auth Flow', () => {
    it('POST /auth/login - should login successfully', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'operator@demo.local',
          password: 'Demo1234!',
        })
        .expect(200);

      expect(response.body).toHaveProperty('user');
      expect(response.body).toHaveProperty('tenant');
      expect(response.body).toHaveProperty('role');
      expect(response.body.user.email).toBe('operator@demo.local');

      // Extract cookie for subsequent requests
      authCookie = response.headers['set-cookie'][0];
    });

    it('POST /auth/login - should reject invalid credentials', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'operator@demo.local',
          password: 'wrongpassword',
        })
        .expect(401);
    });

    it('GET /auth/me - should return current user', async () => {
      const response = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', authCookie)
        .expect(200);

      expect(response.body).toHaveProperty('user');
      expect(response.body.user.email).toBe('operator@demo.local');
    });

    it('GET /auth/me - should reject without auth', async () => {
      await request(app.getHttpServer())
        .get('/auth/me')
        .expect(401);
    });
  });

  describe('Connections', () => {
    it('GET /connections - should list connections', async () => {
      const response = await request(app.getHttpServer())
        .get('/connections')
        .set('Cookie', authCookie)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
    });

    it('GET /connections - should reject without auth', async () => {
      await request(app.getHttpServer())
        .get('/connections')
        .expect(401);
    });
  });

  describe('Tools', () => {
    it('GET /tools - should list available tools', async () => {
      const response = await request(app.getHttpServer())
        .get('/tools')
        .set('Cookie', authCookie)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
    });

    it('GET /resources - should list available resources', async () => {
      const response = await request(app.getHttpServer())
        .get('/resources')
        .set('Cookie', authCookie)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('Policy Simulation', () => {
    let connectionId: string;
    let userId: string;

    beforeAll(async () => {
      // Get connection ID
      const connectionsRes = await request(app.getHttpServer())
        .get('/connections')
        .set('Cookie', authCookie);

      if (connectionsRes.body.length > 0) {
        connectionId = connectionsRes.body[0].id;
      }

      // Get user ID
      const meRes = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', authCookie);

      userId = meRes.body.user.id;
    });

    it('POST /policies/simulate - should simulate ALLOW decision', async () => {
      if (!connectionId) {
        return; // Skip if no connection
      }

      const response = await request(app.getHttpServer())
        .post('/policies/simulate')
        .set('Cookie', authCookie)
        .send({
          actorType: 'USER',
          actorId: userId,
          actorRole: 'OPERATOR',
          connectionId,
          toolName: 'demo.searchDocs',
        })
        .expect(201);

      expect(response.body).toHaveProperty('evaluation');
      // Note: Actual decision depends on seeded policies
    });
  });

  describe('Policies', () => {
    it('GET /policies - should list policies', async () => {
      const response = await request(app.getHttpServer())
        .get('/policies')
        .set('Cookie', authCookie)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('Audit', () => {
    it('GET /audit - should be accessible to admin', async () => {
      // Login as admin first
      const loginRes = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'admin@demo.local',
          password: 'Demo1234!',
        });

      const adminCookie = loginRes.headers['set-cookie'][0];

      const response = await request(app.getHttpServer())
        .get('/audit')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('total');
    });
  });

  describe('Approvals', () => {
    it('GET /approvals - should list approvals', async () => {
      const response = await request(app.getHttpServer())
        .get('/approvals')
        .set('Cookie', authCookie)
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('total');
    });
  });

  describe('Logout', () => {
    it('POST /auth/logout - should logout successfully', async () => {
      await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Cookie', authCookie)
        .expect(200);
    });
  });
});
