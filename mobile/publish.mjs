/**
 * Publishes a version of the iPhone and iPad app for SideInstaller, from this Mac.
 *   npm run check     builds and checks it, and publishes nothing
 *   npm run publish   also publishes it
 * It needs Xcode 27 and `gh` signed in. The app goes to a release of REPO, and
 * its icon, its screenshots and `source.json` to the branch that GitHub Pages serves.
 */
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { notesOf } from './notes.mjs';
import { APP_ID, buildSource, countLeaks, nextVersion, SCREENSHOTS } from './source.mjs';

const REPO = 'IsmaelP19/oposita';
const PAGES = 'gh-pages';
const [owner, name] = REPO.split('/');
const siteUrl = `https://${owner.toLowerCase()}.github.io/${name}`;
const website = `https://github.com/${REPO}`;
const copyPath =
  process.env.OPOSITA_COPY ??
  join(homedir(), 'Library/Mobile Documents/com~apple~CloudDocs/Oposita iPhone/oposita-mac.json');

const here = import.meta.dirname;
const screenshots = join(here, 'screenshots');
const publishing = process.argv.includes('--publish');
const work = mkdtempSync(join(tmpdir(), 'oposita-'));

const run = (command, args, options = {}) =>
  execFileSync(command, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    ...options,
  }).trim();
const succeeds = (command, args) => {
  try {
    run(command, args);
    return true;
  } catch {
    return false;
  }
};

/** Null if nothing was published yet. Any other failure stops everything. */
function publishedSource() {
  const branches = run('gh', ['api', `repos/${REPO}/branches`, '--jq', '.[].name']).split('\n');
  if (!branches.includes(PAGES)) return null;
  const path = `repos/${REPO}/contents/source.json?ref=${PAGES}`;
  return JSON.parse(run('gh', ['api', path, '-H', 'Accept: application/vnd.github.raw+json']));
}

function filesIn(folder) {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => readFileSync(join(entry.parentPath, entry.name)));
}

/** Stops if the app is not the expected one or has something private. */
function check(ipa, version, build) {
  const folder = join(work, 'ipa');
  run('unzip', ['-q', ipa, '-d', folder]);
  const plist = join(folder, 'Payload/Oposita.app/Info.plist');
  const info = JSON.parse(run('plutil', ['-convert', 'json', '-o', '-', plist]));
  const found = [info.CFBundleIdentifier, info.CFBundleShortVersionString, info.CFBundleVersion];
  if (found.join() !== [APP_ID, version, build].join()) {
    throw new Error(`El archivo es ${found.join(' ')}, no lo que se iba a publicar.`);
  }
  const files = filesIn(folder);
  const leaks = countLeaks(files, JSON.parse(readFileSync(copyPath, 'utf8')));
  if (leaks > 0) throw new Error(`El archivo contiene ${leaks} textos de tu banco. No se publica.`);
  if (files.some((file) => file.includes(homedir()))) {
    throw new Error('El archivo contiene rutas de este ordenador. No se publica.');
  }
  return info.MinimumOSVersion;
}

