export type AboutSection = { title: string; body: string };
export type AboutContent = {
  title: string;
  lead: string;
  sections: AboutSection[];
  donationsIntro: string;
  donationsHow: string;
};
export type DonorKind = 'person' | 'organization';
export type DonorInput = {
  name: string;
  kind: DonorKind;
  years: number[];
  note?: string;
  url?: string;
};
export type Donor = DonorInput & { _id: string };

export const MAX_ABOUT_SECTIONS = 12;
export const MAX_DONOR_NAMES = 200;
export const MIN_DONOR_YEAR = 1950;
export const MAX_DONOR_YEAR = 2100;
export const donorKindLabels: Record<DonorKind, string> = {
  organization: 'Empresa u organización',
  person: 'Persona',
};

// Adapted from the previous site. See docs/archivo-morosario.md for sources.
export const defaultAbout: AboutContent = {
  title: 'Universitarios que ponen manos a la obra junto a los vecinos',
  lead: 'Somos un proyecto solidario sin fines de lucro de la Pastoral Universitaria de Rosario. Estudiantes y jóvenes profesionales ponemos lo que aprendemos al servicio de los barrios y trabajamos con los vecinos en proyectos que preparamos juntos.',
  sections: [
    {
      title: 'Qué hacemos',
      body: 'Una vez al mes, de agosto a diciembre, hacemos visitas diagnósticas. Recorremos cada barrio, conversamos con los vecinos, conocemos a los demás voluntarios y preparamos los proyectos a partir de las necesidades que encontramos. A fines de enero, durante cinco días, llevamos adelante lo que planificamos junto con la comunidad.\n\nSegún el barrio y lo que cada voluntario pueda aportar, hacemos talleres, construcciones, reparaciones, juegos, charlas, asesoramiento o entregas de materiales. Los proyectos reúnen saberes de arquitectura, ingeniería, salud, educación, diseño, economía y derecho, entre otras áreas.',
    },
    {
      title: 'Nuestra historia',
      body: 'Manos a la Obra nació en 2006 en la Pastoral Universitaria de Mendoza. En 2009, Juan y Santiago, dos jóvenes de la Pastoral Universitaria de Rosario, viajaron a Mendoza para conocer el proyecto y pensar cómo llevarlo a Rosario. El equipo preparó la primera edición durante 2010 y la realizó a fines de enero de 2011 en La Ribera, Villa Gobernador Gálvez.\n\nDesde entonces, cientos de estudiantes y jóvenes pasaron por el proyecto. En 2018 hubo 300 inscriptos entre dos barrios y al año siguiente se abrieron cuatro zonas nuevas. El trabajo en esas zonas se extendió hasta 2022 por la pandemia.',
    },
    {
      title: 'Barrios donde trabajamos',
      body: '2011–2013 · La Ribera, Villa Gobernador Gálvez\n2013–2015 · Carmen del Sauce\n2014–2016 · 9 de Julio, Villa Constitución\n2016–2018 · La Costa, Fighiera\n2017–2018 · Unión, Villa Constitución\n2019–2022 · Camino Muerto y Espinillo, Granadero Baigorria. Batallán, Capitán Bermúdez. Granaderos, Fray Luis Beltrán.\n2023–2025 · San José, La Usina y 2 de Abril, Cañada de Gómez\nDesde la edición 2026 · Tablada, Tío Rolo y Triángulo, Rosario',
    },
    {
      title: 'Cómo nos organizamos',
      body: 'Acompañamos a los barrios durante varios años para sostener el vínculo con los vecinos. Cada voluntario acompaña al mismo barrio durante ese ciclo. Dos personas coordinan cada zona y llevan los objetivos del proyecto al trabajo de todos los días con los vecinos y voluntarios.\n\nLa coordinación general acompaña a todos los barrios y áreas desde la preparación hasta la edición de enero. Los asesores orientan al equipo y lo vinculan con la Pastoral Universitaria. Buscamos poner los conocimientos de los estudiantes al servicio de la comunidad y abrir espacios de convivencia y diálogo entre la fe y la cultura.',
    },
    {
      title: 'Áreas del equipo',
      body: 'Difusión y Comunicación da a conocer el proyecto y comparte sus actividades. Infraestructura organiza el alojamiento de los voluntarios durante la edición de enero.\n\nInscripciones organiza la participación en las visitas y en el Manos a la Obra, con referentes por zona y apoyo para quienes vienen de otras diócesis. Formación y Espiritualidad prepara actividades de formación, reflexión y oración.\n\nRecursos busca fondos, alimentos, transporte y materiales. También administra los aportes y mantiene el vínculo con las empresas e instituciones que colaboran.',
    },
    {
      title: 'Equipo de la edición 2027',
      body: 'Asesores · Pbro. Pablo Fernando Lasarte y Leandro Cuevas\nCoordinación general · Mariana Munne y Alejo Petersen\nTablada · Sofía Munne y Nicolás Gamboa\nTío Rolo · Angela Spadaro y Matías Simon\nTriángulo · Katia Bohme y Juan Petersen\n\nDifusión · Rocío Begalli y Lucía Fagiani Sebben\nInfraestructura · Carola Castro\nInscripciones · Franco Di Vito\nFormación y Espiritualidad · Thomas García y Hermana Margarita\nRecursos · Pilar Balante',
    },
    {
      title: 'Cómo sumarte',
      body: 'Podés participar si estás en el último año de la secundaria o ya la terminaste y tenés hasta 30 años. Hay lugar para todas las carreras. Si superás esa edad y querés colaborar, escribinos por Instagram en https://www.instagram.com/manosrosario/.\n\nEncontrá las próximas visitas y las inscripciones en el inicio de esta plataforma. Podés anotarte sin crear una cuenta.',
    },
    {
      title: 'Pastoral Universitaria de Rosario',
      body: 'La Pastoral Universitaria de Rosario (PUR) dirige el Manos a la Obra en la ciudad. Reúne a estudiantes, docentes, investigadores y personal de instituciones terciarias y universitarias, públicas y privadas, de la Arquidiócesis de Rosario. Su lema es «Navegar con Cristo mar adentro». Busca vivir el Evangelio en la educación superior y formar una comunidad de profesionales al servicio de la Iglesia y de los demás.\n\nSu sede es la Iglesia San Pantaleón, en Córdoba 3169, Rosario.',
    },
    {
      title: 'Manos a la Obra en Argentina',
      body: 'Además de Rosario y Mendoza, el proyecto se desarrolló en La Plata, la Ciudad de Buenos Aires, Córdoba, Río Cuarto y Paraná. La Secretaría Nacional de Manos a la Obra reúne a los proyectos del país. Podés encontrarla en https://www.instagram.com/mo.argentina/.',
    },
    {
      title: 'Premios y reconocimientos',
      body: 'En agosto de 2017 ganamos el concurso de fotografía Luz del Mundo de Aleteia. El premio se usó para comprar insumos para el proyecto.\n\nEn abril de 2018, después de que el equipo le escribiera al Vaticano, llegó una carta del papa Francisco dirigida al padre Pablo Fernando Lasarte. Video del equipo: https://www.youtube.com/watch?v=ajEtIqIkVoQ.\n\nEn 2023 ganamos el primer Premio Solidarity de la Fundación Chiara Luce Badano. El apoyo económico permitió comprar insumos y hacer mejoras. El video sobre el proyecto y el uso de la donación se presentó el 29 de octubre de 2023 en Sassello, Italia: https://www.youtube.com/watch?v=ZCEkk7aM5Nw.',
    },
  ],
  donationsIntro:
    'Las personas, empresas e instituciones que colaboran con Manos a la Obra hacen posible los proyectos de salud, educación e infraestructura. Sus aportes ayudan a cubrir materiales y gastos de logística. Gracias por sostener el trabajo en los barrios.',
  donationsHow:
    'Para colaborar con materiales, herramientas o un aporte económico, escribile al Equipo de Recursos a recursos@morosario.com.ar.',
};

