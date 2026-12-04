import { bundle } from '@remotion/bundler';
import { selectComposition, renderMedia } from '@remotion/renderer';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

import type { CreditCompositionProps } from '../index';

const exec = promisify(execFile);

export interface ProbeResult {
  codec_name: string;
  pix_fmt: string;
  width: number;
  height: number;
  avg_frame_rate: string;
  duration: string;
}

export interface RenderOptions {
  inputProps: CreditCompositionProps;
  outputLocation: string;
}

const ENTRY_POINT = path.resolve(process.cwd(), 'src/index.tsx');
const COMPOSITION_ID = 'Credit';

let serveUrlCache: string | null = null;

async function getServeUrl(): Promise<string> {
  if (serveUrlCache) return serveUrlCache;
  const bundled = await bundle({
    entryPoint: ENTRY_POINT,
    ...(process.env.REMOTION_BROWSER ? { browserExecutable: process.env.REMOTION_BROWSER } : {}),
  });
  const serveUrl = typeof bundled === 'string' ? bundled : (bundled as { serveUrl: string }).serveUrl;
  serveUrlCache = serveUrl;
  return serveUrl;
}

export async function renderCredit({ inputProps, outputLocation }: RenderOptions): Promise<ProbeResult> {
  const serveUrl = await getServeUrl();

  const composition = await selectComposition({
    serveUrl,
    id: COMPOSITION_ID,
    inputProps: inputProps as unknown as Record<string, unknown>,
  });

  const durationSeconds = Math.max(0.1, inputProps.duration);
  const tempOutput = `${outputLocation}.part.mov`;

  fs.mkdirSync(path.dirname(outputLocation), { recursive: true });

  await renderMedia({
    composition,
    serveUrl,
    outputLocation: tempOutput,
    inputProps: inputProps as unknown as Record<string, unknown>,
    codec: 'prores',
    proResProfile: '4444',
    pixelFormat: 'yuva444p10le',
    imageFormat: 'png',
    logLevel: 'info',
  });

  // Trim to the exact requested duration (composition renders a fixed max length;
  // content beyond the credit duration is transparent). Stream copy preserves
  // the ProRes 4444 alpha channel without re-encoding.
  await exec(
    'ffmpeg',
    ['-y', '-i', tempOutput, '-c', 'copy', '-t', String(durationSeconds), outputLocation],
  );

  try {
    fs.unlinkSync(tempOutput);
  } catch {
    // ignore
  }

  return probe(outputLocation);
}

export async function probe(filePath: string): Promise<ProbeResult> {
  const { stdout } = await exec('ffprobe', [
    '-v', 'error',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=codec_name,pix_fmt,width,height,avg_frame_rate',
    '-show_entries', 'format=duration',
    '-of', 'json',
    filePath,
  ]);
  const data = JSON.parse(stdout);
  const stream = data.streams?.[0] ?? {};
  const format = data.format ?? {};
  return {
    codec_name: stream.codec_name ?? '',
    pix_fmt: stream.pix_fmt ?? '',
    width: Number(stream.width ?? 0),
    height: Number(stream.height ?? 0),
    avg_frame_rate: stream.avg_frame_rate ?? '',
    duration: format.duration ?? '',
  };
}

export function assertTransparentProRes(probe: ProbeResult): void {
  if (probe.codec_name !== 'prores') {
    throw new Error(`Expected prores codec, got ${probe.codec_name}`);
  }
  if (!probe.pix_fmt.startsWith('yuva')) {
    throw new Error(`Expected alpha pixel format (yuva...), got ${probe.pix_fmt}`);
  }
}
