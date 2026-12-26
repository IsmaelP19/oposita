import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseEnv } from 'node:util';
import { askCodex, CodexError } from './codex.mjs';
import {
  ANSWERS_SCHEMA,
  mergeAnswers,
  QUESTIONS_SCHEMA,
  solvePrompt,
  writePrompt,
} from './prompts.mjs';

const HEARTBEAT_MS = 10_000;
const IDLE_MS = 3_000;
const PAUSE_MS = { LIMIT: 15 * 60_000, LOGIN: 60_000 };

const config = readConfig();
const stop = new AbortController();
/** Why no jobs are being done, for the app to show it. */
let notice = '';
let started = false;

for (const event of ['SIGINT', 'SIGTERM']) {
  process.once(event, () => {
    log('Cerrando. Lo que quede pendiente sigue la próxima vez.');
    stop.abort();
  });
}

log(`Generador en marcha. Busca trabajo en ${config.url}. Para cerrarlo: Ctrl+C.`);
const heart = beat();
await work();
await heart;

/** Not in process.env, because Codex would inherit it. */
function readConfig() {
  let env = {};
  try {
    env = parseEnv(readFileSync(new URL('../.env', import.meta.url), 'utf8'));
  } catch {
    // Reported below.
  }
  if (!env.GENERATOR_TOKEN) {
    console.error('Falta GENERATOR_TOKEN en el archivo .env. Mira .env.example.');
    process.exit(1);
  }
  return {
    token: env.GENERATOR_TOKEN,
    url: env.GENERATOR_API_URL || 'http://127.0.0.1:3000',
  };
}

function log(message) {
  console.log(`${new Date().toLocaleTimeString('es-ES')}  ${message}`);
}

async function api(path, body = {}) {
  const response = await fetch(`${config.url}/api/generator/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  const text = await response.text();
  if (!response.ok) {
    let message = `La aplicación ha respondido ${response.status}`;
    try {
      message = JSON.parse(text).message;
    } catch {
      // Not from the API.
    }
    throw Object.assign(new Error(message), { status: response.status });
  }
  return text ? JSON.parse(text) : null;
}

/** False if interrupted. */
async function pause(ms) {
  return sleep(ms, true, { signal: stop.signal }).catch(() => false);
}

/** Tells the app that the generator is on, also while Codex is writing. */
async function beat() {
  let reachable = true;
  do {
    try {
      await api('heartbeat', { starting: !started, notice });
      started = true;
      if (!reachable) log('Conectado de nuevo con la aplicación.');
      reachable = true;
    } catch (error) {
      if (reachable) log(`Sin conexión con la aplicación: ${reason(error)}`);
      reachable = false;
    }
  } while (await pause(HEARTBEAT_MS));
}

const reason = (error) => error.cause?.code ?? error.message;

async function work() {
  while (!stop.signal.aborted) {
    let job = null;
    if (started) {
      job = await api('jobs/claim').then(
        (result) => result.job,
        () => null,
      );
    }
    if (!job) {
      await pause(IDLE_MS);
      continue;
    }
    try {
      await solve(job);
    } catch (error) {
      await giveBack(job, error);
    }
  }
}

async function solve(job) {
  log(`Tema ${job.topic}: escribiendo ${job.count} preguntas…`);
  const { questions } = await withRetry(() =>
    askCodex({ prompt: writePrompt(job), schema: QUESTIONS_SCHEMA, signal: stop.signal }),
  );
  log(`  ${questions.length} escritas. Resolviéndolas a ciegas para comprobarlas…`);
  const { answers } =
    questions.length === 0
      ? { answers: [] }
      : await withRetry(() =>
          askCodex({
            prompt: solvePrompt(job, questions),
            schema: ANSWERS_SCHEMA,
            effort: 'medium',
            signal: stop.signal,
          }),
        );
  const result = await api(`jobs/${job.id}/result`, {
    questions: mergeAnswers(questions, answers),
  });
  notice = '';
  const discarded = Object.values(result.discarded).reduce((a, b) => a + b, 0);
  log(`  ${result.created} guardadas, ${discarded} descartadas.`);
}

/** A request that fails once is often fine the second time. */
async function withRetry(request) {
  try {
    return await request();
  } catch (error) {
    if (!(error instanceof CodexError) || error.kind !== 'FAILED') throw error;
    log(`  ${error.message} Lo intento otra vez.`);
    return request();
  }
}

async function giveBack(job, error) {
  const interrupted = stop.signal.aborted;
  const wait = PAUSE_MS[error.kind];
  // Canceled from the app, or its document deleted: there is nothing to give back.
  if (error.status === 409 || error.status === 404) {
    log('  El trabajo se ha cancelado en la aplicación.');
    return;
  }
  if (!interrupted) log(`  ${error.message}`);
  await api(`jobs/${job.id}/failure`, {
    message: String(error.message).slice(0, 500),
    retry: interrupted || wait !== undefined,
  }).catch((failure) => log(`  No se ha podido avisar a la aplicación: ${reason(failure)}`));
  if (wait && !interrupted) {
    notice = error.message;
    log(`  Vuelvo a intentarlo en ${wait / 60_000} min.`);
    await pause(wait);
  }
}
