import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { renderCredit } from '../src/lib/render';

// Verificación visual del Auto-Fit: renderiza créditos reales, extrae fotogramas
// del MOV y comprueba que el texto quede en una sola línea dentro del área segura.
const WIDTH = 1920;
const SAFE_WIDTH = WIDTH * 0.9;
const CENTER_X = WIDTH / 2;

const OUT = process.env.AUTOFIT_OUT ?? path.join(os.tmpdir(), 'credits-autofit');
const DURATION = 5;

const CASES = [
  { id: 'A', name: 'Juan Pérez' },
  { id: 'B', name: 'Patricia y Alejandro Orozco' },
  { id: 'C', name: 'Patricia y Alejandro Orozco, Carlos Pineda, Lucía y Kevin' },
  {
    id: 'D',
    name:
      'Patricia y Alejandro Orozco, Carlos Pineda, Lucía y Kevin, Ana María Rodríguez, ' +
      'Pedro Gómez, Elena Torres, Juan Pérez, María López, José Martínez, Sofía Ramírez, ' +
      'Diego Herrera, Valentina Cruz',
  },
];

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

function extraerFrame(mov: string, seconds: number, png: string): void {
  execFileSync(
    'ffmpeg',
    ['-y', '-v', 'error', '-ss', String(seconds), '-i', mov, '-frames:v', '1', '-pix_fmt', 'rgba', png],
    { stdio: 'ignore' },
  );
}

function leerAlfa(png: string): { data: Buffer; width: number; height: number } {
  const info = JSON.parse(
    execFileSync('ffprobe', [
      '-v', 'error', '-select_streams', 'v:0',
      '-show_entries', 'stream=width,height', '-of', 'json', png,
    ]).toString(),
  );
  const width = Number(info.streams[0].width);
  const height = Number(info.streams[0].height);
  const data = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', png, '-vf', 'alphaextract', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'],
    { maxBuffer: width * height * 4 },
  );
  return { data, width, height };
}

