import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret-para-pruebas';
process.env.NODE_ENV = 'production';

const { requireAuth } = await import('./auth.js');
const { SESSION_COOKIE, sessionCookieOptions } = await import('./sessionCookie.js');
const { default: app } = await import('./app.js');

test('la cookie de sesión es httpOnly, Secure y SameSite=None en producción', () => {
  assert.equal(sessionCookieOptions.httpOnly, true);
  assert.equal(sessionCookieOptions.secure, true);
  assert.equal(sessionCookieOptions.sameSite, 'none');
  assert.equal(sessionCookieOptions.path, '/');
  assert.equal(sessionCookieOptions.maxAge, 7 * 60 * 60 * 1000);
});

const callRequireAuth = (req) =>
  new Promise((resolve) => {
    const res = {
      statusCode: 200,
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(body) {
        this.body = body;
        resolve({ req, res: this });
        return this;
      },
    };

    let nextCalled = false;
    requireAuth(req, res, () => {
      nextCalled = true;
      resolve({ req, res, nextCalled });
    });

    if (!nextCalled) {
      // La promesa se resuelve cuando el middleware llama a status/json.
    }
  });

test('requireAuth acepta el JWT desde la cookie httpOnly', async () => {
  const token = jwt.sign({ sub: 'user-123' }, process.env.JWT_SECRET);
  const result = await callRequireAuth({ cookies: { [SESSION_COOKIE]: token } });

  assert.equal(result.nextCalled, true);
  assert.equal(result.req.userId, 'user-123');
});

test('requireAuth rechaza peticiones sin cookie o con Bearer (modo estricto)', async () => {
  const token = jwt.sign({ sub: 'user-123' }, process.env.JWT_SECRET);

  const noCookie = await callRequireAuth({
    cookies: {},
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(noCookie.res.statusCode, 401);

  const invalid = await callRequireAuth({ cookies: { [SESSION_COOKIE]: 'invalido' } });
  assert.equal(invalid.res.statusCode, 401);
});

test('CORS con credenciales y cookies httpOnly en producción', async () => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const preflight = await fetch(`${base}/auth/user/login`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://localhost',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type,x-requested-with',
      },
    });

    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), 'https://localhost');
    assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true');
    assert.match(preflight.headers.get('access-control-allow-headers') ?? '', /x-requested-with/i);

    const forbiddenOrigin = await fetch(`${base}/auth/user/logout`, {
      method: 'POST',
      headers: {
        Origin: 'https://evil.example',
        'X-Requested-With': 'ZentApp',
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
    assert.equal(forbiddenOrigin.status, 403);

    const missingHeader = await fetch(`${base}/auth/user/logout`, {
      method: 'POST',
      headers: {
        Origin: 'https://localhost',
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
    assert.equal(missingHeader.status, 403);

    const logout = await fetch(`${base}/auth/user/logout`, {
      method: 'POST',
      headers: {
        Origin: 'https://localhost',
        'X-Requested-With': 'ZentApp',
        'Content-Type': 'application/json',
      },
      body: '{}',
    });

    assert.equal(logout.status, 200);
    const setCookie = logout.headers.get('set-cookie') ?? '';
    assert.match(setCookie, new RegExp(`^${SESSION_COOKIE}=`));
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /Secure/i);
    assert.match(setCookie, /SameSite=None/i);
    assert.match(setCookie, /Path=\//i);

    const session = await fetch(`${base}/auth/session`, {
      headers: { Origin: 'https://localhost' },
    });
    assert.equal(session.status, 401);
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});
