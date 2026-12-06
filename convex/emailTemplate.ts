import { formatSchedule, type EventInput } from '../src/domain';
import {
  isContactEmail,
  paymentFields,
  registrationEmailLabels,
  transferFields,
  whatsappNumber,
  type RegistrationEmailContent,
} from '../src/registrationEmail';
import { eventEdition } from '../src/zones';

type Participant = {
  _id: string;
  name: string;
  email: string;
  phone: string;
  answers: Record<string, string>;
  attachments?: { name: string }[];
};

type EmailDetail = [label: string, value: string];
type EmailSection = {
  title: string;
  paragraphs?: string[];
  details?: EmailDetail[];
  links?: { label: string; value: string; href: string }[];
  note?: string;
};

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        character
      ]!,
  );

const multiline = (value: string) =>
  escapeHtml(value).replace(/\r\n?|\n/g, '<br>');

// Same palette as src/styles.css. Keep the colors inline for email clients.
const brand = '#f8c514';
const brandLight = '#fef5cd';
const brandInk = '#5c4a08';
const ink = '#111827';
const muted = '#4b5563';
const project = 'Proyecto Manos a la Obra';

export function renderEmail({
  subject,
  category,
  heading,
  introduction,
  sections,
  closing,
}: {
  subject: string;
  category: string;
  heading: string;
  introduction: string[];
  sections: EmailSection[];
  closing: string;
}) {
  const paragraph = (value: string) =>
    `<p style="margin:0 0 12px;line-height:1.6;overflow-wrap:break-word">${multiline(value)}</p>`;
  const sectionHtml = sections.map(
    ({ title, paragraphs = [], details = [], links = [], note }) => {
      const rows = [
        ...details.map(([label, value]) => ({
          label,
          value: multiline(value),
        })),
        ...links.map(({ label, value, href }) => ({
          label,
          value: `<a href="${escapeHtml(href)}" target="_blank" style="color:${brandInk};font-weight:bold;text-decoration:underline">${escapeHtml(value)}</a>`,
        })),
      ];
      return `<h2 style="margin:24px 0 8px;font-size:19px;line-height:1.25">${escapeHtml(title)}</h2>
      ${paragraphs.map(paragraph).join('')}
      ${
        rows.length
          ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;margin:0 0 12px">
        ${rows.map(({ label, value }, index) => `<tr><td style="padding:8px 12px;${index ? 'border-top:1px solid #e5e7eb;' : ''}overflow-wrap:anywhere;word-wrap:break-word"><span style="font-size:13px;color:${muted}">${multiline(label)}</span><br>${value}</td></tr>`).join('')}
      </table>`
          : ''
      }
      ${note ? paragraph(note) : ''}`;
    },
  );

  return {
    subject: subject.replace(/[\r\n]+/g, ' '),
    text: [
      ...introduction,
      ...sections.map(
        ({ title, paragraphs = [], details = [], links = [], note }) =>
          [
            title,
            ...paragraphs,
            ...details.map(([label, value]) => `${label}: ${value}`),
            ...links.map(
              ({ label, value, href }) => `${label}: ${value} (${href})`,
            ),
            ...(note ? [note] : []),
          ].join('\n'),
      ),
      closing,
      project,
    ].join('\n\n'),
    html: `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(heading)}</title></head>
<body style="margin:0;background:#f9fafb;color:${ink};font:16px/1.5 Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb"><tr><td align="center" style="padding:16px 10px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border:1px solid #e5e7eb;border-top:5px solid ${brand};border-radius:12px;text-align:left;table-layout:fixed">
<tr><td style="padding:20px;background:${brandLight};color:${brandInk}">
<p style="margin:0 0 6px;font-size:14px;font-weight:bold">${escapeHtml(category)}</p>
<h1 style="margin:0;font-size:27px;line-height:1.2;color:${ink}">${escapeHtml(heading)}</h1>
</td></tr>
<tr><td style="padding:20px">
${introduction.map(paragraph).join('')}
${sectionHtml.join('')}
<p style="margin:24px 0 0;font-weight:bold;color:${brandInk}">${escapeHtml(closing)}</p>
</td></tr>
<tr><td style="padding:14px 20px;border-top:1px solid #e5e7eb;color:${muted};font-size:13px">${project}</td></tr>
</table>
</td></tr></table>
</body></html>`,
  };
}

export function confirmationTemplate(
  event: EventInput,
  participant: Participant,
  settings?: RegistrationEmailContent,
  // True when the team accepted an inscription that was pending approval.
  approved = false,
) {
  const heading = 'Inscripción confirmada';
  const message = `${approved ? 'El equipo de Manos a la Obra aceptó tu inscripción.' : 'Tu inscripción fue registrada y aceptada.'} ${event.kind === 'main' ? '¡Nos vemos en el Manos a la Obra!' : '¡Te esperamos en la visita!'}`;
  const activityDetails = scheduleDetails(event);
  const sections: EmailSection[] = [
    { title: 'Datos de la actividad', details: activityDetails },
  ];

  const payment = settings?.payment;
  if (payment && Object.values(payment).some((value) => value.trim())) {
    const bankDetails = transferFields
      .filter((key) => payment[key].trim())
      .map((key): EmailDetail => [
        paymentFields[key].label,
        payment[key].trim(),
      ]);
    const paragraphs: string[] = [];
    if (payment.schedule.trim()) paragraphs.push(payment.schedule.trim());
    sections.push({
      title: 'Pago de la inscripción',
      paragraphs,
      details: bankDetails,
      note: payment.instructions.trim(),
    });
  }

  const links = (settings?.contacts ?? []).flatMap(
    ({ name, whatsapp, email }) => {
      const number = whatsappNumber(whatsapp.trim());
      const address = email.trim();
      return [
        ...(number
          ? [
              {
                label: name,
                value: `WhatsApp · ${whatsapp.trim()}`,
                href: `https://wa.me/${number}`,
              },
            ]
          : []),
        ...(isContactEmail(address)
          ? [
              {
                label: name,
                value: address,
                href: `mailto:${encodeURIComponent(address).replace('%40', '@')}`,
              },
            ]
          : []),
      ];
    },
  );
  if (links.length) sections.push({ title: 'Contactos del equipo', links });

  const details: EmailDetail[] = [
    ['Estado', 'Aceptada'],
    ['Número de inscripción', participant._id],
    ['Nombre', participant.name],
    ['Email', participant.email],
    ['Teléfono', participant.phone || 'No informado'],
    ...event.questions.map((question): EmailDetail => [
      question.label,
      participant.answers[question.id] || 'Sin respuesta',
    ]),
  ];
  if (participant.attachments?.length)
    details.push([
      'Documentos recibidos',
      participant.attachments.map((file) => file.name).join(', '),
    ]);
  sections.push({ title: 'Tu inscripción', details });

  return renderEmail({
    subject: `${heading} · ${event.title}`,
    category: category(event),
    heading,
    introduction: [`Hola, ${participant.name}.`, message],
    sections,
    closing: closing(event),
  });
}

