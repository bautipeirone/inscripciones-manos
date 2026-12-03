import { expect, test } from '@playwright/test';

test('admins preview and save payment and contact details for each edition and activity type', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-09-26T12:00:00-03:00'));
  await page.goto('/admin');
  const openEmails = async () => {
    await page
      .getByRole('button', { name: 'Explorar panel de prueba' })
      .click();
    await page.getByRole('tab', { name: 'Correos', exact: true }).click();
  };
  await openEmails();

  const edition = page.getByRole('combobox', { name: 'Edición', exact: true });
  const kind = page.getByRole('combobox', {
    name: 'Tipo de actividad',
    exact: true,
  });
  const alias = page.getByLabel('Alias', { exact: true });
  const preview = page.frameLocator('iframe[title="Correo de inscripción"]');
  const save = page.getByRole('button', { name: 'Guardar cambios' });
  await expect(edition).toHaveValue('2027');
  await expect(
    preview.getByText('Visita diagnóstica · Edición 2027'),
  ).toBeVisible();
  await alias.fill('visitas.test');
  await page.getByRole('button', { name: 'Agregar contacto' }).click();
  await page.getByLabel('Nombre y referencia').fill('Equipo de visitas');
  await page
    .getByLabel('WhatsApp con código de país')
    .fill('+54 9 341 555-0100');
  await expect(preview.getByRole('link', { name: /WhatsApp/ })).toHaveAttribute(
    'href',
    'https://wa.me/5493415550100',
  );
  await page
    .getByRole('combobox', { name: 'Estado de inscripción' })
    .selectOption('pending');
  await expect(
    preview.getByText(
      'Esperá a que el equipo confirme tu participación antes de hacer el pago.',
    ),
  ).toBeVisible();
  await save.click();
  await expect(page.getByText('Cambios guardados.')).toBeVisible();

  await kind.selectOption('main');
  await expect(alias).toHaveValue('');
  await expect(
    preview.getByRole('heading', { name: 'Pago de la inscripción' }),
  ).toHaveCount(0);
  await alias.fill('encuentro.test');
  await save.click();
  await expect(page.getByText('Cambios guardados.')).toBeVisible();
  await edition.selectOption('2028');
  await expect(alias).toHaveValue('');
  await expect(
    preview.getByText('Manos a la Obra · Edición 2028'),
  ).toBeVisible();

  await page.reload();
  await openEmails();
  await expect(alias).toHaveValue('visitas.test');
  await expect(page.getByLabel('Nombre y referencia')).toHaveValue(
    'Equipo de visitas',
  );
  await kind.selectOption('main');
  await expect(alias).toHaveValue('encuentro.test');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
