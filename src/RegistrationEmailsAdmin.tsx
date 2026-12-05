import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  confirmationTemplate,
  receivedTemplate,
} from '../convex/emailTemplate';
import { useData } from './data';
import type { Event, EventInput } from './domain';
import {
  emptyRegistrationEmail,
  MAX_EMAIL_CONTACTS,
  paymentFields,
  registrationEmailLabels,
  transferFields,
  type EmailContact,
  type RegistrationEmailContent,
} from './registrationEmail';
import { errorMessage } from './ui';
import { editionOf, eventEdition } from './zones';

type Kind = EventInput['kind'];

export function RegistrationEmailsAdmin() {
  const { events, registrationEmails } = useData();
  const currentEdition = editionOf(Date.now());
  const [edition, setEdition] = useState(currentEdition);
  const [kind, setKind] = useState<Kind>('monthly');
  if (!registrationEmails) return <p role="status">Cargando correos…</p>;

  const editions = [
    ...new Set([
      currentEdition,
      currentEdition + 1,
      ...events.map(eventEdition),
      ...registrationEmails.map((settings) => settings.edition),
    ]),
  ].sort((a, b) => b - a);
  const activities = events.filter(
    (event) => event.kind === kind && eventEdition(event) === edition,
  );
  const settings = registrationEmails.find(
    (item) => item.edition === edition && item.kind === kind,
  );

  return (
    <div className="registration-emails">
      <div className="section-heading">
        <div>
          <h2>Correos de inscripción</h2>
          <p>
            Los cambios se aplican a las próximas inscripciones del tipo y la
            edición que elijas.
          </p>
        </div>
      </div>
      <div className="registration-email-filters">
        <label>
          Edición
          <select
            value={edition}
            onChange={(e) => setEdition(Number(e.target.value))}
          >
            {editions.map((year) => (
              <option key={year}>{year}</option>
            ))}
          </select>
        </label>
        <label>
          Tipo de actividad
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as Kind)}
          >
            <option value="monthly">{registrationEmailLabels.monthly}</option>
            <option value="main">{registrationEmailLabels.main}</option>
          </select>
        </label>
      </div>
      <p className="muted small">
        Las visitas de agosto a diciembre pertenecen a la edición del enero
        siguiente.
      </p>
      <EmailEditor
        key={`${edition}-${kind}`}
        edition={edition}
        kind={kind}
        activities={activities}
        saved={settings ?? emptyRegistrationEmail}
      />
    </div>
  );
}

function EmailEditor({
  edition,
  kind,
  activities,
  saved,
}: {
  edition: number;
  kind: Kind;
  activities: Event[];
  saved: RegistrationEmailContent;
}) {
  const { saveRegistrationEmail } = useData();
  const [draft, setDraft] = useState<RegistrationEmailContent | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const content = draft ?? saved;
  const change = (next: RegistrationEmailContent) => {
    setFeedback('');
    setDraft(next);
  };
  const setPayment = (
    key: keyof RegistrationEmailContent['payment'],
    value: string,
  ) => change({ ...content, payment: { ...content.payment, [key]: value } });
  const setContact = (
    index: number,
    field: keyof EmailContact,
    value: string,
  ) =>
    change({
      ...content,
      contacts: content.contacts.map((contact, i) =>
        index === i ? { ...contact, [field]: value } : contact,
      ),
    });

  return (
    <div className="registration-email-layout">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || !draft) return;
          setBusy(true);
          setError('');
          setFeedback('');
          try {
            await saveRegistrationEmail({ ...draft, edition, kind });
            setDraft(null);
            setFeedback('Cambios guardados.');
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset className="registration-email-fields" disabled={busy}>
          <section
            className="panel registration-email-panel"
            aria-labelledby="email-payment-heading"
          >
            <h3 id="email-payment-heading">Pago</h3>
            <p className="muted small">
              Dejá estos campos vacíos si la actividad no requiere pago.
            </p>
            <label>
              {paymentFields.schedule.label}
              <textarea
                rows={3}
                maxLength={paymentFields.schedule.limit}
                value={content.payment.schedule}
                onChange={(e) => setPayment('schedule', e.target.value)}
                placeholder="Ej. Segunda cuota de $… del 5 al 10 de diciembre."
              />
            </label>
            <div className="form-row">
              {transferFields.map((key) => (
                <label key={key}>
                  {paymentFields[key].label}
                  <input
                    maxLength={paymentFields[key].limit}
                    value={content.payment[key]}
                    onChange={(e) => setPayment(key, e.target.value)}
                  />
                </label>
              ))}
            </div>
            <label>
              {paymentFields.instructions.label}
              <textarea
                rows={3}
                maxLength={paymentFields.instructions.limit}
                value={content.payment.instructions}
                onChange={(e) => setPayment('instructions', e.target.value)}
                placeholder="Indicá a quién mandar el comprobante o con quién hablar si hay dificultades para pagar."
              />
            </label>
          </section>
          <section
            className="panel registration-email-panel"
            aria-labelledby="email-contacts-heading"
          >
            <h3 id="email-contacts-heading">Contactos del equipo</h3>
            <p className="muted small">
              Cargá referentes de barrio o de inscripciones con WhatsApp, email
              o ambos.
            </p>
            {content.contacts.map((contact, index) => (
              <fieldset className="registration-email-contact" key={index}>
                <legend>Contacto {index + 1}</legend>
                <button
                  className="icon-button"
                  type="button"
                  aria-label={`Quitar contacto ${index + 1}`}
                  onClick={() =>
                    change({
                      ...content,
                      contacts: content.contacts.filter((_, i) => i !== index),
                    })
                  }
                >
                  <Trash2 size={16} />
                </button>
                <label>
                  Nombre y referencia
                  <input
                    required
                    maxLength={120}
                    value={contact.name}
                    onChange={(e) => setContact(index, 'name', e.target.value)}
                    placeholder="Ej. Ana — referente de Barrio Norte"
                  />
                </label>
                <label>
                  WhatsApp con código de país
                  <input
                    type="tel"
                    maxLength={40}
                    value={contact.whatsapp}
                    onChange={(e) =>
                      setContact(index, 'whatsapp', e.target.value)
                    }
                    placeholder="Ej. +54 9 341 …"
                  />
                </label>
                <label>
                  Email
                  <input
                    type="email"
                    maxLength={254}
                    value={contact.email}
                    onChange={(e) => setContact(index, 'email', e.target.value)}
                  />
                </label>
              </fieldset>
            ))}
            <button
              type="button"
              className="button button-outline button-small"
              disabled={content.contacts.length >= MAX_EMAIL_CONTACTS}
              onClick={() =>
                change({
                  ...content,
                  contacts: [
                    ...content.contacts,
                    { name: '', whatsapp: '', email: '' },
                  ],
                })
              }
            >
              <Plus size={16} /> Agregar contacto
            </button>
          </section>
          <div className="registration-email-save">
            <button className="button" disabled={!draft}>
              {busy ? 'Guardando…' : 'Guardar cambios'}
            </button>
            {feedback && <p role="status">{feedback}</p>}
          </div>
        </fieldset>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
      <EmailPreview
        edition={edition}
        kind={kind}
        activities={activities}
        content={content}
      />
    </div>
  );
}

