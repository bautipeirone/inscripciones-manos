import { useEffect, useState, type KeyboardEvent } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Download,
  Eye,
  EyeOff,
  FileText,
  LockKeyhole,
  Pause,
  Play,
  Plus,
  Search,
  Settings2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useData } from './data';
import { PasswordRecovery } from './PasswordRecovery';
import { Inventories } from './Inventories';
import { ConfirmationEmail } from './ConfirmationEmail';
import { AboutAdmin } from './AboutAdmin';
import { RegistrationEmailsAdmin } from './RegistrationEmailsAdmin';
import {
  ageOn,
  csvCell,
  formatDate,
  formatDayMonthYear,
  normalizeDni,
  previousParticipationText,
  recordFieldIn,
  recordFieldLabels,
  formatSchedule,
  formatDeadline,
  status,
  academicStatusLabels,
  registrationStatusLabels,
  type AcademicStatus,
  type Event,
  type EventInput,
  type AccountSummary,
  type PersonInfo,
  type Question,
  type Registration,
} from './domain';
import { Modal, Status, errorMessage } from './ui';
import type { ZoneOverview } from './zones';
import { SiteHeader, SiteFooter } from './Layout';

export function Admin({ onHome }: { onHome: () => void }) {
  const data = useData();
  const [tab, setTab] = useState<
    'activities' | 'inventories' | 'about' | 'emails'
  >('activities');
  const [editor, setEditor] = useState<Event | 'new' | null>(null);
  const [view, setView] = useState<Event | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  if (data.loading)
    return (
      <main className="setup-page" role="status">
        Cargando administración…
      </main>
    );
  if (!data.admin) return <Login />;
  const events = data.events
    .filter((e) =>
      e.title.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const change = async (event: Event, visible: boolean, accepting: boolean) => {
    setBusy(event._id);
    setError('');
    try {
      await data.availability(event, visible, accepting);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="admin-page">
      {data.demo && (
        <div className="demo-bar">
          <span>
            Administración de prueba · Los cambios solo se guardan en este
            navegador
          </span>
        </div>
      )}
      <SiteHeader>
        <button className="nav-link" onClick={onHome}>
          Ver sitio
        </button>
        <button
          className="nav-link"
          onClick={() =>
            void data.signOut().catch((err) => setError(errorMessage(err)))
          }
        >
          Cerrar sesión
        </button>
      </SiteHeader>
      <main className="container admin-main">
        <div className="section-heading">
          <div>
            <h1>Administración</h1>
            <p>
              Sesión iniciada como <strong>{data.admin.email}</strong>.
            </p>
          </div>
          {tab === 'activities' && (
            <button className="button" onClick={() => setEditor('new')}>
              <Plus size={18} /> Nueva actividad
            </button>
          )}
        </div>
        <div
          className="filter-tabs admin-tabs"
          role="tablist"
          aria-label="Secciones de administración"
          onKeyDown={(e) => {
            const tabs = Array.from(
              e.currentTarget.querySelectorAll<HTMLButtonElement>(
                '[role="tab"]',
              ),
            );
            const index = tabs.indexOf(e.target as HTMLButtonElement);
            if (index < 0) return;
            const next =
              e.key === 'ArrowRight'
                ? (index + 1) % tabs.length
                : e.key === 'ArrowLeft'
                  ? (index + tabs.length - 1) % tabs.length
                  : e.key === 'Home'
                    ? 0
                    : e.key === 'End'
                      ? tabs.length - 1
                      : null;
            if (next !== null) {
              e.preventDefault();
              tabs[next].focus();
              tabs[next].click();
            }
          }}
        >
          <button
            id="activities-tab"
            role="tab"
            aria-selected={tab === 'activities'}
            aria-controls="activities-panel"
            tabIndex={tab === 'activities' ? 0 : -1}
            className={tab === 'activities' ? 'active' : ''}
            onClick={() => setTab('activities')}
          >
            Actividades
          </button>
          <button
            id="inventories-tab"
            role="tab"
            aria-selected={tab === 'inventories'}
            aria-controls="inventories-panel"
            tabIndex={tab === 'inventories' ? 0 : -1}
            className={tab === 'inventories' ? 'active' : ''}
            onClick={() => setTab('inventories')}
          >
            Inventarios
          </button>
          <button
            id="about-tab"
            role="tab"
            aria-selected={tab === 'about'}
            aria-controls="about-panel"
            tabIndex={tab === 'about' ? 0 : -1}
            className={tab === 'about' ? 'active' : ''}
            onClick={() => setTab('about')}
          >
            Nosotros
          </button>
          <button
            id="emails-tab"
            role="tab"
            aria-selected={tab === 'emails'}
            aria-controls="emails-panel"
            tabIndex={tab === 'emails' ? 0 : -1}
            className={tab === 'emails' ? 'active' : ''}
            onClick={() => setTab('emails')}
          >
            Correos
          </button>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <section
          id="inventories-panel"
          role="tabpanel"
          aria-labelledby="inventories-tab"
          hidden={tab !== 'inventories'}
        >
          {tab === 'inventories' && <Inventories />}
        </section>
        <section
          id="about-panel"
          role="tabpanel"
          aria-labelledby="about-tab"
          hidden={tab !== 'about'}
        >
          {tab === 'about' && <AboutAdmin />}
        </section>
        <section
          id="emails-panel"
          role="tabpanel"
          aria-labelledby="emails-tab"
          hidden={tab !== 'emails'}
        >
          {tab === 'emails' && <RegistrationEmailsAdmin />}
        </section>
        <section
          id="activities-panel"
          role="tabpanel"
          aria-labelledby="activities-tab"
          hidden={tab !== 'activities'}
        >
          <div className="stats-grid">
            <div>
              <span>
                <FileText /> Actividades
              </span>
              <strong>{data.events.length}</strong>
              <small>Visitas diagnóstico y Manos a la Obra</small>
            </div>
            <div>
              <span>
                <CalendarDays /> Inscripciones abiertas
              </span>
              <strong>
                {data.events.filter((e) => status(e, now) === 'open').length}
              </strong>
              <small>Actividades que reciben inscripciones</small>
            </div>
            <div>
              <span>
                <Users /> Inscripciones recibidas
              </span>
              <strong>
                {data.events.reduce((sum, e) => sum + e.registrationCount, 0)}
              </strong>
              <small>Entre todas las actividades</small>
            </div>
          </div>
          <div className="admin-list-heading">
            <h2>Actividades</h2>
            <label className="search-field">
              <Search size={18} />
              <input
                aria-label="Buscar actividades"
                placeholder="Buscar una actividad…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          </div>
          <div className="admin-event-list">
            {events.length === 0 ? (
              <div className="empty-state">
                <FileText />
                <h3>
                  {search
                    ? 'No encontramos coincidencias.'
                    : 'No hay actividades creadas todavía.'}
                </h3>
                <p>
                  {search
                    ? 'Probá con otro nombre.'
                    : 'Creá una actividad y prepará su formulario de inscripción.'}
                </p>
              </div>
            ) : (
              events.map((event) => (
                <article key={event._id} className="admin-event">
                  <div className="admin-event-icon">
                    <CalendarDays />
                  </div>
                  <div className="admin-event-info">
                    <div className="admin-event-title">
                      <h3>{event.title}</h3>
                      <Status event={event} now={now} />
                    </div>
                    <p>
                      {formatSchedule(event)} <span>·</span>{' '}
                      {event.kind === 'main'
                        ? `Manos a la Obra ${event.date.slice(0, 4)}`
                        : 'Visita diagnóstico'}
                    </p>
                    <small>
                      Cierre: {formatDeadline(event.deadline)} (Argentina){' '}
                      {event.visible
                        ? '· Visible en el sitio'
                        : '· Oculto del sitio'}
                    </small>
                  </div>
                  <button
                    className="registration-count"
                    onClick={() => setView(event)}
                  >
                    <Users size={17} />
                    <strong>{event.registrationCount}</strong>
                    <span>Ver inscripciones</span>
                  </button>
                  <div className="admin-event-actions">
                    <button
                      className="icon-button"
                      aria-label={`Editar ${event.title}`}
                      title="Editar formulario"
                      onClick={() => setEditor(event)}
                    >
                      <Settings2 size={18} />
                    </button>
                    <button
                      className="icon-button"
                      disabled={busy === event._id}
                      title={
                        event.visible
                          ? 'Ocultar formulario'
                          : 'Mostrar formulario'
                      }
                      aria-label={`${event.visible ? 'Ocultar' : 'Mostrar'} ${event.title}`}
                      onClick={() =>
                        void change(event, !event.visible, event.accepting)
                      }
                    >
                      {event.visible ? <Eye size={18} /> : <EyeOff size={18} />}
                    </button>
                    <button
                      className="icon-button"
                      disabled={
                        busy === event._id ||
                        (!event.accepting && event.deadline <= now)
                      }
                      title={
                        event.accepting
                          ? 'Cerrar inscripción'
                          : event.deadline <= now
                            ? 'Editá la fecha de cierre para reabrir'
                            : 'Abrir inscripción'
                      }
                      aria-label={`${event.accepting ? 'Cerrar inscripción' : 'Abrir inscripción'} ${event.title}`}
                      onClick={() =>
                        void change(event, event.visible, !event.accepting)
                      }
                    >
                      {event.accepting ? (
                        <Pause size={18} />
                      ) : (
                        <Play size={18} />
                      )}
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
          <div className="admin-tip">
            <LockKeyhole size={18} />
            <p>
              Las inscripciones se cierran automáticamente al llegar a la fecha
              límite. Ocultar un formulario también impide recibir nuevas
              inscripciones.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
      {editor && (
        <EventEditor
          event={editor === 'new' ? null : editor}
          onClose={() => setEditor(null)}
        />
      )}
      {view && <RegistrationList event={view} onClose={() => setView(null)} />}
    </div>
  );
}
function Login() {
  const data = useData();
  const [recovering, setRecovering] = useState(false);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="login-page">
        {recovering && data.passwordRecovery ? (
          <PasswordRecovery
            actions={data.passwordRecovery}
            initialEmail={email}
            onBack={() => setRecovering(false)}
          />
        ) : (
          <div className="login-card">
            <h1>Ingresar</h1>
            <p>Acceso exclusivo para el Equipo de Inscripciones.</p>
            {data.account && !data.demo && (
              <p className="notice" role="status">
                Ingresaste como participante con {data.account.email}. Esta
                cuenta no tiene acceso a la administración.
              </p>
            )}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setError('');
                const form = new FormData(e.currentTarget);
                try {
                  await data.signIn(
                    String(form.get('email') ?? ''),
                    String(form.get('password') ?? ''),
                  );
                } catch {
                  setError(
                    'No pudimos iniciar sesión. Revisá el email, la contraseña y tu conexión.',
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              {data.demo ? (
                <p className="notice">
                  Esta es una demostración local del panel. No se necesita
                  contraseña y no se accede a datos reales.
                </p>
              ) : (
                <>
                  <label>
                    Correo electrónico
                    <input
                      name="email"
                      type="email"
                      autoComplete="username"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      maxLength={254}
                      required
                    />
                  </label>
                  <label>
                    Contraseña
                    <input
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      required
                    />
                  </label>
                </>
              )}
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <button className="button full-width" disabled={busy}>
                {busy
                  ? 'Ingresando…'
                  : data.demo
                    ? 'Explorar panel de prueba'
                    : 'Ingresar'}
                <ArrowRight size={18} />
              </button>
            </form>
            {data.passwordRecovery && (
              <div className="login-links">
                <button
                  type="button"
                  className="text-link"
                  disabled={busy}
                  onClick={() => {
                    setError('');
                    setRecovering(true);
                  }}
                >
                  ¿Olvidaste tu contraseña?
                </button>
              </div>
            )}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
const inputDate = (time: number) =>
  new Date(time - 3 * 60 * 60 * 1000).toISOString().slice(0, 16);
function EventEditor({
  event,
  onClose,
}: {
  event: Event | null;
  onClose: () => void;
}) {
  const data = useData();
  const [questions, setQuestions] = useState<Question[]>(
    event?.questions ?? [],
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const locked = (event?.registrationCount ?? 0) > 0;
  const updateQuestion = (id: string, update: Partial<Question>) =>
    setQuestions((old) =>
      old.map((q) => (q.id === id ? { ...q, ...update } : q)),
    );
  return (
    <Modal
      title={event ? 'Editar actividad' : 'Nueva actividad'}
      onClose={onClose}
      wide
    >
      <form
        className="editor-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          setError('');
          const form = new FormData(e.currentTarget);
          const value: EventInput = {
            title: String(form.get('title')).trim(),
            description: String(form.get('description')).trim(),
            kind: form.get('kind') as EventInput['kind'],
            date: String(form.get('startAt')).slice(0, 10),
            startAt: Date.parse(String(form.get('startAt')) + ':00-03:00'),
            endAt: Date.parse(String(form.get('endAt')) + ':00-03:00'),
            instructions: String(form.get('instructions')).trim(),
            location: String(form.get('location')).trim(),
            deadline: Date.parse(String(form.get('deadline')) + ':00-03:00'),
            capacity: Number(form.get('capacity')),
            visible: form.get('visible') === 'on',
            accepting: form.get('accepting') === 'on',
            requireApproval: form.get('requireApproval') === 'on',
            questions,
          };
          try {
            await data.saveEvent(value, event?._id);
            onClose();
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <p className="muted">
          Prepará la información de la actividad y elegí qué necesitás
          preguntar.
        </p>
        <h3 className="form-section-title">
          <span>01</span> Datos de la actividad
        </h3>
        <label>
          Nombre de la actividad *
          <input
            name="title"
            required
            maxLength={120}
            defaultValue={event?.title}
            placeholder="Ej. Visita diagnóstico de octubre"
          />
        </label>
        <label>
          Tipo de actividad
          <select name="kind" defaultValue={event?.kind ?? 'monthly'}>
            <option value="monthly">
              Visita diagnóstico - agosto a diciembre
            </option>
            <option value="main">Manos a la Obra · enero</option>
          </select>
        </label>
        {event && event.startAt === undefined && (
          <p className="notice">
            Esta actividad tiene guardada la fecha {formatDate(event.date)}.
            Completá los horarios y las indicaciones para actualizarla.
          </p>
        )}
        <div className="form-row">
          <label>
            Fecha y hora de inicio *
            <input
              type="datetime-local"
              name="startAt"
              required
              defaultValue={
                event?.startAt !== undefined
                  ? inputDate(event.startAt)
                  : undefined
              }
            />
            <small>Hora de Argentina (UTC−3).</small>
          </label>
          <label>
            Fecha y hora de finalización *
            <input
              type="datetime-local"
              name="endAt"
              required
              defaultValue={
                event?.endAt !== undefined ? inputDate(event.endAt) : undefined
              }
            />
            <small>Puede ser otro día, como en el Manos a la Obra.</small>
          </label>
        </div>
        <label>
          Descripción *
          <textarea
            rows={3}
            name="description"
            required
            maxLength={3000}
            defaultValue={event?.description}
            placeholder="Contá qué van a hacer y qué necesita saber quien se suma."
          />
        </label>
        <label>
          Indicaciones para los participantes *
          <textarea
            name="instructions"
            required
            rows={3}
            maxLength={5000}
            defaultValue={event?.instructions}
            placeholder="Qué llevar, cómo llegar y qué necesitan saber antes de participar."
          />
        </label>
        <label>
          Lugar público de encuentro *
          <input
            name="location"
            required
            maxLength={200}
            defaultValue={event?.location}
            placeholder="Dirección o punto de encuentro"
          />
        </label>
        <div className="form-row">
          <label>
            Cierre de inscripciones *
            <input
              type="datetime-local"
              name="deadline"
              required
              defaultValue={event ? inputDate(event.deadline) : undefined}
            />
            <small>Hora de Argentina (UTC−3).</small>
          </label>
          <label>
            Cupo máximo
            <input
              type="number"
              name="capacity"
              min={0}
              max={10000}
              step={1}
              defaultValue={event?.capacity ?? 0}
              required
            />
            <small>0 = sin límite de participantes.</small>
          </label>
        </div>
        <h3 className="form-section-title">
          <span>02</span> El formulario
        </h3>
        <p className="muted small">
          <strong>Ya pedimos la ficha de cada participante.</strong> Quien tiene
          cuenta solo la revisa, así que no hace falta volver a preguntar:
        </p>
        <div className="built-in-fields" aria-label="Datos que ya pedimos">
          {recordFieldLabels.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
        <p className="muted small">
          La participación anterior se pregunta solo a quien no tiene cuenta.
          Agregá abajo lo propio de esta actividad.
        </p>
        {locked && (
          <p className="notice">
            Este formulario ya recibió inscripciones. Las preguntas quedan fijas
            para conservar el significado de las respuestas.
          </p>
        )}
        <fieldset disabled={locked} className="questions-fieldset">
          {questions.map((q, index) => (
            <div className="question-editor" key={q.id}>
              <div className="question-header">
                <strong>Pregunta {index + 1}</strong>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Eliminar pregunta ${index + 1}`}
                  onClick={() =>
                    setQuestions((old) =>
                      old.filter((item) => item.id !== q.id),
                    )
                  }
                >
                  <Trash2 size={16} />
                </button>
              </div>
              <label>
                Pregunta *
                <input
                  required
                  maxLength={200}
                  value={q.label}
                  onChange={(e) =>
                    updateQuestion(q.id, { label: e.target.value })
                  }
                  placeholder="¿Qué te gustaría saber?"
                  aria-describedby={
                    recordFieldIn(q.label) ? `${q.id}-repeated` : undefined
                  }
                />
              </label>
              {recordFieldIn(q.label) && (
                <p className="field-hint" id={`${q.id}-repeated`}>
                  Parece que pregunta {recordFieldIn(q.label)}, que ya está en
                  la ficha. Si es así, podés eliminarla.
                </p>
              )}
              <div className="form-row">
                <label>
                  Tipo de respuesta
                  <select
                    value={q.type}
                    onChange={(e) =>
                      updateQuestion(q.id, {
                        type: e.target.value as Question['type'],
                      })
                    }
                  >
                    <option value="text">Respuesta corta</option>
                    <option value="textarea">Respuesta larga</option>
                    <option value="select">Elegir una opción</option>
                  </select>
                </label>
                <label className="checkbox-label question-required">
                  <input
                    type="checkbox"
                    checked={q.required}
                    onChange={(e) =>
                      updateQuestion(q.id, { required: e.target.checked })
                    }
                  />{' '}
                  Obligatoria
                </label>
              </div>
              {q.type === 'select' && (
                <label>
                  Opciones (una por línea) *
                  <textarea
                    rows={3}
                    required
                    value={q.options.join('\n')}
                    onChange={(e) =>
                      updateQuestion(q.id, {
                        options: e.target.value.split('\n'),
                      })
                    }
                    placeholder={'Primera opción\nSegunda opción'}
                  />
                </label>
              )}
            </div>
          ))}
          <button
            type="button"
            className="button button-outline full-width"
            disabled={questions.length >= 20}
            onClick={() =>
              setQuestions((old) => [
                ...old,
                {
                  id: crypto.randomUUID(),
                  label: '',
                  type: 'text',
                  required: false,
                  options: [],
                },
              ])
            }
          >
            <Plus size={17} />
            Agregar pregunta
          </button>
        </fieldset>
        <h3 className="form-section-title">
          <span>03</span> Publicación
        </h3>
        <label className="setting-row">
          <span>
            <strong>Requerir aprobación manual</strong>
            <small>
              Las nuevas solicitudes reservan cupo y quedan pendientes. Cambiar
              esta opción no modifica las inscripciones recibidas.
            </small>
          </span>
          <input
            type="checkbox"
            name="requireApproval"
            defaultChecked={event?.requireApproval ?? false}
          />
        </label>
        <label className="setting-row">
          <span>
            <strong>Mostrar en el sitio</strong>
            <small>Las personas podrán encontrar esta actividad.</small>
          </span>
          <input
            type="checkbox"
            name="visible"
            defaultChecked={event?.visible ?? false}
          />
        </label>
        <label className="setting-row">
          <span>
            <strong>Recibir inscripciones</strong>
            <small>
              Se cerrarán al llegar a la fecha límite o completar el cupo.
            </small>
          </span>
          <input
            type="checkbox"
            name="accepting"
            defaultChecked={event?.accepting ?? true}
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button
            type="button"
            className="button button-ghost"
            onClick={onClose}
          >
            Cancelar
          </button>
          <button className="button" disabled={busy}>
            {busy
              ? 'Guardando…'
              : event
                ? 'Guardar cambios'
                : 'Crear actividad'}
            <ArrowRight size={17} />
          </button>
        </div>
      </form>
    </Modal>
  );
}
function RegistrationList({
  event,
  onClose,
}: {
  event: Event;
  onClose: () => void;
}) {
  const data = useData();
  const [rows, setRows] = useState<Registration[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<Registration | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [zoneFilter, setZoneFilter] = useState(ALL_ZONES);
  const [grouped, setGrouped] = useState(false);
  const [downloading, setDownloading] = useState(false);
  useEffect(() => {
    let active = true;
    data
      .registrations(event._id)
      .then((result) => {
        if (active) setRows(result);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [event._id]);
  const zones = zoneOptions(rows);
  // A barrio that disappears (e.g. its last person was reassigned) resets.
  const zone = zones.some((z) => z.key === zoneFilter) ? zoneFilter : ALL_ZONES;
  const query = search.trim().toLowerCase();
  const dniQuery = normalizeDni(query);
  const filtered = rows.filter(
    (r) =>
      (`${r.name} ${r.email}`.toLowerCase().includes(query) ||
        (/^\d+$/.test(dniQuery) && !!recordOf(r)?.dni?.includes(dniQuery))) &&
      (statusFilter === 'all' || (r.status ?? 'accepted') === statusFilter) &&
      (zone === ALL_ZONES || zoneKey(r) === zone),
  );
  // Groups follow the barrio filter's order, so the list reads the same way.
  const groups = grouped
    ? zones
        .map((z) => ({
          ...z,
          rows: filtered.filter((r) => zoneKey(r) === z.key),
        }))
        .filter((g) => g.rows.length)
    : [{ key: ALL_ZONES, label: '', rows: filtered }];
  const visible = groups.flatMap((g) => g.rows);
  const filtering =
    !!search.trim() || statusFilter !== 'all' || zone !== ALL_ZONES;
  const download = (list: Registration[], suffix = '') => {
    const lines = [
      [
        'Nombre',
        'Email',
        'Teléfono',
        'DNI',
        'Fecha de nacimiento',
        'Edad el día de la actividad',
        'Fecha de inscripción (UTC)',
        'Consentimiento',
        'Estado',
        'Con cuenta',
        'Otras inscripciones',
        'Restricción alimentaria',
        'Contacto de emergencia',
        'Vínculo',
        'Teléfono de emergencia',
        'Estado académico',
        'Carrera o profesión',
        'Facultad o institución',
        'Cómo conoció el Manos',
        'Participación anterior (informada por la persona)',
        'Barrio',
        ...event.questions.map((q) => q.label),
      ],
      ...list.map((r) => [
        r.name,
        r.email,
        r.phone,
        recordOf(r)?.dni ?? '',
        recordOf(r)?.birthDate
          ? formatDayMonthYear(recordOf(r)!.birthDate!)
          : '',
        String(ageText(r, event)),
        new Date(r._creationTime).toISOString(),
        r.consent ? 'Sí' : 'No',
        registrationStatusLabels[r.status ?? 'accepted'],
        r.userId ? 'Sí' : 'No',
        String(r.otherRegistrations),
        recordOf(r)?.dietaryRestriction ?? '',
        recordOf(r)?.emergencyContact?.name ?? '',
        recordOf(r)?.emergencyContact?.relationship ?? '',
        recordOf(r)?.emergencyContact?.phone ?? '',
        academicStatusText(recordOf(r)),
        recordOf(r)?.career ?? '',
        recordOf(r)?.institution ?? '',
        recordOf(r)?.referralSource ?? '',
        previousParticipationText(r.participant?.previousParticipation),
        zoneText(r),
        ...event.questions.map((q) => r.answers[q.id] ?? ''),
      ]),
    ];
    const blob = new Blob(
      [
        '\uFEFF' +
          lines.map((line) => line.map(csvCell).join(',')).join('\r\n'),
      ],
      { type: 'text/csv;charset=utf-8;' },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `inscripciones-${event.date}${suffix}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const counts = {
    pending: rows.filter((r) => r.status === 'pending').length,
    accepted: rows.filter((r) => (r.status ?? 'accepted') === 'accepted')
      .length,
  };
  const select = (r: Registration) => {
    setDetail(r);
    setConfirmDelete(false);
  };
  // Up/down moves through the visible rows, like a list of messages.
  const moveSelection = (e: KeyboardEvent<HTMLTableElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const buttons = Array.from(
      e.currentTarget.querySelectorAll<HTMLButtonElement>('tbody button'),
    );
    const index = buttons.indexOf(e.target as HTMLButtonElement);
    if (index < 0) return;
    const next = index + (e.key === 'ArrowDown' ? 1 : -1);
    if (next < 0 || next >= buttons.length) return;
    e.preventDefault();
    buttons[next].focus();
    select(visible[next]);
  };
  // On narrow screens the detail stacks under the table, so bring it into view.
  useEffect(() => {
    if (detail && window.matchMedia('(max-width: 1023px)').matches)
      document
        .querySelector('.registrations-detail-pane')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [detail?._id]);
  return (
    <Modal
      title="Inscripciones"
      onClose={onClose}
      className="modal-full registrations-modal"
    >
      <p className="muted registrations-event">
        <strong>{event.title}</strong> · {formatSchedule(event)}
      </p>
      <div className="registrations-toolbar">
        <label className="registrations-filter">
          Estado de inscripción
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">Todas ({rows.length})</option>
            <option value="pending">Pendientes ({counts.pending})</option>
            <option value="accepted">Aceptadas ({counts.accepted})</option>
          </select>
        </label>
        <label className="registrations-filter">
          Barrio
          <select value={zone} onChange={(e) => setZoneFilter(e.target.value)}>
            <option value={ALL_ZONES}>Todos los barrios</option>
            {zones.map((z) => (
              <option key={z.key} value={z.key}>
                {z.label} ({z.count})
              </option>
            ))}
          </select>
        </label>
        <label className="search-field">
          <Search size={18} />
          <input
            aria-label="Buscar participantes"
            placeholder="Buscar nombre, email o DNI…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label className="checkbox-label registrations-group-toggle">
          <input
            type="checkbox"
            checked={grouped}
            onChange={(e) => setGrouped(e.target.checked)}
          />
          Agrupar por barrio
        </label>
        {!loading && !!rows.length && (
          <p className="muted small registrations-count">
            {filtered.length} de {rows.length} inscripciones
          </p>
        )}
        <div className="registrations-export">
          {filtering && (
            <button
              className="button button-outline button-small"
              disabled={loading || !filtered.length}
              title="Exporta solo las inscripciones que coinciden con los filtros, en el orden de la lista."
              onClick={() =>
                download(
                  visible,
                  exportSuffix(zone, zones, statusFilter, !!search.trim()),
                )
              }
            >
              <Download size={16} /> Exportar filtradas ({filtered.length})
            </button>
          )}
          <button
            className="button button-outline button-small"
            disabled={loading || !rows.length}
            onClick={() => download(rows)}
          >
            <Download size={16} />{' '}
            {filtering ? 'Exportar todas' : 'Exportar CSV'}
          </button>
        </div>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status">Cargando inscripciones…</p>
      ) : !rows.length ? (
        <div className="empty-state">
          <Users />
          <h3>Todavía no hay inscripciones.</h3>
          <p>Cuando alguien se sume, vas a encontrar sus datos acá.</p>
        </div>
      ) : (
        <div className={`registrations-layout${detail ? ' has-detail' : ''}`}>
          <div className="registrations-table-pane">
            {filtered.length === 0 ? (
              <p className="empty-state">
                No encontramos inscripciones con esos filtros.
              </p>
            ) : (
              <table className="registrations-table" onKeyDown={moveSelection}>
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Email</th>
                    <th>Teléfono</th>
                    <th>Fecha</th>
                    <th>Estado</th>
                    <th title="Otras inscripciones">Otras</th>
                    <th>Barrio</th>
                    <th>
                      <span className="sr-only">Detalle</span>
                    </th>
                  </tr>
                </thead>
                {groups.map((group) => (
                  <tbody key={group.key}>
                    {grouped && (
                      <tr className="registrations-group">
                        <th colSpan={8} scope="rowgroup">
                          <div>
                            {group.label}{' '}
                            <span>
                              {group.rows.length}{' '}
                              {group.rows.length === 1
                                ? 'inscripción'
                                : 'inscripciones'}
                              {pendingText(group.rows)}
                            </span>
                          </div>
                        </th>
                      </tr>
                    )}
                    {group.rows.map((r) => (
                      <tr
                        key={r._id}
                        className={detail?._id === r._id ? 'selected' : ''}
                        aria-current={detail?._id === r._id || undefined}
                        // The row button keeps keyboard access; the whole row
                        // is a larger target for the mouse.
                        onClick={() => select(r)}
                      >
                        <td className="registration-name">{r.name}</td>
                        <td>{r.email}</td>
                        <td>{r.phone || '—'}</td>
                        <td>
                          {new Date(r._creationTime).toLocaleDateString(
                            'es-AR',
                            {
                              timeZone: 'America/Argentina/Buenos_Aires',
                            },
                          )}
                        </td>
                        <td>
                          <RegistrationStatus registration={r} />
                        </td>
                        <td className="numeric">{r.otherRegistrations}</td>
                        <td className="registration-zone">
                          {r.userId &&
                          r.account?.zone?.status === 'requested' ? (
                            <>
                              {r.account.zone.name}
                              <small> (elegido)</small>
                            </>
                          ) : (
                            zoneText(r)
                          )}
                        </td>
                        <td>
                          <button
                            className="icon-button"
                            aria-label={`Ver respuestas de ${r.name}`}
                          >
                            <ArrowRight size={17} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            )}
          </div>
          <div className="registrations-detail-pane">
            {!detail ? (
              <div className="registrations-detail-empty">
                <Users />
                <p>Elegí una inscripción para ver sus respuestas.</p>
              </div>
            ) : (
              <section
                className="response-detail"
                aria-label={`Inscripción de ${detail.name}`}
              >
                <div className="response-detail-header">
                  <div>
                    <h3>{detail.name}</h3>
                    <RegistrationStatus registration={detail} />
                  </div>
                  <button
                    className="icon-button"
                    aria-label="Cerrar detalle"
                    onClick={() => setDetail(null)}
                  >
                    <X size={17} />
                  </button>
                </div>
                {detail.status === 'pending' && (
                  <div className="response-detail-pending">
                    <p>Esta inscripción espera tu aprobación.</p>
                    <button
                      className="button button-small"
                      disabled={accepting || deleting}
                      onClick={async () => {
                        setAccepting(true);
                        setError('');
                        try {
                          await data.acceptRegistration(detail._id);
                          const updated = {
                            ...detail,
                            status: 'accepted' as const,
                          };
                          setRows((old) =>
                            old.map((r) =>
                              r._id === detail._id ? updated : r,
                            ),
                          );
                          setDetail((current) =>
                            current?._id === updated._id ? updated : current,
                          );
                        } catch (err) {
                          setError(errorMessage(err));
                        } finally {
                          setAccepting(false);
                        }
                      }}
                    >
                      {accepting ? 'Aceptando…' : 'Aceptar inscripción'}
                    </button>
                  </div>
                )}
                <dl className="response-fields">
                  <div className="response-field-wide">
                    <dt>Email</dt>
                    <dd>
                      {detail.email}
                      {detail.account?.accountEmail === detail.email &&
                        (detail.account.emailVerified
                          ? ' · Verificado'
                          : ' · Sin verificar')}
                    </dd>
                  </div>
                  <div>
                    <dt>Teléfono</dt>
                    <dd>{detail.phone || 'No informado'}</dd>
                  </div>
                  <div>
                    <dt>Estado</dt>
                    <dd>
                      {registrationStatusLabels[detail.status ?? 'accepted']}
                    </dd>
                  </div>
                  <div>
                    <dt>Cuenta de participante</dt>
                    <dd>
                      {detail.userId
                        ? 'Se inscribió con su cuenta'
                        : 'Se inscribió sin cuenta'}
                    </dd>
                  </div>
                  {detail.account?.accountEmail &&
                    detail.account.accountEmail !== detail.email && (
                      <div>
                        <dt>Email de la cuenta</dt>
                        <dd>
                          {detail.account.accountEmail} ·{' '}
                          {detail.account.emailVerified
                            ? 'Verificado'
                            : 'Sin verificar'}
                        </dd>
                      </div>
                    )}
                  {recordOf(detail) && (
                    <RecordDetails registration={detail} event={event} />
                  )}
                  {event.questions.map((q) => (
                    <div key={q.id} className="response-field-wide">
                      <dt>{q.label}</dt>
                      <dd>{detail.answers[q.id] || 'Sin respuesta'}</dd>
                    </div>
                  ))}
                </dl>
                {!!detail.attachments?.length && (
                  <div className="attachment-list">
                    <h4>Documentos adjuntos</h4>
                    <ul>
                      {detail.attachments.map((file, index) => (
                        <li key={index}>
                          <button
                            className="button button-outline button-small"
                            disabled={downloading || deleting}
                            onClick={async () => {
                              setDownloading(true);
                              setError('');
                              try {
                                await data.downloadAttachment(detail, index);
                              } catch (error) {
                                setError(errorMessage(error));
                              } finally {
                                setDownloading(false);
                              }
                            }}
                          >
                            <Download size={16} /> Descargar {file.name}
                          </button>
                          <small>{(file.size / 1024).toFixed(0)} KB</small>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <PersonPanel
                  key={detail._id}
                  registration={detail}
                  onZoneAssigned={(zone) => {
                    const update = (r: Registration) =>
                      r._id === detail._id && r.account
                        ? { ...r, account: { ...r.account, zone } }
                        : r;
                    setRows((old) => old.map(update));
                    setDetail((current) => current && update(current));
                  }}
                />
                {data.demo ? (
                  <p className="muted small response-email">
                    La demostración no envía correos.
                  </p>
                ) : (
                  <div className="response-email">
                    <ConfirmationEmail
                      key={detail._id}
                      registrationId={detail._id}
                      pending={detail.status === 'pending'}
                      disabled={deleting}
                    />
                  </div>
                )}
                {confirmDelete ? (
                  <div className="notice">
                    <p>
                      ¿Eliminar esta inscripción, sus respuestas y documentos?
                      Se liberará el lugar y esta acción no se puede deshacer.
                    </p>
                    <div className="delete-actions">
                      <button
                        className="button button-ghost button-small"
                        disabled={deleting || accepting}
                        onClick={() => setConfirmDelete(false)}
                      >
                        Cancelar
                      </button>
                      <button
                        className="button button-danger button-small"
                        disabled={deleting || accepting}
                        onClick={async () => {
                          setDeleting(true);
                          setError('');
                          try {
                            await data.removeRegistration(detail._id);
                            setRows((old) =>
                              old.filter((r) => r._id !== detail._id),
                            );
                            setDetail(null);
                            setConfirmDelete(false);
                          } catch (err) {
                            setError(errorMessage(err));
                          } finally {
                            setDeleting(false);
                          }
                        }}
                      >
                        {deleting ? 'Eliminando…' : 'Eliminar definitivamente'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    className="button button-ghost button-small delete-link"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 size={15} />
                    Eliminar inscripción
                  </button>
                )}
              </section>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
function RegistrationStatus({ registration }: { registration: Registration }) {
  const value = registration.status ?? 'accepted';
  return (
    <span className={`status status-registration-${value}`}>
      {registrationStatusLabels[value]}
    </span>
  );
}
type ZoneSummary = NonNullable<AccountSummary['zone']>;
const ALL_ZONES = 'all';
const NO_ACCOUNT = 'no-account';
const UNASSIGNED = 'unassigned';
// A chosen barrio and a confirmed one belong to the same group; the row
// still tells them apart.
const zoneKey = (r: Registration) =>
  !r.userId
    ? NO_ACCOUNT
    : r.account?.zone
      ? `zone:${r.account.zone.name}`
      : UNASSIGNED;
type ZoneOption = { key: string; label: string; count: number };
// Barrios present in this list, alphabetically, then the ones without barrio.
function zoneOptions(rows: Registration[]): ZoneOption[] {
  const counts = new Map<string, number>();
  for (const r of rows)
    counts.set(zoneKey(r), (counts.get(zoneKey(r)) ?? 0) + 1);
  const named = [...counts.keys()]
    .filter((key) => key.startsWith('zone:'))
    .sort((a, b) => a.localeCompare(b, 'es'))
    .map((key) => ({ key, label: key.slice(5), count: counts.get(key)! }));
  const rest = [
    { key: UNASSIGNED, label: 'Sin asignar' },
    { key: NO_ACCOUNT, label: 'Sin cuenta' },
  ]
    .filter((z) => counts.has(z.key))
    .map((z) => ({ ...z, count: counts.get(z.key)! }));
  return [...named, ...rest];
}
const pendingText = (rows: Registration[]) => {
  const pending = rows.filter((r) => r.status === 'pending').length;
  return pending
    ? ` · ${pending} ${pending === 1 ? 'pendiente' : 'pendientes'}`
    : '';
};
const slug = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
// Names the file after the filters, e.g. inscripciones-2027-01-10-barrio-norte-pendientes.csv.
function exportSuffix(
  zone: string,
  zones: ZoneOption[],
  status: string,
  searching: boolean,
) {
  const parts = [
    zones.find((z) => z.key === zone && zone !== ALL_ZONES)?.label,
    status === 'pending'
      ? 'pendientes'
      : status === 'accepted'
        ? 'aceptadas'
        : undefined,
    searching ? 'filtradas' : undefined,
  ].filter((part): part is string => !!part);
  return '-' + parts.map(slug).join('-');
}
const zoneText = (r: Registration) =>
  !r.userId
    ? 'Sin cuenta'
    : r.account?.zone
      ? r.account.zone.name +
        (r.account.zone.status === 'requested' ? ' (elegido)' : '')
      : 'Sin asignar';
// Helps the team see who already took part, e.g. before the January activity.
function PersonPanel({
  registration,
  onZoneAssigned,
}: {
  registration: Registration;
  onZoneAssigned: (zone: ZoneSummary) => void;
}) {
  const data = useData();
  const [info, setInfo] = useState<PersonInfo | null | undefined>(undefined);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    data
      .person(registration._id)
      .then((result) => {
        if (active) setInfo(result);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [registration._id, version]);
  const entries = info?.inscriptions;
  return (
    <>
      {info?.zone && registration.userId && (
        <ZoneAssigner
          overview={info.zone}
          userId={registration.userId}
          onAssigned={(zone) => {
            setVersion((v) => v + 1);
            onZoneAssigned(zone);
          }}
        />
      )}
      <div className="person-history">
        <h4>Otras inscripciones</h4>
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : entries === undefined ? (
          <p className="muted small" role="status">
            Cargando historial…
          </p>
        ) : entries.length === 0 ? (
          <p className="muted small">No tiene otras inscripciones.</p>
        ) : (
          <>
            <ul>
              {entries.map((entry) => (
                <li key={entry._id}>
                  <strong>{entry.event.title}</strong>
                  <span>{formatSchedule(entry.event)}</span>
                  <small>
                    {matchLabels[entry.match]} ·{' '}
                    {registrationStatusLabels[entry.status]}
                  </small>
                </li>
              ))}
            </ul>
            <p className="muted small">
              Los emails y los DNI no se verifican: esas coincidencias son
              orientativas.
            </p>
          </>
        )}
      </div>
    </>
  );
}
// Confirms a choice, assigns a barrio, or moves the person from this
// activity's edition on. The future split panel will reuse the same action.
function ZoneAssigner({
  overview,
  userId,
  onAssigned,
}: {
  overview: ZoneOverview;
  userId: string;
  onAssigned: (zone: ZoneSummary) => void;
}) {
  const data = useData();
  const { edition, cycle, zones, placement, history } = overview;
  const [selected, setSelected] = useState(placement?.zoneId ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const chosen = zones.find((z) => z._id === selected);
  const confirming =
    placement?.status === 'requested' && placement.zoneId === selected;
  return (
    <div className="zone-admin">
      <h4>Barrio · edición {edition}</h4>
      {!cycle || !zones.length ? (
        <p className="muted small">
          No hay barrios cargados para la edición {edition}.
        </p>
      ) : (
        <>
          <p>
            {!placement ? (
              'Sin barrio: no eligió uno.'
            ) : placement.status === 'requested' ? (
              <>
                Eligió <strong>{placement.zoneName}</strong>. Pendiente de
                confirmación.
              </>
            ) : (
              <>
                <strong>{placement.zoneName}</strong> · confirmado
                {placement.fromEdition < edition &&
                  ` desde ${placement.fromEdition}`}
                .
              </>
            )}
          </p>
          <div className="zone-assign">
            <label>
              Barrio desde esta edición
              <select
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
              >
                <option value="" disabled>
                  Elegí un barrio
                </option>
                {zones.map((z) => (
                  <option key={z._id} value={z._id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="button button-small"
              disabled={
                busy ||
                !chosen ||
                (placement?.status === 'confirmed' &&
                  placement.zoneId === selected)
              }
              onClick={async () => {
                if (!chosen) return;
                setBusy(true);
                setError('');
                try {
                  await data.assignZone({
                    userId,
                    zoneId: chosen._id,
                    edition,
                  });
                  onAssigned({ name: chosen.name, status: 'confirmed' });
                } catch (err) {
                  setError(errorMessage(err));
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy
                ? 'Guardando…'
                : confirming
                  ? 'Confirmar barrio'
                  : 'Asignar barrio'}
            </button>
          </div>
          <p className="muted small">
            Ciclo {cycle.label}. Las ediciones anteriores conservan su barrio.
          </p>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {history.length > 0 && (
        <>
          <h5>Barrios por edición</h5>
          <ul>
            {history.map((h) => (
              <li key={`${h.source}-${h.edition}`}>
                <strong>{h.edition}</strong> · {h.zone ?? 'Sin barrio'}
                {h.source === 'declared'
                  ? ' (informado por la persona)'
                  : h.status === 'requested'
                    ? ' (elegido, sin confirmar)'
                    : ''}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

// The record copied into the inscription or, for older inscriptions made with
// an account, the one the account has now.
const recordOf = (r: Registration) => r.participant ?? r.account ?? undefined;
const academicStatusText = (record?: { academicStatus?: AcademicStatus }) =>
  record?.academicStatus ? academicStatusLabels[record.academicStatus] : '';
const ageText = (r: Registration, event: Event) => {
  const birthDate = recordOf(r)?.birthDate;
  return (birthDate && ageOn(birthDate, event.date)) ?? '';
};
const matchLabels = {
  account: 'Misma cuenta',
  dni: 'Mismo DNI',
  email: 'Mismo email',
};

function RecordDetails({
  registration,
  event,
}: {
  registration: Registration;
  event: Event;
}) {
  const record = recordOf(registration)!;
  const contact = record.emergencyContact;
  const age = ageText(registration, event);
  const previous = registration.participant?.previousParticipation;
  return (
    <>
      {!registration.participant && (
        <>
          <dt>Ficha</dt>
          <dd>
            Inscripción anterior a la ficha: se muestran los datos actuales de
            su cuenta.
          </dd>
        </>
      )}
      <dt>DNI</dt>
      <dd>{record.dni || 'No informado'}</dd>
      <dt>Fecha de nacimiento</dt>
      <dd>
        {record.birthDate
          ? `${formatDayMonthYear(record.birthDate)}${age === '' ? '' : ` · ${age} años el día de la actividad`}`
          : 'No informada'}
      </dd>
      <dt>Contacto de emergencia</dt>
      <dd>
        {contact
          ? `${contact.name} (${contact.relationship}) · ${contact.phone}`
          : 'No informado'}
      </dd>
      <dt>Restricción alimentaria</dt>
      <dd>{record.dietaryRestriction || 'Sin restricciones'}</dd>
      <dt>Estudios y trabajo</dt>
      <dd>
        {[record.career, academicStatusText(record), record.institution]
          .filter(Boolean)
          .join(' · ') || 'No informado'}
      </dd>
      <dt>Cómo conoció el Manos</dt>
      <dd>{record.referralSource || 'No informado'}</dd>
      {previous !== undefined && (
        <>
          <dt>Participación anterior</dt>
          <dd>
            {previousParticipationText(previous)} (informada por la persona)
          </dd>
        </>
      )}
    </>
  );
}
