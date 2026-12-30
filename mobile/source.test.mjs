import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildSource, countLeaks, nextVersion, SCREENSHOTS, sizeOf } from './source.mjs';

const readScreenshot = (file) => readFileSync(new URL(`screenshots/${file}`, import.meta.url));

const release = (previous, version, build) =>
  buildSource({
    previous,
    siteUrl: 'https://example.test/app',
    website: 'https://example.test',
    version,
    build,
    minOS: '16.0',
    downloadUrl: `https://example.test/${build}/Oposita.ipa`,
    size: 10,
    date: '2026-12-27T10:00:00Z',
    readScreenshot,
  });

test('each version is newer than the published one', () => {
  assert.deepEqual(nextVersion('1.0.1', null), { version: '1.0.1', build: 3 });
  const first = { apps: [{ versions: [{ version: '1.0.9', buildVersion: '3' }] }] };
  assert.deepEqual(nextVersion('1.0.1', first), { version: '1.0.10', build: 4 });
  assert.deepEqual(nextVersion('1.1.0', first), { version: '1.1.0', build: 4 });
  assert.throws(() => nextVersion('1.0', null));
  assert.throws(() => release(release(null, '1.0.2', 3), '1.0.1', 4));
});

test('keeps the versions already published, newest first', () => {
  const { apps } = release(release(null, '1.0.1', 3), '1.0.2', 4);
  assert.deepEqual(
    apps[0].versions.map(({ version }) => version),
    ['1.0.2', '1.0.1'],
  );
  assert.equal(apps[0].downloadURL, apps[0].versions[0].downloadURL);
  assert.throws(() => release({ identifier: 'other', apps: [] }, '1.0.1', 3));
});

test('tells what each version changed, also in the ones already published', () => {
  const published = release(null, '1.0.1', 3);
  published.apps[0].versions[0].localizedDescription = 'Oposita 1.0.1.';
  const [{ versions }] = release(published, '1.0.2', 4).apps;
  assert.match(versions[0].localizedDescription, /combinan/);
  assert.match(versions[1].localizedDescription, /Primera versión/);
  assert.throws(() => release(null, '9.9.9', 3), /Faltan las novedades/);
});

test('has pictures of each device, no more than SideInstaller shows', () => {
  const { screenshots } = release(null, '1.0.1', 3).apps[0];
  assert.deepEqual(screenshots.iphone[0], {
    imageURL: 'https://example.test/app/screenshots/today.png',
    width: 1320,
    height: 2868,
  });
  assert.ok(screenshots.ipad.every(({ width, height }) => width === 1640 && height === 2360));
  assert.ok(Object.values(SCREENSHOTS).flat().length <= 6);
  assert.throws(() => sizeOf(Buffer.from('not a picture')));
});

test('finds the bank even with escaped accents', () => {
  const copy = {
    bank: [
      {
        topics: [{ summary: '## Título\nUn resumen bastante largo del tema número uno' }],
        questions: [
          { statement: '¿Cuál es la función de esta pregunta?', explanation: null },
          { statement: 'Otra pregunta que nadie ha publicado', explanation: 'Corta' },
        ],
        cards: [{ front: '¿Qué dato recuerda esta tarjeta de prueba?', back: 'Corto' }],
      },
    ],
  };
  const leaks = (text) => countLeaks([Buffer.from(text)], copy);
  assert.equal(leaks('const a = "Oposita"'), 0);
  assert.equal(leaks('"¿Cuál es la función de esta pregunta?"'), 1);
  assert.equal(leaks('"\\xBFCu\\xE1l es la funci\\u00F3n de esta pregunta?"'), 1);
  assert.equal(leaks('Un resumen bastante largo del tema número uno'), 1);
  assert.equal(leaks('¿Qué dato recuerda esta tarjeta de prueba?'), 1);
  assert.throws(() => countLeaks([], { bank: [] }));
});
