import fs from 'node:fs';
import path from 'node:path';
import { renderBatch } from '../src/lib/batch';
import { loadEventFromText } from '../src/data/storage';

async function main() {
  const args = process.argv.slice(2);
  let eventArg: string | undefined;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--event' && args[i + 1]) {
      eventArg = args[i + 1];
      i++;
    } else if (args[i].startsWith('--event=')) {
      eventArg = args[i].split('=')[1];
    }
  }

  if (!eventArg) {
    console.error('Usage: tsx scripts/render-cli.ts --event <path-to-event.json>');
    process.exit(1);
  }

  const eventPath = path.resolve(eventArg);
  if (!fs.existsSync(eventPath)) {
    console.error(`Event file not found: ${eventPath}`);
    process.exit(1);
  }

  const text = fs.readFileSync(eventPath, 'utf8');
  const event = loadEventFromText(text);
  if (!event) {
    console.error('Invalid event JSON file.');
    process.exit(1);
  }

  console.log(`Rendering event: ${event.name} (${event.credits.length} credit(s))`);

  let okCount = 0;
  let failCount = 0;

  const results = await renderBatch({
    event,
    onProgress: (r) => {
      if (r.ok) {
        okCount++;
        const p = r.probe;
        console.log(
          `[ok] ${path.basename(r.outputPath)} | ${p.codec_name} ${p.pix_fmt} ${p.width}x${p.height} @${p.avg_frame_rate} ${p.duration}s`,
        );
      } else {
        failCount++;
        console.error(`[fail] credit ${r.credit.id}: ${r.error}`);
      }
    },
  });

  console.log(`\nDone: ${okCount} succeeded, ${failCount} failed.`);
  if (failCount > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
