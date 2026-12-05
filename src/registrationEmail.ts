import { FIRST_EDITION } from './zones';
import { normalizeEmail, type EventInput } from './domain';

export const registrationEmailLabels = {
  monthly: 'Visita diagnóstico',
  main: 'Manos a la Obra',
};

export const paymentFields = {
  schedule: { label: 'Importes, cuotas y vencimientos', limit: 1500 },
  holder: { label: 'Titular de la cuenta', limit: 120 },
  bank: { label: 'Banco', limit: 120 },
  alias: { label: 'Alias', limit: 80 },
  account: { label: 'CBU o CVU', limit: 40 },
  taxId: { label: 'CUIT o CUIL', limit: 30 },
  reference: { label: 'Concepto de la transferencia', limit: 100 },
  instructions: { label: 'Comprobantes y consultas de pago', limit: 1500 },
};
export const transferFields = [
  'holder',
  'bank',
  'alias',
  'account',
  'taxId',
  'reference',
] as const;

export type RegistrationEmailContent = {
  payment: Record<keyof typeof paymentFields, string>;
  contacts: EmailContact[];
};

export type EmailContact = { name: string; whatsapp: string; email: string };

export type RegistrationEmailSettings = RegistrationEmailContent & {
  edition: number;
  kind: EventInput['kind'];
};

export const emptyRegistrationEmail: RegistrationEmailContent = {
  payment: {
    schedule: '',
    holder: '',
    bank: '',
    alias: '',
    account: '',
    taxId: '',
    reference: '',
    instructions: '',
  },
  contacts: [],
};

export const MAX_EMAIL_CONTACTS = 20;

export function whatsappNumber(value: string) {
  const digits = value.replace(/\D/g, '');
  return /^\+?[\d ().-]+$/.test(value) && /^[1-9]\d{7,14}$/.test(digits)
    ? digits
    : '';
}

export function isContactEmail(value: string) {
  return (
    /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(
      value,
    ) && value.length <= 254
  );
}

export function prepareRegistrationEmail({
  edition,
  kind,
  payment: inputPayment,
  contacts: inputContacts,
}: RegistrationEmailSettings): RegistrationEmailSettings {
  if (!Number.isInteger(edition) || edition < FIRST_EDITION || edition > 9999)
    throw new Error('Elegí un año válido para la edición.');

  const payment = { ...inputPayment };
  for (const key of Object.keys(
    paymentFields,
  ) as (keyof typeof paymentFields)[]) {
    const { label, limit } = paymentFields[key];
    payment[key] = payment[key].trim();
    if (payment[key].length > limit)
      throw new Error(`El campo «${label}» admite hasta ${limit} caracteres.`);
  }

  if (inputContacts.length > MAX_EMAIL_CONTACTS)
    throw new Error(`Podés cargar hasta ${MAX_EMAIL_CONTACTS} contactos.`);
  const contacts = inputContacts.map((contact, index) => {
    const name = contact.name.trim();
    const whatsapp = contact.whatsapp.trim();
    const email = normalizeEmail(contact.email);
    if (!name || name.length > 120)
      throw new Error(
        `Escribí el nombre del contacto ${index + 1} (hasta 120 caracteres).`,
      );
    if (!whatsapp && !email)
      throw new Error(`Agregá un WhatsApp o email para ${name}.`);
    if (whatsapp && (whatsapp.length > 40 || !whatsappNumber(whatsapp)))
      throw new Error(
        `Revisá el WhatsApp de ${name}. Incluí el código de país y de área.`,
      );
    if (email && !isContactEmail(email))
      throw new Error(`Revisá el email de ${name}.`);
    return { name, whatsapp, email };
  });
  return { edition, kind, payment, contacts };
}
