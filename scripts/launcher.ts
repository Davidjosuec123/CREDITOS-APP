import { spawn, execFile, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const RENDER_PORT = 3001;
const VITE_PORT = 5173;

let renderProc: ChildProcess | null = null;
let viteProc: ChildProcess | null = null;

function log(tag: string, msg: string): void {
  console.log(`[${tag}] ${msg}`);
}

function waitForHealth(maxRetries = 60, delayMs = 1000): Promise<void> {
  return new Promise((resolve, reject) => {
    let retries = 0;
    function tick(): void {
      fetch(`http://127.0.0.1:${RENDER_PORT}/api/health`)
        .then((res) => {
          if (res.ok) resolve();
          else retry();
        })
        .catch(() => retry());
    }
    function retry(): void {
      retries++;
      if (retries > maxRetries) {
        reject(new Error(`Render server no respondio despues de ${maxRetries} intentos`));
        return;
      }
      setTimeout(tick, delayMs);
    }
    tick();
  });
}

function spawnCommand(cmd: string, args: string[], cwd: string, tag: string): ChildProcess {
  const proc = spawn(cmd, args, { cwd, stdio: 'inherit', shell: true });
  proc.stdout?.on('data', (data) => {
    const text = String(data).trim();
    if (text) log(tag, text);
  });
  proc.stderr?.on('data', (data) => {
    const text = String(data).trim();
    if (text) log(tag, text);
  });
  proc.on('exit', (code) => {
    log(tag, `proceso finalizo con codigo ${code}`);
  });
  return proc;
}

function shutdown(): void {
  log('launcher', 'Cerrando...');
  if (renderProc) renderProc.kill();
  if (viteProc) viteProc.kill();
  process.exit(0);
}

async function main(): Promise<void> {
  log('launcher', 'Iniciando Credits Studio...');

  log('render-server', 'Levantando servidor de render en 127.0.0.1:3001...');
  renderProc = spawnCommand('npm', ['run', 'render-server'], ROOT, 'render-server');

  try {
    await waitForHealth();
    log('render-server', 'Servidor de render en linea');
  } catch (err) {
    log('render-server', `Error levantando servidor: ${err instanceof Error ? err.message : err}`);
  }

  log('vite', 'Levantando aplicacion en puerto 5173...');
  viteProc = spawnCommand('npm', ['run', 'dev'], ROOT, 'vite');

  const url = `http://localhost:${VITE_PORT}`;
  log('launcher', `Todo listo. Abriendo ${url}`);
  try {
    if (process.platform === 'darwin') {
      execFile('open', [url], () => {});
    } else if (process.platform === 'win32') {
      execFile('cmd', ['/c', 'start', '', url], () => {});
    } else {
      execFile('xdg-open', [url], () => {});
    }
  } catch {
    // ignorar si no se puede abrir
  }

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('launcher error:', err);
  process.exit(1);
});
