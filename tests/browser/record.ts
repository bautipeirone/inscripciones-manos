import type { Locator } from '@playwright/test';

// Completes the participant record that every inscription requires.
export async function fillRecord(dialog: Locator) {
  await dialog
    .getByRole('textbox', { name: 'Teléfono *', exact: true })
    .fill('341 555-0000');
  await dialog.getByLabel('DNI *').fill('30123456');
  await dialog.getByLabel('Fecha de nacimiento *').fill('06/07/2002');
  await dialog.getByLabel('Nombre del contacto').fill('Silvina Pérez');
  await dialog.getByLabel('Vínculo').fill('Madre');
  await dialog.getByLabel('Teléfono del contacto').fill('341 555-1111');
  // Only people without an account report their earlier editions.
  const previous = dialog.getByLabel(
    '¿Participaste en un Manos a la Obra anterior? *',
  );
  if (await previous.count()) await previous.selectOption('no');
}

export async function next(dialog: Locator) {
  await dialog.getByRole('button', { name: 'Siguiente' }).click();
}
