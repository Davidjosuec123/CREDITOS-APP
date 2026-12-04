export type FuncionCanonica =
  | 'corona'
  | 'regalo sorpresa'
  | 'anillos'
  | 'arras'
  | 'biblia'
  | 'velas'
  | 'cojín'
  | 'lazo'
  | 'ramo'
  | 'brindis'
  | 'pastel'
  | 'recuerdos'
  | 'velación'
  | 'esclava'
  | 'aretes'
  | 'cadena'
  | 'juguete'
  | 'tocado'
  | 'rosario'
  | 'misa'
  | 'rosa'
  | 'vestido'
  | 'camara';

export const FUNCIONES_CANANICAS: Record<string, FuncionCanonica> = {
  // Multi-palabra primero (para que gane el más específico)
  'regalo sorpresa': 'regalo sorpresa',
  'regalos sorpresa': 'regalo sorpresa',
  'ramo y tocado': 'ramo',
  'biblia y rosario': 'biblia',
  'último juguete': 'juguete',
  'ultimo juguete': 'juguete',
  'misa de acción de gracias': 'misa',
  'misa de accion de gracias': 'misa',
  // Singulares/plurales y typos
  corona: 'corona',
  coronas: 'corona',
  anillo: 'anillos',
  anillos: 'anillos',
  arras: 'arras',
  bibli: 'biblia',
  biblia: 'biblia',
  rosario: 'rosario',
  velas: 'velas',
  vela: 'velas',
  cojín: 'cojín',
  cojin: 'cojín',
  cojines: 'cojín',
  lazo: 'lazo',
  lazos: 'lazo',
  ramo: 'ramo',
  ramos: 'ramo',
  tocado: 'tocado',
  tocados: 'tocado',
  brindis: 'brindis',
  brindys: 'brindis',
  pastel: 'pastel',
  recuerdos: 'recuerdos',
  velación: 'velación',
  velacion: 'velación',
  esclava: 'esclava',
  esclavas: 'esclava',
  aretes: 'aretes',
  arete: 'aretes',
  cadena: 'cadena',
  cadenas: 'cadena',
  juguete: 'juguete',
  juguetes: 'juguete',
  misa: 'misa',
  rosa: 'rosa',
  rosas: 'rosa',
  vestido: 'vestido',
  vestidos: 'vestido',
  camara: 'camara',
  cámara: 'camara',
  camaras: 'camara',
  cámaras: 'camara',
};
