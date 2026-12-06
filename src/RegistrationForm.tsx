import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  MapPin,
  Check,
  Heart,
  Pencil,
} from 'lucide-react';
import { useData } from './data';
import {
  academicStatusLabels,
  activityUrl,
  formatDayMonthYear,
  formatSchedule,
  formatDeadline,
  missingProfileFields,
  normalizeParticipant,
  status,
  validateParticipant,
  validatePassword,
  validateProfile,
  type Event,
  type ParticipantSnapshot,
  type Profile,
  type RegistrationInput,
} from './domain';
import { ConvexError } from 'convex/values';
import { Modal, errorMessage } from './ui';
import { ATTACHMENT_ACCEPT, validateAttachments } from './attachments';
import { signInUrl } from './Account';
import {
  ParticipantFields,
  PreviousParticipationFields,
  readParticipantFields,
  readPreviousParticipation,
} from './ParticipantFields';
import { eventEdition } from './zones';

type Step = 'details' | 'activity' | 'confirm';
const stepLabels: Record<Step, string> = {
  details: 'Tus datos',
  activity: 'La actividad',
  confirm: 'Confirmar',
};
type Review = Profile & { participant: ParticipantSnapshot };
// People without an account can create one, or sign in, as they submit.
type AccountChoice = 'none' | 'signUp' | 'signIn';

function readDetails(form: FormData, withHistory: boolean): Review {
  return {
    name: String(form.get('name') ?? ''),
    email: String(form.get('email') ?? ''),
    phone: String(form.get('phone') ?? ''),
    participant: {
      ...readParticipantFields(form),
      ...(withHistory
        ? { previousParticipation: readPreviousParticipation(form) }
        : {}),
    },
  };
}