const limited = (value: string, max: number, message: string) => {
  const text = value.trim();
  if (text.length > max) throw new Error(message);
  return text;
};
const required = (value: string, max: number, message: string) => {
  const text = limited(value, max, message);
  if (!text) throw new Error(message);
  return text;
};

// Shared by the server and the development demo.
export function prepareAbout(input: AboutContent): AboutContent {
  if (input.sections.length > MAX_ABOUT_SECTIONS)
    throw new Error(`La página admite hasta ${MAX_ABOUT_SECTIONS} secciones.`);
  return {
    title: required(
      input.title,
      120,
      'Escribí un título de hasta 120 caracteres.',
    ),
    lead: limited(
      input.lead,
      600,
      'La presentación no puede superar los 600 caracteres.',
    ),
    sections: input.sections.map((section) => ({
      title: required(
        section.title,
        120,
        'Cada sección necesita un título de hasta 120 caracteres.',
      ),
      body: required(
        section.body,
        4000,
        'Cada sección necesita un texto de hasta 4000 caracteres.',
      ),
    })),
    donationsIntro: limited(
      input.donationsIntro,
      1500,
      'El texto de donaciones no puede superar los 1500 caracteres.',
    ),
    donationsHow: limited(
      input.donationsHow,
      1500,
      'El texto de «Cómo donar» no puede superar los 1500 caracteres.',
    ),
  };
}

