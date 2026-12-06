import { useState } from 'react';
import { ArrowRight, CalendarDays, MapPin, Check, Heart } from 'lucide-react';
import { useData } from './data';
import {
  activityUrl,
  formatSchedule,
  formatDeadline,
  status,
  type Event,
} from './domain';
import { Modal, errorMessage } from './ui';
import { ATTACHMENT_ACCEPT, validateAttachments } from './attachments';
import { signInUrl } from './Account';

export function RegistrationForm({
  event,
  onClose,
}: {
  event: Event;
  onClose: () => void;
}) {
  const data = useData();
  const { account } = data;
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [approvalRequired, setApprovalRequired] = useState(false);
  const [error, setError] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  return (
    <Modal
      title={
        done ? '¡Gracias por sumar tus manos!' : 'Inscripción a la actividad'
      }
      onClose={onClose}
    >
      {done ? (
        <div className="success-state">
          <span className="success-icon">
            <Check />
          </span>
          <h3>Tu inscripción fue recibida.</h3>
          {approvalRequired ? (
            <p className="notice">
              Las nuevas inscripciones quedan pendientes de aprobación. El
              equipo debe aceptar una solicitud nueva antes de confirmar la
              participación.
            </p>
          ) : (
            <p>Las nuevas inscripciones se aceptan automáticamente.</p>
          )}
          <p>
            Si ya te habías anotado con este email, conservamos tu inscripción
            original y su estado de aprobación.
          </p>
          <div className="registration-summary">
            <strong>{event.title}</strong>
            <span>
              <CalendarDays size={16} />
              {formatSchedule(event)}
            </span>
            <span>
              <MapPin size={16} />
              {event.location}
            </span>
          </div>
          <p className="muted">
            Guardá estos datos. El equipo podrá contactarte con más información.
          </p>
          {account && (
            <p className="muted">
              Podés consultar tus inscripciones y su estado en{' '}
              <a className="text-link" href="/account">
                Mi cuenta
              </a>
              .
            </p>
          )}
          {data.demo && (
            <p className="notice">
              Modo de prueba: esto no es una inscripción real.
            </p>
          )}
          <button className="button full-width" onClick={onClose}>
            Listo <Heart size={18} />
          </button>
        </div>
      ) : (
        <form
          className="registration-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            setBusy(true);
            setError('');
            const form = new FormData(e.currentTarget);
            try {
              const result = await data.register(
                {
                  eventId: event._id,
                  name: String(form.get('name')),
                  email: String(form.get('email')),
                  phone: String(form.get('phone')),
                  answers: Object.fromEntries(
                    event.questions.map((q) => [
                      q.id,
                      String(form.get(`answer-${q.id}`) ?? ''),
                    ]),
                  ),
                  consent: form.get('consent') === 'on',
                  website: String(form.get('website') ?? ''),
                  saveProfile: !!account && form.get('saveProfile') === 'on',
                },
                files,
              );
              setApprovalRequired(result.approvalRequired);
              setDone(true);
            } catch (err) {
              setError(errorMessage(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="registration-summary">
            <strong>{event.title}</strong>
            <span>
              {formatSchedule(event)} · {event.location}
            </span>
            <small>
              Cierra el {formatDeadline(event.deadline)} (Argentina)
            </small>
          </div>
          {data.demo && (
            <p className="notice">
              Vista de prueba. Usá datos ficticios; no se envían al equipo.
            </p>
          )}
          {account ? (
            <p className="muted small">
              Los campos con * son obligatorios. Completamos tus datos con tu
              cuenta: revisalos antes de confirmar. El equipo también verá tus
              estudios, tu contacto de emergencia y tu barrio.
            </p>
          ) : (
            <p className="muted small">
              Los campos con * son obligatorios. No necesitás crear una cuenta.{' '}
              <a className="text-link" href={signInUrl(activityUrl(event))}>
                Ingresá
              </a>{' '}
              si tenés una para completar tus datos.
            </p>
          )}
          {event.requireApproval && (
            <p className="notice">
              Tu solicitud quedará pendiente hasta que el equipo la acepte.
            </p>
          )}
          <label>
            Nombre y apellido *
            <input
              name="name"
              autoComplete="name"
              required
              minLength={2}
              maxLength={120}
              defaultValue={account?.name}
              placeholder="Como te gusta que te llamen"
            />
          </label>
          <label>
            Email *
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              defaultValue={account?.email}
              // Inscriptions made with an account use its email.
              readOnly={!!account}
              placeholder="vos@ejemplo.com"
            />
            <small>
              {account ? (
                <>
                  Es el email de tu cuenta. Podés cambiarlo en{' '}
                  <a className="text-link" href="/account#datos">
                    Mi cuenta
                  </a>
                  .
                </>
              ) : (
                'Usá el mismo email para evitar inscripciones repetidas.'
              )}
            </small>
          </label>
          <label>
            Teléfono <span className="optional">(opcional)</span>
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              maxLength={40}
              defaultValue={account?.phone}
              placeholder="Código de área + número"
            />
          </label>
          {event.questions.map((q) => (
            <label key={q.id}>
              {q.label}
              {q.required ? ' *' : ' (opcional)'}
              {q.type === 'textarea' ? (
                <textarea
                  name={`answer-${q.id}`}
                  required={q.required}
                  maxLength={2000}
                  rows={3}
                />
              ) : q.type === 'select' ? (
                <select
                  name={`answer-${q.id}`}
                  required={q.required}
                  defaultValue=""
                >
                  <option value="">Elegí una opción</option>
                  {q.options.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  name={`answer-${q.id}`}
                  required={q.required}
                  maxLength={2000}
                />
              )}
            </label>
          ))}
          <label>
            Documentos <span className="optional">(opcional)</span>
            <input
              type="file"
              accept={ATTACHMENT_ACCEPT}
              multiple
              disabled={busy}
              aria-describedby="attachment-help"
              onChange={(e) => {
                const selected = Array.from(e.currentTarget.files ?? []);
                setError('');
                try {
                  validateAttachments(
                    selected.map((file) => ({
                      name: file.name,
                      contentType: file.type,
                      size: file.size,
                    })),
                  );
                  setFiles(selected);
                } catch (error) {
                  setFiles([]);
                  e.currentTarget.value = '';
                  setError(errorMessage(error));
                }
              }}
            />
            <small id="attachment-help">
              Podés adjuntar comprobantes de pago o transferencia. Hasta 3
              archivos PDF, JPEG o PNG de 5 MB cada uno. Solo el equipo podrá
              descargarlos.
            </small>
          </label>
          {files.length > 0 && (
            <ul className="attachment-list">
              {files.map((file, index) => (
                <li key={index}>
                  {file.name} · {(file.size / 1024).toFixed(0)} KB
                </li>
              ))}
            </ul>
          )}
          <div className="honeypot" aria-hidden="true">
            <label>
              Website
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          {account && (
            <label className="checkbox-label">
              <input type="checkbox" name="saveProfile" defaultChecked />
              <span>
                Guardar mi nombre y teléfono en mi cuenta para próximas
                inscripciones.
              </span>
            </label>
          )}
          <label className="checkbox-label">
            <input type="checkbox" name="consent" required />
            <span>
              Autorizo al Equipo de Inscripciones del Proyecto Manos a la Obra a
              guardar mis datos para organizar esta actividad y contactarme
              sobre mi participación. *
            </span>
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="button full-width"
            disabled={busy || status(event) !== 'open'}
          >
            {busy
              ? 'Guardando inscripción…'
              : event.requireApproval
                ? 'Enviar mi solicitud'
                : 'Confirmar mi inscripción'}
            <ArrowRight size={18} />
          </button>
        </form>
      )}
    </Modal>
  );
}
