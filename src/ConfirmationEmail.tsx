import { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { api } from '../convex/_generated/api';
import type { Id } from '../convex/_generated/dataModel';
import { errorMessage } from './ui';

const labels = {
  pending: 'Pendiente de envío',
  waiting: 'En cola de envío',
  queued: 'En cola de envío',
  sent: 'Enviado al proveedor',
  delivered: 'Entregado',
  delivery_delayed: 'Entrega demorada; el proveedor sigue intentando',
  bounced: 'Rebotado',
  failed: 'No se pudo enviar',
  cancelled: 'Cancelado',
  unknown: 'Estado de entrega no disponible',
};

const titles = {
  received: 'Aviso de inscripción recibida',
  confirmation: 'Correo de inscripción aceptada',
  legacy: 'Correo de inscripción',
};

type Delivery = NonNullable<
  FunctionReturnType<typeof api.emails.status>
>[number];

export function ConfirmationEmail({
  registrationId,
  pending,
  disabled,
}: {
  registrationId: string;
  pending: boolean;
  disabled: boolean;
}) {
  const emails = useQuery(api.emails.status, {
    registrationId: registrationId as Id<'registrations'>,
  });
  if (emails === undefined || !emails.length)
    return (
      <div className="notice">
        <h4>Correo de inscripción</h4>
        <p role="status">
          {emails === undefined
            ? 'Consultando el envío…'
            : 'Esta inscripción es anterior al envío de correos.'}
        </p>
      </div>
    );
  const accepted = emails.some((email) => email.kind === 'confirmation');
  return (
    <>
      {emails.map((email) => (
        <EmailDelivery key={email.id} email={email} disabled={disabled} />
      ))}
      {pending && !accepted && (
        <p className="muted small">
          El correo con los datos del formulario se envía al aceptar la
          inscripción.
        </p>
      )}
    </>
  );
}

function EmailDelivery({
  email,
  disabled,
}: {
  email: Delivery;
  disabled: boolean;
}) {
  const retry = useMutation(api.emails.retry);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');
  return (
    <div className="notice">
      <h4>{titles[email.kind ?? 'legacy']}</h4>
      <p role="status">{labels[email.state]}</p>
      {email.complained && <p>El destinatario marcó el correo como spam.</p>}
      {email.error && <p className="small">{email.error}</p>}
      {email.state === 'failed' && !email.canRetry && (
        <p className="small">
          El resultado del envío requiere revisión en el proveedor antes de
          intentar otro envío.
        </p>
      )}
      {!!email.attempts && (
        <p className="muted small">Intentos de envío: {email.attempts}</p>
      )}
      {email.canRetry && (
        <button
          className="button button-outline button-small"
          disabled={disabled || retrying}
          onClick={async () => {
            setRetrying(true);
            setError('');
            try {
              await retry({ id: email.id });
            } catch (error) {
              setError(errorMessage(error));
            } finally {
              setRetrying(false);
            }
          }}
        >
          {retrying ? 'Reintentando…' : 'Reintentar correo'}
        </button>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
