import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { useData } from './data';
import {
  normalizeEmail,
  validateEmail,
  type VerificationResult,
} from './domain';
import { errorMessage } from './ui';

// Sends another link and reports where it went, or why it could not.
function useResend() {
  const data = useData();
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [error, setError] = useState('');
  const resend = async () => {
    if (busy || !data.emailVerification) return;
    setBusy(true);
    setError('');
    setSentTo('');
    try {
      setSentTo(await data.emailVerification.resend());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const feedback = (
    <>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="saved-note" role="status">
        {sentTo && (
          <>
            <Check size={16} /> Te enviamos un nuevo enlace a {sentTo}. Revisá
            también el correo no deseado.
          </>
        )}
      </p>
    </>
  );
  return { busy, resend, feedback };
}

// Follows the login address in the account heading once it is verified.
export function VerifiedMark() {
  const data = useData();
  if (!data.emailVerification || !data.account?.emailVerified) return null;
  return (
    <span className="verified-mark">
      <Check size={15} strokeWidth={2.5} aria-hidden="true" />
      verificado
    </span>
  );
}

// Under the account heading, while the login address is unverified.
export function EmailStatus() {
  const data = useData();
  const account = data.account!;
  const { busy, resend, feedback } = useResend();
  if (!data.emailVerification || account.emailVerified === undefined)
    return null;
  // A verified address is marked inline next to it (see VerifiedMark).
  if (account.emailVerified) return null;
  return (
    <div className="notice email-status">
      <p>
        <strong>Todavía no verificaste tu email.</strong> Te enviamos un enlace
        a {account.accountEmail} para confirmar que es tuyo. Podés seguir usando
        tu cuenta mientras tanto.
      </p>
      <button
        type="button"
        className="button button-outline button-small"
        disabled={busy}
        onClick={() => void resend()}
      >
        {busy ? 'Enviando…' : 'Reenviar el correo de verificación'}
      </button>
      {feedback}
    </div>
  );
}

// In «Mis datos»: the login address and how to change it.
export function AccountEmailPanel() {
  const data = useData();
  const account = data.account!;
  const actions = data.emailVerification;
  const { busy: resending, resend, feedback } = useResend();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  if (!actions) return null;
  const pending = account.pendingEmail;
  return (
    <section className="panel" aria-labelledby="account-email-heading">
      <h2 id="account-email-heading">Email de la cuenta</h2>
      <p className="profile-help">
        Ingresás con <strong>{account.accountEmail}</strong>
        {account.emailVerified ? ' (verificado)' : ' (sin verificar)'}. Es
        distinto del email de contacto de las inscripciones.
      </p>
      {pending ? (
        <div className="notice">
          <p>
            Te enviamos un enlace a <strong>{pending}</strong>. Abrilo para
            confirmar el cambio; hasta entonces seguís ingresando con{' '}
            {account.accountEmail}.
          </p>
          <div className="zone-actions">
            <button
              type="button"
              className="button button-outline button-small"
              disabled={resending || busy}
              onClick={() => void resend()}
            >
              {resending ? 'Enviando…' : 'Reenviar el enlace'}
            </button>
            <button
              type="button"
              className="button button-ghost button-small"
              disabled={resending || busy}
              onClick={async () => {
                setBusy(true);
                setError('');
                try {
                  await actions.cancelChange();
                } catch (err) {
                  setError(errorMessage(err));
                } finally {
                  setBusy(false);
                }
              }}
            >
              Cancelar el cambio
            </button>
          </div>
          {feedback}
        </div>
      ) : (
        <details
          className="add-past-edition"
          open={open}
          onToggle={(e) => setOpen(e.currentTarget.open)}
        >
          <summary>Cambiar el email de la cuenta</summary>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              const form = e.currentTarget;
              const values = new FormData(form);
              const email = normalizeEmail(
                String(values.get('newEmail') ?? ''),
              );
              setBusy(true);
              setError('');
              try {
                validateEmail(email);
                await actions.requestChange(
                  email,
                  String(values.get('currentPassword') ?? ''),
                );
                form.reset();
                setOpen(false);
              } catch (err) {
                setError(errorMessage(err));
              } finally {
                setBusy(false);
              }
            }}
          >
            <p className="muted small">
              Te vamos a enviar un enlace a la nueva dirección. El cambio se
              aplica cuando lo abras.
            </p>
            <div className="form-row">
              <label>
                Nuevo email
                <input
                  name="newEmail"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                />
              </label>
              <label>
                Contraseña actual
                <input
                  name="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                  maxLength={128}
                />
              </label>
            </div>
            <button
              className="button button-outline button-small"
              disabled={busy}
            >
              {busy ? 'Enviando…' : 'Enviar enlace de confirmación'}
            </button>
          </form>
        </details>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

type PageState =
  VerificationResult | { status: 'checking' | 'missing' | 'failed' };

// Opened from the email link. It works with or without a session.
export function VerifyEmailPage() {
  const data = useData();
  // Read once, then drop the token from the address bar and history.
  const [token] = useState(
    () => new URLSearchParams(window.location.search).get('token') ?? '',
  );
  const [state, setState] = useState<PageState>(
    token ? { status: 'checking' } : { status: 'missing' },
  );
  const started = useRef(false);
  const { busy, resend, feedback } = useResend();
  const actions = data.emailVerification;
  const check = async () => {
    if (!actions || !token) return;
    setState({ status: 'checking' });
    try {
      setState(await actions.confirm(token));
    } catch {
      setState({ status: 'failed' });
    }
  };
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (token) window.history.replaceState(null, '', '/account/verify');
    // The token is single-use: confirm it once per page load.
    void check();
  }, []);

  const account = data.account;
  const canResend =
    !!account && (!account.emailVerified || !!account.pendingEmail);
  const signedIn = !!account;
  let heading: string;
  let body: string;
  if (!actions) {
    heading = 'Verificación no disponible';
    body = 'La demostración no envía correos ni verifica direcciones.';
  } else if (state.status === 'checking') {
    return (
      <main className="login-page">
        <div className="login-card" role="status">
          Verificando tu email…
        </div>
      </main>
    );
  } else if (state.status === 'verified') {
    heading = state.change
      ? 'Cambiamos el email de tu cuenta'
      : 'Email verificado';
    body = state.change
      ? `Desde ahora ingresás con ${state.email}.`
      : `Confirmamos que ${state.email} es tu dirección.`;
  } else if (state.status === 'expired') {
    heading = 'El enlace venció';
    body =
      'Los enlaces de verificación vencen a las 24 horas. Pedí un nuevo correo para continuar.';
  } else if (state.status === 'taken') {
    heading = 'Ese email ya está en uso';
    body =
      'Otra cuenta empezó a usar esa dirección. Tu cuenta sigue con su email anterior.';
  } else if (state.status === 'failed') {
    heading = 'No pudimos verificar el enlace';
    body = 'Revisá tu conexión e intentá de nuevo.';
  } else {
    heading = 'El enlace no es válido';
    body =
      state.status === 'missing'
        ? 'Abrí el enlace completo que te enviamos por correo.'
        : 'Puede que ya lo hayas usado o que hayas pedido otro correo después. Usá el enlace del correo más reciente.';
  }
  const problem =
    !!actions &&
    (state.status === 'invalid' ||
      state.status === 'expired' ||
      state.status === 'missing');
  return (
    <main className="login-page">
      <div className="login-card">
        <h1>{heading}</h1>
        <p>{body}</p>
        {problem &&
          !data.loading &&
          (canResend ? (
            <>
              <button
                type="button"
                className="button full-width"
                disabled={busy}
                onClick={() => void resend()}
              >
                {busy ? 'Enviando…' : 'Enviar un nuevo correo'}
              </button>
              {feedback}
            </>
          ) : signedIn ? (
            <p className="notice">Tu email ya está verificado.</p>
          ) : (
            <p>
              Ingresá a tu cuenta para pedir un nuevo correo de verificación.
            </p>
          ))}
        {state.status === 'failed' && actions && (
          <button
            type="button"
            className="button full-width"
            onClick={() => void check()}
          >
            Intentar de nuevo
          </button>
        )}
        <div className="login-links">
          <a className="text-link" href="/account">
            {signedIn ? 'Ir a mi cuenta' : 'Ingresar a mi cuenta'}{' '}
            <ArrowRight size={14} aria-hidden="true" />
          </a>
        </div>
      </div>
    </main>
  );
}
