import type { ParticipantSnapshot } from '../src/domain';

// A complete participant record, required by every new inscription.
export const participant: ParticipantSnapshot = {
  dni: '30123456',
  birthDate: '2002-07-06',
  emergencyContact: {
    name: 'Silvina Pérez',
    relationship: 'Madre',
    phone: '341 555-0000',
  },
  previousParticipation: 'none',
};