// Short notice for inscriptions that wait for approval. The full form email,
// with payment details and contacts, is sent once the team accepts it.
export function receivedTemplate(event: EventInput, participant: Participant) {
  const heading = 'Inscripción recibida';
  return renderEmail({
    subject: `${heading} · ${event.title}`,
    category: category(event),
    heading,
    introduction: [
      `Hola, ${participant.name}.`,
      'Recibimos tu inscripción. Antes de confirmar tu participación, el equipo de Manos a la Obra tiene que aceptarla.',
      'Cuando sea aceptada, te vamos a enviar otro correo con todos los datos de la actividad y los pasos a seguir. No hace falta que hagas ningún pago hasta entonces.',
    ],
    sections: [
      {
        title: 'Tu solicitud',
        details: [
          ...scheduleDetails(event, false),
          ['Estado', 'Pendiente de aprobación'],
          ['Número de inscripción', participant._id],
        ],
      },
    ],
    closing: closing(event),
  });
}

function scheduleDetails(event: EventInput, instructions = true) {
  const details: EmailDetail[] = [
    ['Actividad', event.title],
    ['Fecha y horario (Argentina, UTC−3)', formatSchedule(event)],
    ['Lugar', event.location],
  ];
  if (instructions && event.instructions?.trim())
    details.push(['Indicaciones para participantes', event.instructions]);
  return details;
}

const category = (event: EventInput) =>
  `${registrationEmailLabels[event.kind]} · Edición ${eventEdition(event)}`;

const closing = (event: EventInput) =>
  event.kind === 'main'
    ? '¡Gracias por sumarte al Manos a la Obra!'
    : '¡Gracias por sumarte a esta visita diagnóstico!';

// Confirms that a participant owns their account address, or the address they
// want to switch the account to.
export function verificationTemplate({
  name,
  link,
  change,
  hours,
}: {
  name: string;
  link: string;
  change: boolean;
  hours: number;
}) {
  const heading = change ? 'Confirmá tu nuevo email' : 'Verificá tu email';
  return renderEmail({
    subject: `${heading} | ${project}`,
    category: 'Tu cuenta',
    heading,
    introduction: [
      name ? `Hola, ${name}.` : 'Hola.',
      change
        ? 'Pediste usar esta dirección para ingresar a tu cuenta de la Plataforma de Inscripciones. El cambio se aplica cuando abras el enlace.'
        : 'Confirmá que esta dirección es tuya para terminar de configurar tu cuenta de la Plataforma de Inscripciones.',
    ],
    sections: [
      {
        title: change ? 'Confirmar el cambio' : 'Verificar la dirección',
        links: [
          {
            label: `El enlace vence en ${hours} horas y se puede usar una sola vez`,
            value: change ? 'Confirmar mi nuevo email' : 'Verificar mi email',
            href: link,
          },
        ],
      },
    ],
    closing: change
      ? 'Si no pediste este cambio, podés ignorar este correo: tu cuenta sigue usando la dirección anterior.'
      : 'Si no creaste una cuenta, podés ignorar este correo.',
  });
}