function cajaAlfa(data: Buffer, width: number, height: number, threshold: number): Box | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (data[row + x] > threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

interface FrameAnalysis {
  seconds: number;
  box: Box | null;
  aspect: number;
  centerX: number;
}

function analizarFrame(mov: string, seconds: number, threshold: number, png: string): FrameAnalysis {
  extraerFrame(mov, seconds, png);
  const { data, width, height } = leerAlfa(png);
  const box = cajaAlfa(data, width, height, threshold);
  return {
    seconds,
    box,
    aspect: box ? box.width / box.height : 0,
    centerX: box ? box.x + box.width / 2 : 0,
  };
}

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main(): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  const report: unknown[] = [];
  const boxes = new Map<string, FrameAnalysis>();

  for (const testCase of CASES) {
    const mov = path.join(OUT, `${testCase.id}.mov`);
    const probe = await renderCredit({
      inputProps: {
        template: 'xv-rose-gold',
        name: testCase.name,
        relationship: 'SUS PADRES',
        duration: DURATION,
      },
      outputLocation: mov,
    });

    const frames = {
      inicio: analizarFrame(mov, 0.2, 1, path.join(OUT, `${testCase.id}-inicio.png`)),
      finFade: analizarFrame(mov, 1.1, 8, path.join(OUT, `${testCase.id}-fin-fade.png`)),
      mitadZoom: analizarFrame(mov, DURATION / 2, 8, path.join(OUT, `${testCase.id}-mitad.png`)),
      ultimo: analizarFrame(mov, DURATION - 0.05, 8, path.join(OUT, `${testCase.id}-ultimo.png`)),
    };

    const todos = Object.entries(frames);
    for (const [nombre, frame] of todos) {
      boxes.set(`${testCase.id}/${nombre}`, frame);
      assert(frame.box !== null, `${testCase.id}/${nombre}: no se detectó texto`);
      assert(
        frame.box!.width <= SAFE_WIDTH + 20,
        `${testCase.id}/${nombre}: ancho ${frame.box!.width}px supera el área segura (${SAFE_WIDTH}px)`,
      );
      assert(
        Math.abs(frame.centerX - CENTER_X) <= 3,
        `${testCase.id}/${nombre}: centro ${frame.centerX}px ≠ ${CENTER_X}px`,
      );
    }

    const referencia = frames.finFade;
    for (const nombre of ['mitadZoom', 'ultimo'] as const) {
      const frame = frames[nombre];
      const ratio = frame.aspect / referencia.aspect;
      assert(
        ratio > 0.9 && ratio < 1.1,
        `${testCase.id}/${nombre}: cambió el número de líneas (aspecto ×${ratio.toFixed(2)})`,
      );
    }

    const alturaFinal = frames.ultimo.box!.height / referencia.box!.height;
    assert(
      alturaFinal > 1 && alturaFinal < 1.1,
      `${testCase.id}: la altura no corresponde solo al zoom (×${alturaFinal.toFixed(3)})`,
    );

    report.push({
      id: testCase.id,
      name: testCase.name,
      probe: { codec: probe.codec_name, pix_fmt: probe.pix_fmt, width: probe.width, height: probe.height },
      frames: Object.fromEntries(
        todos.map(([nombre, frame]) => [
          nombre,
          {
            seconds: frame.seconds,
            width: frame.box!.width,
            height: frame.box!.height,
            centerX: Number(frame.centerX.toFixed(1)),
            aspect: Number(frame.aspect.toFixed(2)),
          },
        ]),
      ),
      alturaFinal: Number(alturaFinal.toFixed(3)),
    });
  }

  // Paridad vista previa vs MOV: renderStill usa el mismo componente y bundle
  // que el Player; se compara contra el fotograma equivalente del MOV.
  const previewCase = CASES.find((item) => item.id === 'C')!;
  const inputProps = {
    template: 'xv-rose-gold' as const,
    name: previewCase.name,
    relationship: 'SUS PADRES',
    duration: DURATION,
  };
  const bundled = await bundle({ entryPoint: path.resolve(process.cwd(), 'src/index.tsx') });
  const serveUrl = typeof bundled === 'string' ? bundled : bundled.serveUrl;
  const composition = await selectComposition({ serveUrl, id: 'Credit', inputProps });
  const stillPath = path.join(OUT, 'C-preview.png');
  await renderStill({
    composition,
    serveUrl,
    output: stillPath,
    frame: 33,
    inputProps,
    imageFormat: 'png',
  });

  const still = leerAlfa(stillPath);
  const stillBox = cajaAlfa(still.data, still.width, still.height, 8);
  const movBox = boxes.get('C/finFade')!.box!;
  assert(stillBox !== null, 'preview: no se detectó texto');
  assert(
    Math.abs(stillBox.width - movBox.width) <= 2,
    `preview: ancho ${stillBox.width}px ≠ MOV ${movBox.width}px`,
  );
  assert(
    Math.abs(stillBox.height - movBox.height) <= 2,
    `preview: alto ${stillBox.height}px ≠ MOV ${movBox.height}px`,
  );
  const stillCenter = stillBox.x + stillBox.width / 2;
  const movCenter = movBox.x + movBox.width / 2;
  assert(
    Math.abs(stillCenter - movCenter) <= 1,
    `preview: centro ${stillCenter}px ≠ MOV ${movCenter}px`,
  );

  const psnr = spawnSync(
    'ffmpeg',
    [
      '-v', 'info', '-i', stillPath, '-i', path.join(OUT, 'C-fin-fade.png'),
      '-lavfi', '[0:v]alphaextract[a];[1:v]alphaextract[b];[a][b]psnr',
      '-f', 'null', '-',
    ],
    { encoding: 'utf8' },
  );
  const psnrText = `${psnr.stdout}${psnr.stderr}`;
  const psnrMatch = psnrText.match(/average:([0-9.]+|inf)/);
  assert(psnrMatch !== null, 'no se pudo calcular el PSNR de la vista previa');

  console.log(JSON.stringify({ safeWidth: SAFE_WIDTH, report }, null, 2));
  console.log(
    JSON.stringify(
      {
        paridadPreviewMov: {
          caso: previewCase.id,
          frame: 33,
          anchoPreview: stillBox.width,
          anchoMov: movBox.width,
          altoPreview: stillBox.height,
          altoMov: movBox.height,
          psnrAlfa: psnrMatch![1],
        },
      },
      null,
      2,
    ),
  );
}

await main();
