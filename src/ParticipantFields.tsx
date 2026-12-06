import { useState } from 'react';
import {
  academicStatusLabels,
  formatDayMonthYear,
  maskDayMonthYear,
  parseDayMonthYear,
  referralOptions,
  type AcademicStatus,
  type ParticipantDetails,
  type PreviousParticipation,
} from './domain';
import { cycleLabel, FIRST_EDITION, type HistoricalZoneCycle } from './zones';
import historicalCycles from './historicalZoneCycles.json';

const relationships = [
  'Madre',
  'Padre',
  'Hermana',
  'Hermano',
  'Pareja',
  'Amiga',
  'Amigo',
  'Tutor o tutora',
];
const OTHER = '__other__';
const optional = <span className="optional">(opcional)</span>;

// The participant record ("ficha"). In the account every field is optional;
// an inscription requires the identity and emergency contact.
export function ParticipantFields({
  initial,
  required,
}: {
  initial?: Partial<ParticipantDetails>;
  required: boolean;
}) {
  const contact = initial?.emergencyContact;
  const mark = required ? ' *' : '';
  const knownReferral =
    !initial?.referralSource ||
    referralOptions.includes(initial.referralSource);
  const [referral, setReferral] = useState(
    knownReferral ? (initial?.referralSource ?? '') : OTHER,
  );
  return (
    <>
      <fieldset className="form-group">
        <legend>Identidad</legend>
        <div className="form-row">
          <label>
            DNI{mark}
            <input
              name="dni"
              inputMode="numeric"
              autoComplete="off"
              required={required}
              pattern="[0-9.\s\-]{7,11}"
              maxLength={11}
              defaultValue={initial?.dni}
              placeholder="Sin puntos"
            />
          </label>
          <label>
            Fecha de nacimiento{mark}
            <input
              name="birthDate"
              inputMode="numeric"
              autoComplete="bday"
              required={required}
              pattern="\d{1,2}/\d{1,2}/\d{4}"
              title="Día, mes y año: dd/mm/aaaa"
              maxLength={10}
              placeholder="dd/mm/aaaa"
              defaultValue={
                initial?.birthDate && formatDayMonthYear(initial.birthDate)
              }
              onInput={(e) => {
                const input = e.currentTarget;
                // Only typing forward adds slashes; deleting stays free.
                if (
                  (e.nativeEvent as InputEvent).inputType?.startsWith('delete')
                )
                  return;
                input.value = maskDayMonthYear(input.value);
              }}
            />
          </label>
        </div>
      </fieldset>
      <fieldset className="form-group">
        <legend>
          Contacto de emergencia{mark} {!required && optional}
        </legend>
        <p className="muted small">
          El equipo lo usa solo ante una emergencia durante las actividades.
          Avisale que lo anotaste.
        </p>
        <label>
          Nombre del contacto
          <input
            name="emergencyName"
            autoComplete="off"
            required={required}
            minLength={2}
            maxLength={120}
            defaultValue={contact?.name}
          />
        </label>
        <div className="form-row">
          <label>
            Vínculo
            <input
              name="emergencyRelationship"
              list="relationships"
              autoComplete="off"
              required={required}
              maxLength={60}
              defaultValue={contact?.relationship}
              placeholder="Ej. madre, hermano, pareja"
            />
          </label>
          <label>
            Teléfono del contacto
            <input
              name="emergencyPhone"
              type="tel"
              autoComplete="off"
              required={required}
              maxLength={40}
              defaultValue={contact?.phone}
            />
          </label>
        </div>
        <datalist id="relationships">
          {relationships.map((r) => (
            <option key={r} value={r} />
          ))}
        </datalist>
      </fieldset>
      <fieldset className="form-group">
        <legend>Alimentación</legend>
        <label>
          Restricción alimentaria {optional}
          <input
            name="dietaryRestriction"
            maxLength={200}
            defaultValue={initial?.dietaryRestriction}
            placeholder="Ej. celiaquía, vegetariana. Vacío si no tenés."
          />
        </label>
      </fieldset>
      <fieldset className="form-group">
        <legend>Estudios y trabajo</legend>
        <label>
          Estado académico {optional}
          <select
            name="academicStatus"
            defaultValue={initial?.academicStatus ?? ''}
          >
            <option value="">Sin indicar</option>
            {Object.entries(academicStatusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div className="form-row">
          <label>
            Carrera o profesión {optional}
            <input
              name="career"
              maxLength={120}
              defaultValue={initial?.career}
              placeholder="Ej. Arquitectura"
            />
          </label>
          <label>
            Facultad o institución {optional}
            <input
              name="institution"
              maxLength={120}
              defaultValue={initial?.institution}
              placeholder="Ej. FAPyD, UNR"
            />
          </label>
        </div>
      </fieldset>
      <fieldset className="form-group">
        <legend>Sobre el Manos</legend>
        <label>
          ¿Cómo conociste el Manos? {optional}
          <select
            name="referralChoice"
            value={referral}
            onChange={(e) => setReferral(e.target.value)}
          >
            <option value="">Sin indicar</option>
            {referralOptions.map((option) => (
              <option key={option}>{option}</option>
            ))}
            <option value={OTHER}>Otro</option>
          </select>
        </label>
        {referral === OTHER && (
          <label>
            Contanos cómo
            <input
              name="referralOther"
              required
              maxLength={120}
              defaultValue={knownReferral ? '' : initial?.referralSource}
            />
          </label>
        )}
      </fieldset>
    </>
  );
}

export function readParticipantFields(form: FormData): ParticipantDetails {
  const text = (name: string) => String(form.get(name) ?? '');
  const referral = text('referralChoice');
  return {
    dni: text('dni'),
    birthDate: parseDayMonthYear(text('birthDate')),
    emergencyContact: {
      name: text('emergencyName'),
      relationship: text('emergencyRelationship'),
      phone: text('emergencyPhone'),
    },
    dietaryRestriction: text('dietaryRestriction'),
    academicStatus: (text('academicStatus') || undefined) as
      AcademicStatus | undefined,
    career: text('career'),
    institution: text('institution'),
    referralSource: referral === OTHER ? text('referralOther') : referral,
  };
}

// For people without an account, whose history the platform does not know.
export function PreviousParticipationFields({ edition }: { edition: number }) {
  const [participated, setParticipated] = useState('');
  const [selectedEdition, setSelectedEdition] = useState(edition - 1);
  const [zone, setZone] = useState('');
  const years = Array.from(
    { length: edition - FIRST_EDITION },
    (_, i) => edition - 1 - i,
  );
  const cycles = (historicalCycles as HistoricalZoneCycle[]).filter(
    (cycle) =>
      cycle.startYear <= selectedEdition && selectedEdition <= cycle.endYear,
  );
  const manualZone = !cycles.length || zone === OTHER;
  return (
    <fieldset className="form-group">
      <legend>Participación anterior</legend>
      <label>
        ¿Participaste en un Manos a la Obra anterior? *
        <select
          name="participated"
          required
          value={participated}
          onChange={(e) => setParticipated(e.target.value)}
        >
          <option value="" disabled>
            Elegí una opción
          </option>
          <option value="no">No, sería mi primera vez</option>
          <option value="yes">Sí</option>
        </select>
      </label>
      {participated === 'yes' && (
        <div className="form-row">
          <label>
            Última edición
            <select
              name="previousEdition"
              required
              value={selectedEdition}
              onChange={(e) => {
                setSelectedEdition(Number(e.target.value));
                setZone('');
              }}
            >
              {years.map((year) => (
                <option key={year}>{year}</option>
              ))}
            </select>
          </label>
          {cycles.length > 0 && (
            <label>
              Barrio
              <select
                name="previousKnownZone"
                required
                value={zone}
                onChange={(e) => setZone(e.target.value)}
              >
                <option value="" disabled>
                  Elegí un barrio
                </option>
                {cycles.map((cycle) => (
                  <optgroup key={cycleLabel(cycle)} label={cycleLabel(cycle)}>
                    {cycle.zones.map((name) => (
                      <option key={name}>{name}</option>
                    ))}
                  </optgroup>
                ))}
                <option value={OTHER}>Otro barrio</option>
              </select>
            </label>
          )}
          {manualZone && (
            <label>
              {cycles.length ? 'Nombre del barrio' : 'Barrio'}
              <input name="previousZone" required maxLength={120} />
            </label>
          )}
        </div>
      )}
    </fieldset>
  );
}

export function readPreviousParticipation(
  form: FormData,
): PreviousParticipation | undefined {
  const participated = form.get('participated');
  if (participated === 'no') return 'none';
  if (participated !== 'yes') return undefined;
  const known = String(form.get('previousKnownZone') ?? '');
  return {
    edition: Number(form.get('previousEdition')),
    zone:
      known && known !== OTHER ? known : String(form.get('previousZone') ?? ''),
  };
}
