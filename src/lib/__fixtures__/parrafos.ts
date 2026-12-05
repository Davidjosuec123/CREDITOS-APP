export type Fixture = {
  id: string;
  paragraph: string;
  eventType: 'xv' | 'wedding';
  expectedCredits: Array<{
    name: string;
    relationship: string;
    role?: string;
    hasSurname?: boolean;
    duration?: number;
  }>;
  expectedWarnings?: string[];
  expectedUnparsed?: string[];
  notes?: string;
};

export const FIXTURES: Fixture[] = [
  {
    id: 'padres-y-abuelos',
    paragraph: 'Padres: María García, José López. Abuelos: Juan Pérez, Ana Gómez.',
    eventType: 'xv',
    expectedCredits: [
      { name: 'María García', relationship: 'Padres', hasSurname: true },
      { name: 'José López', relationship: 'Padres', hasSurname: true },
      { name: 'Juan Pérez', relationship: 'Abuelos', hasSurname: true },
      { name: 'Ana Gómez', relationship: 'Abuelos', hasSurname: true },
    ],
    notes: 'Padres y abuelos siempre van uno por video.',
  },
  {
    id: 'chambelanes-solo-nombres',
    paragraph: 'Chambelanes: Juan, Pedro, Carlos, Luis, Ana.',
    eventType: 'xv',
    expectedCredits: [
      { name: 'Juan, Pedro, Carlos, Luis, Ana', relationship: 'Chambelanes', hasSurname: false },
    ],
    notes: 'Solo nombres sin apellido → todos juntos separados por coma.',
  },
  {
    id: 'corte-honor-5-apellido',
    paragraph: 'Corte de honor: Juan García, María López, Carlos Ruiz, Ana Torres, Pedro Mendoza.',
    eventType: 'xv',
    expectedCredits: [
      { name: 'Juan García, María López', relationship: 'Corte de Honor', hasSurname: true },
      { name: 'Carlos Ruiz, Ana Torres, Pedro Mendoza', relationship: 'Corte de Honor', hasSurname: true },
    ],
    notes: '5 nombres con apellido → 2 videos (2+3).',
  },
  {
    id: 'corte-honor-8-apellido',
    paragraph: 'Corte de honor: Juan García, María López, Carlos Ruiz, Ana Torres, Pedro Mendoza, Lucía Ramírez, Diego Herrera, Elena Vargas.',
    eventType: 'xv',
    expectedCredits: [
      { name: 'Juan García, María López', relationship: 'Corte de Honor', hasSurname: true },
      { name: 'Carlos Ruiz, Ana Torres, Pedro Mendoza', relationship: 'Corte de Honor', hasSurname: true },
      { name: 'Lucía Ramírez, Diego Herrera, Elena Vargas', relationship: 'Corte de Honor', hasSurname: true },
    ],
    notes: '8 nombres con apellido → 3 videos (2+3+3).',
  },
  {
    id: 'corte-honor-9-apellido',
    paragraph: 'Corte de honor: Juan García, María López, Carlos Ruiz, Ana Torres, Pedro Mendoza, Lucía Ramírez, Diego Herrera, Elena Vargas, Sofía Muñoz.',
    eventType: 'xv',
    expectedCredits: [
      { name: 'Juan García, María López, Carlos Ruiz', relationship: 'Corte de Honor', hasSurname: true },
      { name: 'Ana Torres, Pedro Mendoza, Lucía Ramírez', relationship: 'Corte de Honor', hasSurname: true },
      { name: 'Diego Herrera, Elena Vargas, Sofía Muñoz', relationship: 'Corte de Honor', hasSurname: true },
    ],
    notes: '9 nombres con apellido → 3 videos (3+3+3).',
  },
  {
    id: 'padrinos-con-funcion',
    paragraph: 'Padrinos de corona: Carlos Ruiz, Elena Torres. Madrina de anillos: María González.',
    eventType: 'wedding',
    expectedCredits: [
      { name: 'Carlos Ruiz', relationship: 'Padrino de Corona', role: 'corona', hasSurname: true },
      { name: 'Elena Torres', relationship: 'Madrina de Corona', role: 'corona', hasSurname: true },
      { name: 'María González', relationship: 'Madrina de Anillos', role: 'anillos', hasSurname: true },
    ],
    notes: 'Padrinos con función → video individual cada uno; título Padrino/Madrina según género; role conserva la función.',
  },
  {
    id: 'padrino-biblia',
    paragraph: 'Padrino de biblia: Juan Pérez.',
    eventType: 'wedding',
    expectedCredits: [
      { name: 'Juan Pérez', relationship: 'Padrino de Biblia', role: 'biblia', hasSurname: true },
    ],
    notes: 'Padrino con función específica.',
  },
  {
    id: 'mixto-desordenado',
    paragraph: 'Padres: Ana López, Roberto Silva. Chambelanes: Juan, Pedro. Padrinos de arras: Carlos Díaz, María Ruiz, Elena Gómez, Pedro Fernández, Lucía Martínez. Abuelos: Juan Pérez.',
    eventType: 'xv',
    expectedCredits: [
      { name: 'Ana López', relationship: 'Padres', hasSurname: true },
      { name: 'Roberto Silva', relationship: 'Padres', hasSurname: true },
      { name: 'Juan, Pedro', relationship: 'Chambelanes', hasSurname: false },
      { name: 'Carlos Díaz', relationship: 'Padrino de Arras', role: 'arras', hasSurname: true },
      { name: 'María Ruiz', relationship: 'Madrina de Arras', role: 'arras', hasSurname: true },
      { name: 'Elena Gómez', relationship: 'Madrina de Arras', role: 'arras', hasSurname: true },
      { name: 'Pedro Fernández', relationship: 'Padrino de Arras', role: 'arras', hasSurname: true },
      { name: 'Lucía Martínez', relationship: 'Madrina de Arras', role: 'arras', hasSurname: true },
      { name: 'Juan Pérez', relationship: 'Abuelos', hasSurname: true },
    ],
    notes: 'Párrafo mixto con múltiples categorías; función específica → una persona por crédito.',
  },
  {
    id: 'formato-real-david-xv',
    paragraph: [
      'Nombre de padres: Jessica y Guillermo Barcenas',
      '',
      'Nombre de Quinceañera: Karla Elizabeth Barcenas',
      '',
      'Nombre de padrinos de honor: Jessica y Gerardo Barcenas',
      '',
      'Nombres de padrinos: Mayra y Salvador Boyzo',
      'Jorge Curiel',
      'Adriana y Geovanni',
      'Bertha y Hector Curiel',
      'Lupita y Hipolito Llamas',
      'Daniela y Miguel Aguilar',
      '',
      'Nombre de Damas y Chambelanes:',
      'Aracely & Mauricio',
      'Alexa & Edwin',
      'Lindsey & Jowell',
      'Jasmin & Kennedy',
      'Haeley & Andrei',
      'Jiyai & Ricardo',
      '',
      'Chambelan de Honor:',
      'Nathaniel',
    ].join('\n'),
    eventType: 'xv',
    expectedCredits: [
      { name: 'Jessica y Guillermo Barcenas', relationship: 'Padres', hasSurname: true },
      { name: 'Karla Elizabeth Barcenas', relationship: 'Quinceañera', hasSurname: true },
      { name: 'Jessica y Gerardo Barcenas', relationship: 'Padrinos de Honor', hasSurname: true },
      {
        name: 'Mayra y Salvador Boyzo, Jorge Curiel, Adriana y Geovanni',
        relationship: 'Padrinos',
        hasSurname: true,
      },
      {
        name: 'Bertha y Hector Curiel, Lupita y Hipolito Llamas, Daniela y Miguel Aguilar',
        relationship: 'Padrinos',
        hasSurname: true,
      },
      {
        name: 'Aracely & Mauricio, Alexa & Edwin, Lindsey & Jowell',
        relationship: 'Damas y Chambelanes',
        hasSurname: false,
      },
      {
        name: 'Jasmin & Kennedy, Haeley & Andrei, Jiyai & Ricardo',
        relationship: 'Damas y Chambelanes',
        hasSurname: false,
      },
      { name: 'Nathaniel', relationship: 'Chambelán de Honor', hasSurname: false },
    ],
    notes: 'Formato real de David: prefijos "Nombre de", saltos de línea, "&" como pareja, categorías mixtas.',
  },
];
