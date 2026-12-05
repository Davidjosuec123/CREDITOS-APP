import path from 'node:path';
import { renderCredit, assertTransparentProRes, type ProbeResult } from './render';
import type { Event, Credit } from '../data/schema';
import { eventSlug } from '../data/schema';

function sanitizeFileName(name: string): string {
  return (name || 'credito')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60) || 'credito';
}

export interface BatchResult {
  credit: Credit;
  outputPath: string;
  probe: ProbeResult;
  ok: boolean;
  error?: string;
}

export interface BatchOptions {
  event: Event;
  outputRoot?: string; // defaults to <cwd>/output
  onProgress?: (result: BatchResult) => void;
}

export async function renderBatch({
  event,
  outputRoot = path.resolve(process.cwd(), 'output'),
  onProgress,
}: BatchOptions): Promise<BatchResult[]> {
  const results: BatchResult[] = [];
  const eventDir = path.resolve(outputRoot, eventSlug(event.name));

  const credits = [...event.credits].sort((a, b) => a.order - b.order);

  const catCounter: Record<string, number> = {};

  for (let i = 0; i < credits.length; i++) {
    const credit = credits[i];
    const safeCat = sanitizeFileName(credit.relationship);
    const count = (catCounter[safeCat] = (catCounter[safeCat] ?? 0) + 1);
    const fileName = count > 1 ? `${safeCat}-${count}` : safeCat;
    const outputPath = path.resolve(eventDir, `${fileName}.mov`);

    try {
      const probe = await renderCredit({
        inputProps: {
          template: credit.template,
          name: credit.name,
          relationship: credit.relationship,
          duration: credit.duration,
          textColor: event.textColor,
          nameFontFamily: event.nameFontFamily,
          relationshipFontFamily: event.relationshipFontFamily,
        },
        outputLocation: outputPath,
      });
      assertTransparentProRes(probe);
      results.push({ credit, outputPath, probe, ok: true });
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      results.push({ credit, outputPath, probe: emptyProbe(), ok: false, error });
    }
    onProgress?.(results[results.length - 1]);
  }

  return results;
}

function emptyProbe(): ProbeResult {
  return {
    codec_name: '',
    pix_fmt: '',
    width: 0,
    height: 0,
    avg_frame_rate: '',
    duration: '',
  };
}

export { eventSlug };