const validYear = (year: number) =>
  Number.isInteger(year) && year >= MIN_DONOR_YEAR && year <= MAX_DONOR_YEAR;
const yearError = `Usá años entre ${MIN_DONOR_YEAR} y ${MAX_DONOR_YEAR}.`;

export function prepareDonor(input: DonorInput): DonorInput {
  if (input.kind !== 'person' && input.kind !== 'organization')
    throw new Error('Elegí si es una persona o una empresa u organización.');
  const years = [...new Set(input.years)].sort((a, b) => b - a);
  if (years.length < 1) throw new Error('Marcá al menos un año de donación.');
  if (!years.every(validYear)) throw new Error(yearError);
  const note = limited(
    input.note ?? '',
    200,
    'El detalle no puede superar los 200 caracteres.',
  );
  const url = (input.url ?? '').trim();
  if (url) {
    let parsed: URL | null = null;
    try {
      parsed = new URL(url);
    } catch {
      /* Reported below. */
    }
    if (
      !parsed ||
      !['http:', 'https:'].includes(parsed.protocol) ||
      url.length > 300
    )
      throw new Error(
        'El sitio web debe ser una dirección completa, como https://ejemplo.com.',
      );
  }
  return {
    name: required(
      input.name,
      120,
      'Escribí un nombre de hasta 120 caracteres.',
    ),
    kind: input.kind,
    years,
    ...(note ? { note } : {}),
    ...(url ? { url } : {}),
  };
}

const donorKey = (donor: { name: string; kind: DonorKind }) =>
  `${donor.kind}:${donor.name.trim().replace(/\s+/g, ' ').toLowerCase()}`;

// Plans a batch of names for one year: people already on the list only gain
// the year, so pasting last year's list again never duplicates anyone.
export function planDonorBatch(
  existing: Donor[],
  input: { names: string[]; kind: DonorKind; year: number },
) {
  if (!validYear(input.year)) throw new Error(yearError);
  const names = [
    ...new Map(
      input.names
        .map((name) => name.trim().replace(/\s+/g, ' '))
        .filter(Boolean)
        .map((name) => [donorKey({ name, kind: input.kind }), name]),
    ).values(),
  ];
  if (names.length < 1) throw new Error('Escribí al menos un nombre.');
  if (names.length > MAX_DONOR_NAMES)
    throw new Error(`Agregá hasta ${MAX_DONOR_NAMES} nombres por vez.`);
  const byKey = new Map(existing.map((donor) => [donorKey(donor), donor]));
  const inserts: DonorInput[] = [];
  const updates: { _id: string; years: number[] }[] = [];
  let unchanged = 0;
  for (const name of names) {
    const found = byKey.get(donorKey({ name, kind: input.kind }));
    if (!found)
      inserts.push(
        prepareDonor({ name, kind: input.kind, years: [input.year] }),
      );
    else if (found.years.includes(input.year)) unchanged++;
    else
      updates.push({
        _id: found._id,
        years: [...found.years, input.year].sort((a, b) => b - a),
      });
  }
  return { inserts, updates, unchanged };
}
export type DonorBatchResult = {
  added: number;
  updated: number;
  unchanged: number;
};
export function donorBatchMessage(result: DonorBatchResult) {
  const count = (n: number, one: string, many: string) =>
    `${n} ${n === 1 ? one : many}`;
  return [
    result.added && `Agregamos ${count(result.added, 'donante', 'donantes')}.`,
    result.updated &&
      `Sumamos el año a ${count(result.updated, 'donante que ya estaba', 'donantes que ya estaban')} en la lista.`,
    result.unchanged &&
      `${count(result.unchanged, 'nombre ya figuraba', 'nombres ya figuraban')} en ese año.`,
  ]
    .filter(Boolean)
    .join(' ');
}

const byName = (a: Donor, b: Donor) => a.name.localeCompare(b.name, 'es');
// Newest year first; a donor appears under every year they gave.
export function donorsByYear(donors: Donor[]) {
  const years = [...new Set(donors.flatMap((donor) => donor.years))].sort(
    (a, b) => b - a,
  );
  return years.map((year) => {
    const group = donors.filter((donor) => donor.years.includes(year));
    return {
      year,
      organizations: group
        .filter((donor) => donor.kind === 'organization')
        .sort(byName),
      people: group.filter((donor) => donor.kind === 'person').sort(byName),
    };
  });
}