function publishSite(source, version) {
  const site = join(work, 'site');
  const git = (...args) => run('git', ['-C', site, ...args]);
  const remote = `git@github.com:${REPO}.git`;
  run('git', ['init', '-q', '-b', PAGES, site]);
  if (succeeds('git', ['ls-remote', '--exit-code', remote, `refs/heads/${PAGES}`])) {
    git('pull', '-q', remote, PAGES);
  }
  writeFileSync(join(site, 'source.json'), `${JSON.stringify(source, null, 2)}\n`);
  writeFileSync(join(site, '.nojekyll'), '');
  copyFileSync(
    join(here, 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'),
    join(site, 'app-icon.png'),
  );
  // Only the current ones.
  rmSync(join(site, 'screenshots'), { recursive: true, force: true });
  mkdirSync(join(site, 'screenshots'));
  for (const file of Object.values(SCREENSHOTS).flat()) {
    copyFileSync(join(screenshots, file), join(site, 'screenshots', file));
  }
  // The author of this repository, which may not be the one of the computer.
  for (const key of ['user.name', 'user.email'])
    git('config', key, run('git', ['-C', here, 'config', key]));
  git('add', '-A');
  git('commit', '-qm', `Publish Oposita ${version}`);
  git('push', '-q', remote, PAGES);
  // GitHub may turn it on by itself when the branch arrives.
  const pages = `repos/${REPO}/pages`;
  const isOn = () => succeeds('gh', ['api', pages]);
  const target = ['-f', `source[branch]=${PAGES}`, '-f', 'source[path]=/'];
  if (!isOn() && !succeeds('gh', ['api', '-X', 'POST', pages, ...target]) && !isOn()) {
    throw new Error('No se ha podido activar GitHub Pages en el repositorio.');
  }
}

/** GitHub takes a while to serve the new source. */
async function verify(version, size) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const reply = await fetch(`${siteUrl}/source.json?${Date.now()}`).catch(() => null);
    const app = reply?.ok ? (await reply.json()).apps[0] : null;
    if (app?.version === version) {
      const ipa = await fetch(app.downloadURL);
      const bytes = (await ipa.arrayBuffer()).byteLength;
      if (!ipa.ok || bytes !== size) throw new Error('El archivo publicado no se descarga bien.');
      for (const { imageURL } of Object.values(app.screenshots).flat()) {
        const image = await fetch(imageURL);
        if (!image.ok) throw new Error(`No se descarga la captura ${imageURL}.`);
      }
      return;
    }
    await sleep(10_000);
  }
  throw new Error(
    `${siteUrl}/source.json todavía no muestra la versión ${version}. Mira GitHub Pages.`,
  );
}

try {
  if (publishing && run('git', ['-C', here, 'status', '--porcelain'])) {
    throw new Error('Hay cambios sin confirmar. Haz el commit antes de publicar.');
  }
  // The release points to the code it was made from.
  const commit = run('git', ['-C', here, 'rev-parse', 'HEAD']);
  if (publishing) {
    // SideInstaller cannot sign in to GitHub, so it would download nothing.
    const visibility = run('gh', ['api', `repos/${REPO}`, '--jq', '.visibility']);
    if (visibility !== 'public') throw new Error(`${REPO} no es público.`);
    if (!succeeds('gh', ['api', `repos/${REPO}/commits/${commit}`])) {
      throw new Error('El último commit no está en GitHub. Súbelo antes de publicar.');
    }
  }
  const previous = publishedSource();
  const { version: base } = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8'));
  const { version, build } = nextVersion(base, previous);
  // Before building, which takes longer.
  const notes = notesOf(version);

  console.log(`Preparando Oposita ${version} (${build})…`);
  const ipa = join(work, 'Oposita.ipa');
  run(join(here, 'make-ipa.sh'), [ipa, version, String(build)]);
  const minOS = check(ipa, version, build);
  const { size } = statSync(ipa);
  const tag = `v${version}`;
  const source = buildSource({
    previous,
    siteUrl,
    website,
    version,
    build,
    minOS,
    downloadUrl: `${website}/releases/download/${tag}/Oposita.ipa`,
    size,
    date: new Date().toISOString().replace(/\.\d+/, ''),
    readScreenshot: (file) => readFileSync(join(screenshots, file)),
  });
  console.log(
    `Comprobado: ${Math.round(size / 1000)} kB, iOS ${minOS} o posterior, sin preguntas.`,
  );

  if (publishing) {
    // The file goes first: the source must never point to something missing.
    if (succeeds('gh', ['release', 'view', tag, '-R', REPO])) {
      run('gh', ['release', 'upload', tag, ipa, '--clobber', '-R', REPO]);
    } else {
      run('gh', [
        'release',
        'create',
        tag,
        ipa,
        '-R',
        REPO,
        '--target',
        commit,
        '--title',
        `Oposita ${version}`,
        '--notes',
        `${notes}\n\nSe instala con SideInstaller, añadiendo la fuente ${siteUrl}/source.json.`,
      ]);
    }
    publishSite(source, version);
    console.log('Publicado. Esperando a que GitHub lo muestre…');
    await verify(version, size);
    console.log(`Listo: ${siteUrl}/source.json`);
  } else {
    console.log('No se ha publicado nada.');
  }
} catch (error) {
  console.error(error.stderr?.trim() || error.message);
  process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}
