# Credits Studio

Local desktop-friendly web app for generating individual animated credits (1920×1080, 30 FPS, ProRes 4444 MOV with real alpha channel) for wedding films and quinceañera (XV) videos. Outputs work as overlays in DaVinci Resolve Free.

## Tech stack

- React + TypeScript + Vite (UI)
- Remotion (compositions + animations + programmatic rendering)
- FFmpeg (encoding + trimming + verification via ffprobe)
- JSON (event project files)
- macOS local only — no cloud services, no paid APIs

## Remotion licensing

Remotion is **free** for individuals and companies of up to 3 people (all features, unlimited commercial use). A Company License is only required for organisations of 4+ people. See https://www.remotion.dev/docs/license/pricing. No account or sign-up is needed.

## Prerequisites (macOS)

- Node.js (v18+)
- ffmpeg + ffprobe (already present on this machine; install via `brew install ffmpeg` if missing)
- Google Chrome (Remotion uses a Chromium to render frames; on first render it downloads a headless shell unless `REMOTION_BROWSER` points at your installed Chrome)

## Install

```bash
cd /Users/user/Development/PROYECTO-CREDITOS
npm install
```

## Run

### UI (dev)
```bash
npm run dev          # http://localhost:5173
```

### Preview a composition
Remotion Studio is the official preview tool for Remotion compositions:

```bash
npm run studio       # opens Remotion Studio (bundles src/index.tsx)
```

Open the `Credit` composition and pass the credit's JSON as `inputProps` to preview name / relationship / dedication / template / duration.

### Generate credits (batch render)

Save your event as JSON (the UI offers "Save project" → writes `events/<id>.json`), then render:

```bash
# Use your installed Chrome to avoid the headless-shell download
export REMOTION_BROWSER="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

npm run render -- --event events/<your-event>.json
```

Each credit is rendered to `output/<event-slug>/001.mov`, `002.mov`, … in credit order.

## Verify export (ffprobe)

```bash
ffprobe -v error -select_streams v:0 \
  -show_entries stream=codec_name,profile,pix_fmt,width,height,avg_frame_rate \
  -show_entries format=duration \
  -of default=noprint_wrappers=1 output/<event-slug>/001.mov
```

Expected (MVP verified):

```
codec_name=prores
profile=4444
pix_fmt=yuva444p12le   (yuva = real alpha channel)
width=1920
height=1080
avg_frame_rate=30/1
duration=5.000000
```

- Container: MOV
- Codec: Apple ProRes 4444 (profile=4444)
- Pixel format: `yuva444p*` → alpha channel is **real**, not a black background
- 1920×1080, 30 FPS

These files import as alpha overlays in DaVinci Resolve Free.

## Project structure

```
src/
  App.tsx                 # UI shell
  main.tsx                # Vite entry
  index.tsx               # Remotion entry (registers the Credit composition)
  remotion.config.ts      # prores 4444 / yuva444p10le / png defaults
  data/schema.ts          # Event / Credit TS types + JSON schema
  data/storage.ts         # JSON save/load (File System Access + download fallback)
  templates/registry.ts   # modular template registry (add templates here)
  templates/animations.ts # reusable curves: fade, slide-up, scale, letter-spacing, glow
  templates/xv-rose-gold/ # XV template
  templates/wedding-classic/ # Wedding template
  compositions/credit-comp.tsx  # <Composition> wiring a template to inputProps
  components/             # React UI (event list, editor, credit form)
  lib/render.ts           # renderMedia wrapper → ProRes 4444 alpha MOV + ffmpeg trim
  lib/batch.ts            # batch render all credits of an event
scripts/render-cli.ts     # CLI entry: tsx scripts/render-cli.ts --event <file>.json
events/                   # saved JSON projects (created at runtime)
output/<event-slug>/      # rendered credits: 001.mov, 002.mov, …
```

### Adding a new template

1. Create `src/templates/<id>/index.tsx` exporting a React component receiving `{name, relationship, dedication, duration, width, height}`.
2. Register it in `src/templates/registry.ts` (`TEMPLATES` map) with its `eventType` (`xv` or `wedding`).
3. No changes to the main app required.

## Scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Start Vite UI (http://localhost:5173) |
| `npm run build` | Typecheck + production build (`dist/`) |
| `npm run preview` | Preview production build |
| `npm run studio` | Start Remotion Studio for composition preview |
| `npm run render` | Batch-render an event (`--event <json>`) |
| `npm run lint` | TypeScript typecheck (`tsc --noEmit`) |

## Workflow (MVP)

1. `npm run dev` → create a new XV or Wedding event.
2. Add/edit/duplicate/reorder/delete credits; set name, relationship, dedication, template, duration (1–15 s).
3. Save the project (JSON) via the editor.
4. Preview a composition in Remotion Studio (`npm run studio`).
5. Render: `npm run render -- --event events/<id>.json`.
6. Verify with ffprobe; import `.mov` files into DaVinci Resolve Free as overlays.

## Notes / troubleshooting

- **First render downloads a Chromium headless shell (~140 MB)** from Remotion. Set `REMOTION_BROWSER` to your installed Chrome to skip it.
- Credit duration is capped at 15 s (composition renders a fixed max length; content beyond the credit duration is transparent, then ffmpeg stream-copy trims to the exact duration — no re-encode, alpha preserved).
- Transparency: compositions render with no opaque background; export uses `png` frames + `yuva444p*` pixel format + ProRes 4444. Never a black background.
- Output folders: `output/<event-slug>/<NNN>.mov`.
- Projects are plain JSON in `events/` — editable by hand and re-openable via "Open project JSON".

## Build

```bash
npm run build   # tsc + vite → dist/
npm run preview # serve dist/
```
