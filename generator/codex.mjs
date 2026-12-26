import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const TIMEOUT_MS = 10 * 60_000;

/** The topics are files from anywhere: Codex only reads the request and answers. */
const WITHOUT_TOOLS = [
  'shell_tool',
  'apps',
  'plugins',
  'browser_use',
  'image_generation',
  'memories',
  'view_image',
  'multi_agent',
].flatMap((feature) => ['--disable', feature]);

/** `kind`: LIMIT and LOGIN stop the generator for a while; FAILED is only this request. */
export class CodexError extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}

export function classify(message) {
  if (/usage limit|rate limit|too many requests|\b429\b|quota/i.test(message)) {
    const time = message.match(/try again (?:at|in) ([^."}]{1,40})/i)?.[1];
    return new CodexError(
      'LIMIT',
      `Has llegado al límite de uso de Codex.${time ? ` Codex indica: ${time.trim()}.` : ''} Se seguirá solo cuando se pueda.`,
    );
  }
  if (/not logged in|log ?in|unauthorized|\b401\b|refresh token/i.test(message)) {
    return new CodexError(
      'LOGIN',
      'Codex no tiene la sesión iniciada. Ejecuta «codex login» en el Mac.',
    );
  }
  return new CodexError('FAILED', `Codex ha fallado: ${message.slice(0, 300)}`);
}

/** Codex reports errors as JSON lines, sometimes with more JSON inside. */
export function errorFrom(stdout, stderr) {
  let message = '';
  for (const line of stdout.split('\n')) {
    try {
      const event = JSON.parse(line);
      if (event.type === 'turn.failed') message = event.error.message;
      else if (event.type === 'error') message ||= event.message;
    } catch {
      // Not an event.
    }
  }
  try {
    message = JSON.parse(message).error.message;
  } catch {
    // Plain text already.
  }
  return message || stderr.trim().split('\n').at(-1) || 'no ha dado ningún motivo';
}

export async function askCodex({ prompt, schema, effort, signal, command = 'codex' }) {
  // An empty folder, so that there is nothing around to read.
  const folder = await mkdtemp(join(tmpdir(), 'oposita-'));
  try {
    const schemaFile = join(folder, 'schema.json');
    const outputFile = join(folder, 'answer.json');
    await writeFile(schemaFile, JSON.stringify(schema));
    const args = [
      'exec',
      '--json',
      '--ephemeral',
      '--ignore-user-config',
      '--skip-git-repo-check',
      ...['--sandbox', 'read-only'],
      ...WITHOUT_TOOLS,
      ...['-c', 'web_search="disabled"'],
      ...(effort ? ['-c', `model_reasoning_effort="${effort}"`] : []),
      ...['--output-schema', schemaFile],
      ...['--output-last-message', outputFile],
      '-',
    ];
    const { code, stdout, stderr } = await run(command, args, folder, prompt, signal);
    if (code !== 0) throw classify(errorFrom(stdout, stderr));
    try {
      return JSON.parse(await readFile(outputFile, 'utf8'));
    } catch {
      throw new CodexError('FAILED', 'Codex no ha devuelto una respuesta que se pueda leer.');
    }
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

function run(command, args, cwd, input, signal) {
  return new Promise((resolve, reject) => {
    // With a key in the environment, Codex could charge it instead of using the subscription.
    const { OPENAI_API_KEY, CODEX_API_KEY, ...env } = process.env;
    const child = spawn(command, args, {
      cwd,
      env,
      signal: AbortSignal.any([AbortSignal.timeout(TIMEOUT_MS), ...(signal ? [signal] : [])]),
    });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (text) => (stdout += text));
    child.stderr.setEncoding('utf8').on('data', (text) => (stderr += text));
    child.on('error', (error) => {
      if (error.code === 'ENOENT') {
        reject(new CodexError('LOGIN', 'No se encuentra el programa «codex» en este ordenador.'));
      } else if (error.name === 'AbortError' && !signal?.aborted) {
        reject(new CodexError('FAILED', 'Codex ha tardado demasiado en responder.'));
      } else {
        reject(error);
      }
    });
    child.on('close', (code) => resolve({ code, stdout, stderr }));
    // Codex may end before reading everything.
    child.stdin.on('error', () => {});
    child.stdin.end(input);
  });
}
