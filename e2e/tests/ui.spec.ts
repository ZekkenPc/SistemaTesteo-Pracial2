import { test, expect, Page } from '@playwright/test';

const ADMIN = {
  email: process.env.ADMIN_EMAIL || 'admin@example.com',
  password: process.env.ADMIN_PASSWORD || 'Admin123!',
};

async function login(page: Page, email = ADMIN.email, password = ADMIN.password) {
  await page.goto('/');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
}

test.describe('Interfaz: autenticación', () => {
  test('muestra el formulario de login', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
  });

  test('credenciales incorrectas muestran un error', async ({ page }) => {
    await login(page, ADMIN.email, 'incorrecta');
    await expect(page.getByRole('alert')).toContainText('Credenciales incorrectas');
  });

  test('login correcto muestra la tabla de usuarios', async ({ page }) => {
    await login(page);
    await expect(page.getByRole('heading', { name: 'Usuarios' })).toBeVisible();
    await expect(page.getByTestId('users-table')).toBeVisible();
    await expect(page.getByTestId(`user-row-${ADMIN.email}`)).toBeVisible();
    await expect(page.getByTestId('session-info')).toContainText(ADMIN.email);
  });

  test('cerrar sesión regresa al login', async ({ page }) => {
    await login(page);
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
  });
});

test.describe('Interfaz: CRUD de usuarios', () => {
  test('crear, editar y eliminar un usuario', async ({ page }) => {
    const email = `ui.${Date.now()}@test.com`;
    await login(page);

    // Crear
    await page.getByRole('button', { name: 'Nuevo usuario' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Nombre', { exact: true }).fill('Usuario UI');
    await dialog.getByLabel('Correo electrónico').fill(email);
    await dialog.getByLabel('Contraseña').fill('secreto123');
    await dialog.getByRole('button', { name: 'Crear usuario' }).click();
    const row = page.getByTestId(`user-row-${email}`);
    await expect(row).toContainText('Usuario UI');

    // Editar
    await page.getByRole('button', { name: `Editar ${email}` }).click();
    await page.getByRole('dialog').getByLabel('Nombre', { exact: true }).fill('Usuario Editado');
    await page.getByRole('dialog').getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(row).toContainText('Usuario Editado');

    // Eliminar
    await page.getByRole('button', { name: `Eliminar ${email}` }).click();
    await page.getByRole('button', { name: 'Eliminar usuario', exact: true }).click();
    await expect(row).toHaveCount(0);
  });

  test('un correo duplicado muestra un error en el formulario', async ({ page }) => {
    await login(page);
    await page.getByRole('button', { name: 'Nuevo usuario' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Nombre', { exact: true }).fill('Duplicado');
    await dialog.getByLabel('Correo electrónico').fill(ADMIN.email);
    await dialog.getByLabel('Contraseña').fill('secreto123');
    await dialog.getByRole('button', { name: 'Crear usuario' }).click();
    await expect(dialog.getByRole('alert')).toContainText('El correo ya existe');
  });
});
