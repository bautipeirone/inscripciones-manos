import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { PasswordRecoveryActions } from './data';
import { normalizeEmail, validateEmail, validatePassword } from './domain';
import { errorMessage } from './ui';

type Step = 'request' | 'code' | 'sent';

export function PasswordRecovery({
  actions,
  initialEmail,
  onBack,
  onRecovered,
}: {
  actions: PasswordRecoveryActions;
  initialEmail: string;
  onBack: () => void;
  onRecovered?: () => void;
}) {
  const [step, setStep] = useState<Step>('request');
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const enterCode = step !== 'request';

  useEffect(() => {
    heading.current?.focus();
  }, [step]);

  function goTo(next: Step) {
    setError('');
    setStep(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    const form = new FormData(event.currentTarget);
    const address = normalizeEmail(email);
    setBusy(true);
    try {
      validateEmail(address);
      if (enterCode) {
        const password = String(form.get('newPassword') ?? '');
        validatePassword(password);
        if (password !== form.get('confirmPassword'))
          throw new Error('Las contraseñas no coinciden.');
        await actions.confirm(
          address,
          String(form.get('code') ?? ''),
          password,
        );
        onRecovered?.();
      } else {
        await actions.request(address);
        setEmail(address);
        goTo('sent');
      }
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-card">
      <h1 ref={heading} tabIndex={-1}>
        {enterCode ? 'Elegí una nueva contraseña' : 'Recuperá tu contraseña'}
      </h1>
      {step === 'sent' ? (
        <p className="notice" role="status">
          Si hay una cuenta con ese email, vas a recibir un código de 8 dígitos.
          Revisá también el correo no deseado.
        </p>
      ) : (
        <p>
          {enterCode
            ? 'Ingresá el código que recibiste por correo.'
            : 'Ingresá el email que usás para iniciar sesión.'}
        </p>
      )}
      <form key={step} onSubmit={submit}>
        <label>
          Email de la cuenta
          <input
            name="email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            maxLength={254}
            required
          />
        </label>
        {enterCode && (
          <>
            <label>
              Código de recuperación
              <input
                name="code"
                type="text"
                autoComplete="one-time-code"
                inputMode="numeric"
                pattern="[0-9]{8}"
                maxLength={8}
                required
              />
              <small>Ingresá los 8 dígitos del correo.</small>
            </label>
            <label>
              Nueva contraseña
              <input
                name="newPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
              />
              <small>Entre 8 y 128 caracteres.</small>
            </label>
            <label>
              Repetí la nueva contraseña
              <input
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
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
          {enterCode
            ? busy
              ? 'Guardando…'
              : 'Cambiar contraseña'
            : busy
              ? 'Solicitando…'
              : 'Solicitar código'}
        </button>
      </form>
      <div className="login-links">
        <button
          type="button"
          className="text-link"
          disabled={busy}
          onClick={() => goTo(enterCode ? 'request' : 'code')}
        >
          {enterCode ? 'Pedir otro código' : 'Ya tengo un código'}
        </button>
        <button
          type="button"
          className="text-link"
          disabled={busy}
          onClick={onBack}
        >
          Volver a ingresar
        </button>
      </div>
    </div>
  );
}