export function RegistrationForm({
  event,
  onClose,
}: {
  event: Event;
  onClose: () => void;
}) {
  const data = useData();
  const { account } = data;
  const formRef = useRef<HTMLFormElement>(null);
  // Decided when the form opens, so saving the record does not move steps.
  const [recordComplete] = useState(
    () => !!account && missingProfileFields(account).length === 0,
  );
  const [editing, setEditing] = useState(false);
  const steps: Step[] = [
    ...(recordComplete && !editing ? [] : ['details' as const]),
    ...(event.questions.length ? ['activity' as const] : []),
    'confirm',
  ];
  const [step, setStep] = useState<Step>(steps[0]);
  const [review, setReview] = useState<Review | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [approvalRequired, setApprovalRequired] = useState(false);
  const [error, setError] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const index = steps.indexOf(step);
  // Decided when the form opens: signing in from the form keeps its layout.
  const [anonymous] = useState(!account);
  // People without an account report their earlier editions; accounts
  // already have their history.
  const withHistory = anonymous;
  const [accountChoice, setAccountChoice] = useState<AccountChoice>('none');
  // An account created or entered from this form, before it is loaded.
  const [pending, setPending] = useState<RegistrationInput | null>(null);
  const joining = anonymous && !account && accountChoice !== 'none';

  const reviewForm = () => {
    const details = readDetails(new FormData(formRef.current!), withHistory);
    setReview({
      ...details,
      participant: normalizeParticipant(details.participant),
    });
  };
  // A complete record and no activity questions open on the review.
  useLayoutEffect(() => {
    if (step === 'confirm') reviewForm();
  }, []);
  const show = (next: Step) => {
    setError('');
    setStep(next);
    const form = formRef.current!;
    if (next === 'confirm') reviewForm();
    // Start each step at its top, where its heading is.
    requestAnimationFrame(() => {
      form.closest('dialog')?.scrollTo({ top: 0 });
      form.querySelector<HTMLElement>(`[data-step="${next}"] h3`)?.focus();
    });
  };
  // Browser rules first, then the same rules the server applies.
  const check = (name: Step) => {
    const form = formRef.current!;
    const fields = form.querySelectorAll<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >(`[data-step="${name}"] :is(input, select, textarea)`);
    for (const field of fields)
      if (!field.checkValidity()) {
        if (step !== name) show(name);
        requestAnimationFrame(() => field.reportValidity());
        return false;
      }
    if (name !== 'details') return true;
    const details = readDetails(new FormData(form), withHistory);
    try {
      validateProfile(details);
      if (!details.phone.trim()) throw new Error('Ingresá tu teléfono.');
      validateParticipant(
        normalizeParticipant(details.participant),
        eventEdition(event),
      );
      return true;
    } catch (err) {
      if (step !== name) show(name);
      setError(errorMessage(err));
      return false;
    }
  };

  const send = async (input: RegistrationInput) => {
    setBusy(true);
    setError('');
    try {
      const result = await data.register(input, files);
      setApprovalRequired(result.approvalRequired);
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  // The inscription waits for the new session, so it is linked to the
  // account and saves the record there.
  useEffect(() => {
    if (!pending || !account || data.loading) return;
    setPending(null);
    void send(pending);
  }, [pending, account, data.loading]);

  const submit = async () => {
    // Earlier steps can change after the review, through «Editar».
    if (!steps.every(check)) return;
    const form = new FormData(formRef.current!);
    const input: RegistrationInput = {
      eventId: event._id,
      ...readDetails(form, withHistory),
      answers: Object.fromEntries(
        event.questions.map((q) => [
          q.id,
          String(form.get(`answer-${q.id}`) ?? ''),
        ]),
      ),
      consent: form.get('consent') === 'on',
      website: String(form.get('website') ?? ''),
    };
    if (!joining) return await send(input);
    const password = String(form.get('password') ?? '');
    setError('');
    try {
      if (accountChoice === 'signUp') validatePassword(password);
    } catch (err) {
      return setError(errorMessage(err));
    }
    setBusy(true);
    try {
      if (accountChoice === 'signUp')
        await data.participantSignUp({
          name: input.name,
          email: input.email,
          password,
        });
      else await data.participantSignIn(input.email, password);
      setPending(input);
    } catch (err) {
      setBusy(false);
      // Auth errors are deliberately vague; show validation details only.
      setError(
        err instanceof ConvexError && typeof err.data === 'string'
          ? err.data
          : accountChoice === 'signUp'
            ? 'No pudimos crear la cuenta. Si ya tenés una cuenta con este email, elegí «Ya tengo una cuenta» e ingresá tu contraseña.'
            : 'No pudimos iniciar sesión. Revisá el email, la contraseña y tu conexión.',
      );
    }
  };

  if (done)
    return (
      <Modal title="¡Gracias por sumar tus manos!" onClose={onClose}>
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
          {anonymous && account && (
            <p className="notice">
              Tu cuenta quedó lista con tus datos: la próxima vez solo vas a
              tener que revisarlos.
            </p>
          )}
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
      </Modal>
    );

  return (
    <Modal title="Inscripción a la actividad" onClose={onClose}>
      <form
        ref={formRef}
        className="registration-form"
        // Each step is checked on its own; hidden steps would block the
        // browser's validation of the whole form.
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          if (step === 'confirm') await submit();
          else if (check(step)) show(steps[index + 1]);
        }}
      >
        <div className="registration-summary">
          <strong>{event.title}</strong>
          <span>
            {formatSchedule(event)} · {event.location}
          </span>
          <small>Cierra el {formatDeadline(event.deadline)} (Argentina)</small>
        </div>
        {data.demo && (
          <p className="notice">
            Vista de prueba. Usá datos ficticios; no se envían al equipo.
          </p>
        )}
        {event.requireApproval && (
          <p className="notice">
            Tu solicitud quedará pendiente hasta que el equipo la acepte.
          </p>
        )}
        {steps.length > 1 && (
          <ol className="form-steps" aria-label="Pasos de la inscripción">
            {steps.map((name, i) => (
              <li
                key={name}
                aria-current={name === step ? 'step' : undefined}
                className={i < index ? 'done' : undefined}
              >
                <span aria-hidden="true">
                  {i < index ? <Check size={14} /> : i + 1}
                </span>
                {stepLabels[name]}
              </li>
            ))}
          </ol>
        )}

        <FormStep name="details" current={step}>
          {!anonymous ? (
            <p className="muted small">
              {recordComplete
                ? 'Los cambios se guardan en tu cuenta para las próximas inscripciones.'
                : 'Completá tu ficha una sola vez: la guardamos en tu cuenta para las próximas inscripciones.'}{' '}
              Los campos con * son obligatorios.
            </p>
          ) : (
            <p className="muted small">
              Los campos con * son obligatorios. No necesitás una cuenta, pero
              con una no volvés a completar estos datos.{' '}
              <a className="text-link" href={signInUrl(activityUrl(event))}>
                Ingresá
              </a>{' '}
              si ya tenés una.
            </p>
          )}
          <fieldset className="form-group">
            <legend>Contacto</legend>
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
              Teléfono *
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                maxLength={40}
                defaultValue={account?.phone}
                placeholder="Código de área + número"
              />
            </label>
          </fieldset>
          <ParticipantFields initial={account ?? undefined} required />
          {withHistory && (
            <PreviousParticipationFields edition={eventEdition(event)} />
          )}
        </FormStep>

        <FormStep name="activity" current={step}>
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
        </FormStep>

        <FormStep name="confirm" current={step}>
          {review && (
            <RecordReview
              review={review}
              account={!anonymous}
              onEdit={() => {
                setEditing(true);
                show('details');
              }}
            />
          )}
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
          {anonymous && (
            <AccountFields
              choice={accountChoice}
              onChange={setAccountChoice}
              signedIn={!!account}
            />
          )}
          <label className="checkbox-label">
            <input type="checkbox" name="consent" required />
            <span>
              Autorizo al Equipo de Inscripciones del Proyecto Manos a la Obra a
              guardar mis datos, incluidos los de salud y alimentación que
              informe, para organizar esta actividad, contactarme sobre mi
              participación y avisar a mi contacto de emergencia si hace falta.
              *
            </span>
          </label>
        </FormStep>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="form-step-actions">
          {index > 0 && (
            <button
              type="button"
              className="button button-outline"
              disabled={busy}
              onClick={() => show(steps[index - 1])}
            >
              <ArrowLeft size={18} /> Atrás
            </button>
          )}
          {step === 'confirm' ? (
            <button
              type="submit"
              className="button"
              disabled={busy || status(event) !== 'open'}
            >
              {busy
                ? 'Guardando inscripción…'
                : joining
                  ? accountChoice === 'signUp'
                    ? 'Crear mi cuenta e inscribirme'
                    : 'Ingresar e inscribirme'
                  : event.requireApproval
                    ? 'Enviar mi solicitud'
                    : 'Confirmar mi inscripción'}
              <ArrowRight size={18} />
            </button>
          ) : (
            <button type="submit" className="button">
              Siguiente <ArrowRight size={18} />
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}

// Every step stays mounted, so values survive going back and forth and the
// form sends them all at the end.
function FormStep({
  name,
  current,
  children,
}: {
  name: Step;
  current: Step;
  children: ReactNode;
}) {
  return (
    <div className="form-step" data-step={name} hidden={name !== current}>
      <h3 tabIndex={-1}>{stepLabels[name]}</h3>
      {children}
    </div>
  );
}

function RecordReview({
  review,
  account,
  onEdit,
}: {
  review: Review;
  account: boolean;
  onEdit: () => void;
}) {
  const { participant: p } = review;
  const contact = p.emergencyContact;
  const studies = [
    p.academicStatus && academicStatusLabels[p.academicStatus],
    p.career,
    p.institution,
  ].filter(Boolean);
  const previous = p.previousParticipation;
  return (
    <section className="record-review" aria-labelledby="record-review-title">
      <div className="record-review-header">
        <h4 id="record-review-title">
          {account ? 'Tus datos de la cuenta' : 'Tus datos'}
        </h4>
        <button
          type="button"
          className="button button-outline button-small"
          onClick={onEdit}
        >
          <Pencil size={14} /> Editar
        </button>
      </div>
      <p className="muted small">
        Revisá que sigan al día, sobre todo la alimentación y el contacto de
        emergencia.
      </p>
      <dl>
        <dt>Alimentación</dt>
        <dd>{p.dietaryRestriction ?? 'Sin restricciones'}</dd>
        <dt>Contacto de emergencia</dt>
        <dd>
          {contact.name} ({contact.relationship}) · {contact.phone}
        </dd>
        <dt>Nombre</dt>
        <dd>{review.name.trim()}</dd>
        <dt>Contacto</dt>
        <dd>
          {review.email.trim()} · {review.phone.trim()}
        </dd>
        <dt>DNI y nacimiento</dt>
        <dd>
          {p.dni} · {formatDayMonthYear(p.birthDate)}
        </dd>
        {studies.length > 0 && (
          <>
            <dt>Estudios y trabajo</dt>
            <dd>{studies.join(' · ')}</dd>
          </>
        )}
        {previous && (
          <>
            <dt>Participación anterior</dt>
            <dd>
              {previous === 'none'
                ? 'Primera vez'
                : `${previous.edition} · ${previous.zone}`}
            </dd>
          </>
        )}
      </dl>
    </section>
  );
}

function AccountFields({
  choice,
  onChange,
  signedIn,
}: {
  choice: AccountChoice;
  onChange: (choice: AccountChoice) => void;
  signedIn: boolean;
}) {
  if (signedIn)
    return (
      <p className="notice">
        Ya ingresaste a tu cuenta: la inscripción quedará vinculada a ella.
      </p>
    );
  const signUp = choice === 'signUp';
  return (
    <fieldset className="form-group account-fields">
      <legend>
        Cuenta <span className="optional">(opcional)</span>
      </legend>
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={choice !== 'none'}
          onChange={(e) => onChange(e.target.checked ? 'signUp' : 'none')}
        />
        <span>
          Guardar mis datos en una cuenta para no volver a completarlos.
        </span>
      </label>
      {choice !== 'none' && (
        <>
          <div className="account-choice">
            <label className="checkbox-label">
              <input
                type="radio"
                name="accountChoice"
                checked={signUp}
                onChange={() => onChange('signUp')}
              />
              <span>Crear una cuenta</span>
            </label>
            <label className="checkbox-label">
              <input
                type="radio"
                name="accountChoice"
                checked={!signUp}
                onChange={() => onChange('signIn')}
              />
              <span>Ya tengo una cuenta</span>
            </label>
          </div>
          <label>
            Contraseña *
            <input
              // Remounted per choice, so the browser offers the right kind.
              key={choice}
              name="password"
              type="password"
              autoComplete={signUp ? 'new-password' : 'current-password'}
              required
              minLength={signUp ? 8 : undefined}
              maxLength={128}
            />
            <small>
              {signUp
                ? 'Al menos 8 caracteres. La cuenta usa el email que ingresaste.'
                : 'Ingresás con el email que pusiste en tus datos.'}
            </small>
          </label>
        </>
      )}
    </fieldset>
  );
}