function EmailPreview({
  edition,
  kind,
  activities,
  content,
}: {
  edition: number;
  kind: Kind;
  activities: Event[];
  content: RegistrationEmailContent;
}) {
  const [activityId, setActivityId] = useState('');
  const [status, setStatus] = useState<'accepted' | 'pending'>();
  const activity =
    activities.find((event) => event._id === activityId) ?? activities[0];
  // The settings only apply to the accepted email, so preview it by default.
  const currentStatus = status ?? 'accepted';
  const date = kind === 'main' ? `${edition}-01-12` : `${edition - 1}-10-24`;
  const event: EventInput = activity ?? {
    title: registrationEmailLabels[kind],
    kind,
    date,
    description: '',
    location: 'Punto de encuentro de ejemplo',
    deadline: 0,
    visible: false,
    accepting: false,
    capacity: 0,
    questions: [],
  };
  const participant = {
    _id: 'Inscripción de ejemplo',
    name: 'Alex',
    email: 'alex@example.com',
    phone: '',
    answers: {},
  };
  const preview =
    currentStatus === 'pending'
      ? receivedTemplate(event, participant)
      : confirmationTemplate(
          event,
          participant,
          content,
          activity?.requireApproval === true,
        );

  return (
    <section
      className="panel registration-email-panel registration-email-preview"
      aria-labelledby="email-preview-heading"
    >
      <h3 id="email-preview-heading">Vista previa</h3>
      <p className="muted small">
        Podés revisar los cambios antes de guardarlos.
      </p>
      <div className="form-row">
        <label>
          Actividad
          <select
            value={activity?._id ?? ''}
            onChange={(e) => {
              setActivityId(e.target.value);
              setStatus(undefined);
            }}
            disabled={!activities.length}
          >
            {activities.length ? (
              activities.map((event) => (
                <option key={event._id} value={event._id}>
                  {event.title}
                </option>
              ))
            ) : (
              <option value="">Actividad de ejemplo</option>
            )}
          </select>
        </label>
        <label>
          Correo
          <select
            value={currentStatus}
            onChange={(e) => setStatus(e.target.value as typeof status)}
          >
            <option value="accepted">Inscripción aceptada</option>
            <option value="pending">
              Inscripción recibida (requiere aprobación)
            </option>
          </select>
        </label>
      </div>
      {currentStatus === 'pending' && (
        <p className="muted small">
          Las actividades con aprobación manual envían este aviso al
          inscribirse. El correo con pago y contactos llega al aceptar la
          inscripción.
        </p>
      )}
      <p className="registration-email-subject">
        <strong>Asunto</strong> {preview.subject}
      </p>
      <iframe title="Correo de inscripción" srcDoc={preview.html} sandbox="" />
    </section>
  );
}
