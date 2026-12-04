import path from 'node:path';
import { renderCredit } from '../src/lib/render';

const output = path.resolve(process.cwd(), 'output/_fadeon-test/maria-fernanda.mov');
const outputLocation = await renderCredit({
  inputProps: {
    template: 'xv-rose-gold',
    name: 'MARÍA FERNANDA',
    relationship: 'SUS PADRES',
    duration: 5,
  },
  outputLocation: output,
});
console.log(JSON.stringify({ output, probe: outputLocation }, null, 2));
