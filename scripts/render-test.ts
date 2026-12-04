import path from 'node:path';
import { renderCredit } from '../src/lib/render';

// Render de verificación: Fade On (1 s) + zoom hasta 1.06 al final del crédito.
// Genera 4, 5 y 8 segundos para comprobar que el zoom respeta cada duración.
const cases = [
  { duration: 4, file: 'maria-fernanda-4s.mov' },
  { duration: 5, file: 'maria-fernanda-5s.mov' },
  { duration: 8, file: 'maria-fernanda-8s.mov' },
];

for (const item of cases) {
  const output = path.resolve(process.cwd(), 'output/_fadeon-test', item.file);
  const probe = await renderCredit({
    inputProps: {
      template: 'xv-rose-gold',
      name: 'MARÍA FERNANDA',
      relationship: 'SUS PADRES',
      duration: item.duration,
    },
    outputLocation: output,
  });
  console.log(JSON.stringify({ output, probe }, null, 2));
}
