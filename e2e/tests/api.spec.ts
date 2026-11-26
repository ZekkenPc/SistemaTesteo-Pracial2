import { test, expect, APIRequestContext } from '@playwright/test';

const ADMIN = {
  email: process.env.ADMIN_EMAIL || 'admin@example.com',
  password: process.env.ADMIN_PASSWORD || 'Admin123!',
};

async function token(request: APIRequestContext, creds = ADMIN): Promise<string> {
  const res = await request.post('/api/auth/login', { data: creds });
  expect(res.status()).toBe(200);
  return (await res.json()).token;
}
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
const uniqueEmail = (p: string) => `${p}.${Date.now()}.${Math.floor(Math.random() * 1000)}@test.com`;

test.describe('API: autenticación', () => {
  test('health responde ok', async ({ request }) => {
    const res = await request.get('/api/health');
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  test('login correcto devuelve token y usuario', async ({ request }) => {
    const res = await request.post('/api/auth/login', { data: ADMIN });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.token).toBeTruthy();
    expect(body.user.email).toBe(ADMIN.email);
    expect(body.user.role).toBe('admin');
    expect(body.user.password_hash).toBeUndefined();
  });

  test('login con contraseña incorrecta devuelve 401', async ({ request }) => {
    const res = await request.post('/api/auth/login', { data: { email: ADMIN.email, password: 'incorrecta' } });
    expect(res.status()).toBe(401);
  });

  test('login con datos inválidos devuelve 400', async ({ request }) => {
    const res = await request.post('/api/auth/login', { data: { email: 'no-es-correo', password: '' } });
    expect(res.status()).toBe(400);
  });

  test('ruta protegida sin token devuelve 401', async ({ request }) => {
    expect((await request.get('/api/users')).status()).toBe(401);
  });

  test('/auth/me devuelve el usuario autenticado', async ({ request }) => {
    const t = await token(request);
    const res = await request.get('/api/auth/me', { headers: auth(t) });
    expect(res.status()).toBe(200);
    expect((await res.json()).email).toBe(ADMIN.email);
  });
});

test.describe('API: CRUD de usuarios', () => {
  test('flujo completo crear, leer, actualizar y eliminar', async ({ request }) => {
    const t = await token(request);
    const email = uniqueEmail('crud');

    const created = await request.post('/api/users', {
      headers: auth(t),
      data: { name: 'Usuario Prueba', email, password: 'secreto123', role: 'user' },
    });
    expect(created.status()).toBe(201);
    const user = await created.json();
    expect(user.email).toBe(email);
    expect(user.password_hash).toBeUndefined();

    const list = await request.get('/api/users', { headers: auth(t) });
    expect(list.status()).toBe(200);
    expect((await list.json()).some((u: { email: string }) => u.email === email)).toBe(true);

    const one = await request.get(`/api/users/${user.id}`, { headers: auth(t) });
    expect(one.status()).toBe(200);

    const updated = await request.put(`/api/users/${user.id}`, { headers: auth(t), data: { name: 'Nombre Editado' } });
    expect(updated.status()).toBe(200);
    expect((await updated.json()).name).toBe('Nombre Editado');

    const del = await request.delete(`/api/users/${user.id}`, { headers: auth(t) });
    expect(del.status()).toBe(204);

    expect((await request.get(`/api/users/${user.id}`, { headers: auth(t) })).status()).toBe(404);
  });

  test('correo duplicado devuelve 409', async ({ request }) => {
    const t = await token(request);
    const email = uniqueEmail('dup');
    const data = { name: 'Dup', email, password: 'secreto123' };
    const first = await request.post('/api/users', { headers: auth(t), data });
    expect(first.status()).toBe(201);
    const second = await request.post('/api/users', { headers: auth(t), data });
    expect(second.status()).toBe(409);
    await request.delete(`/api/users/${(await first.json()).id}`, { headers: auth(t) });
  });

  test('datos inválidos devuelven 400', async ({ request }) => {
    const t = await token(request);
    const res = await request.post('/api/users', { headers: auth(t), data: { name: '', email: 'x', password: '1' } });
    expect(res.status()).toBe(400);
  });

  test('un usuario normal no puede crear usuarios (403)', async ({ request }) => {
    const adminToken = await token(request);
    const email = uniqueEmail('normal');
    const created = await request.post('/api/users', {
      headers: auth(adminToken),
      data: { name: 'Normal', email, password: 'secreto123', role: 'user' },
    });
    const id = (await created.json()).id;

    const userToken = await token(request, { email, password: 'secreto123' });
    const res = await request.post('/api/users', {
      headers: auth(userToken),
      data: { name: 'X', email: uniqueEmail('x'), password: 'secreto123' },
    });
    expect(res.status()).toBe(403);

    await request.delete(`/api/users/${id}`, { headers: auth(adminToken) });
  });

  test('no se puede eliminar al propio usuario', async ({ request }) => {
    const t = await token(request);
    const me = await (await request.get('/api/auth/me', { headers: auth(t) })).json();
    const res = await request.delete(`/api/users/${me.id}`, { headers: auth(t) });
    expect(res.status()).toBe(400);
  });
});
