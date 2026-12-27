import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildSource, countLeaks, nextVersion } from './source.mjs';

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
  });

test('each version is newer than the published one', () => {
  assert.deepEqual(nextVersion('1.0.1', null), { version: '1.0.1', build: 3 });
  const first = release(null, '1.0.9', 3);
  assert.deepEqual(nextVersion('1.0.1', first), { version: '1.0.10', build: 4 });
  assert.deepEqual(nextVersion('1.1.0', first), { version: '1.1.0', build: 4 });
  assert.throws(() => nextVersion('1.0', null));
  assert.throws(() => release(first, '1.0.9', 4));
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
