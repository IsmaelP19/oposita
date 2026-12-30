/**
 * What SideInstaller reads to install and update the app. The format is the one of AltStore, so SideStore and
 * AltStore read it too. No dependencies.
 */
import { notesOf } from './notes.mjs';

export const APP_ID = 'com.getincouch.Oposita';
/** It never changes, or the source would be taken for another one. */
const SOURCE_ID = 'com.getincouch.Oposita.sidestore';
/** 1.0 (1) and 1.0 (2) were installed by hand. */
const FIRST_BUILD = 3;
/** `--brand` in `styles.css`. */
const TINT = '#5b3fd9';

/** Markdown headings and lists, which SideInstaller draws. */
const DESCRIPTION = `
Prepara tu oposición con preguntas tipo test, en el iPhone y en el iPad, sin conexión.

## Estudia cada día
- Un plan con lo que toca hoy: repasos, tarjetas, un tema y un simulacro a la semana.
- Repasos espaciados: cada pregunta vuelve cuando estás a punto de olvidarla.
- Tarjetas para memorizar puertos, plazos y artículos.

## Practica como en el examen
- Tests por temas, supuestos prácticos y simulacros con la penalización y la nota de corte.
- La explicación de cada respuesta, y por qué no valen las otras.
- Responde de memoria, y di si estás seguro, dudas o vas al azar.

## Mira cómo avanzas
- Aciertos por día y por tema, temas flojos y notas de los simulacros.
- Por qué fallas y qué hacer para evitarlo.

## Tus datos
- La aplicación viene sin preguntas: las carga de tu copia, en la carpeta de iCloud Drive que elijas.
- Todo se guarda en tu dispositivo, sin cuentas ni anuncios, y se combina con el Mac y tus otros dispositivos.
`.trim();

/** In this order. SideInstaller shows six at most, the ones of the iPhone first. */
export const SCREENSHOTS = {
  iphone: ['today.png', 'question.png', 'exam.png', 'card.png'],
  ipad: ['ipad-today.png', 'ipad-progress.png'],
};

/** Width and height, from the header of a PNG. */
export function sizeOf(png) {
  if (png.toString('latin1', 1, 4) !== 'PNG') throw new Error('Una captura no es un PNG.');
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

const parts = (version) => {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`Versión no válida: ${version}`);
  return version.split('.').map(Number);
};

const compare = (a, b) => {
  const [left, right] = [parts(a), parts(b)];
  const index = left.findIndex((part, i) => part !== right[i]);
  return index < 0 ? 0 : left[index] - right[index];
};

/** `base` if it is newer than the published one, or else the next patch. */
export function nextVersion(base, previous) {
  parts(base);
  const latest = previous?.apps[0].versions[0];
  if (!latest) return { version: base, build: FIRST_BUILD };
  const [major, minor, patch] = parts(latest.version);
  return {
    version: compare(base, latest.version) > 0 ? base : `${major}.${minor}.${patch + 1}`,
    build: Number(latest.buildVersion) + 1,
  };
}

/**
 * The source with a new version on top of the ones already published.
 * `readScreenshot` gives the content of each file of `SCREENSHOTS`.
 */
export function buildSource({
  previous,
  siteUrl,
  website,
  version,
  build,
  minOS,
  downloadUrl,
  size,
  date,
  readScreenshot,
}) {
  if (previous && previous.identifier !== SOURCE_ID) {
    throw new Error('La fuente publicada es de otra aplicación.');
  }
  const older = (previous?.apps[0].versions ?? []).map((item) => ({
    ...item,
    localizedDescription: notesOf(item.version),
  }));
  if (older[0] && compare(version, older[0].version) <= 0) {
    throw new Error(`La versión ${version} no es posterior a la ${older[0].version} publicada.`);
  }
  const iconURL = `${siteUrl}/app-icon.png`;
  const screenshots = Object.fromEntries(
    Object.entries(SCREENSHOTS).map(([device, files]) => [
      device,
      files.map((file) => ({
        imageURL: `${siteUrl}/screenshots/${file}`,
        ...sizeOf(readScreenshot(file)),
      })),
    ]),
  );
  return {
    name: 'Oposita',
    identifier: SOURCE_ID,
    sourceURL: `${siteUrl}/source.json`,
    subtitle: 'Prepara tus oposiciones',
    description:
      'Oposita para iPhone y iPad: tests, simulacros, repasos y tarjetas para tu oposición, sin conexión.',
    website,
    iconURL,
    tintColor: TINT,
    apps: [
      {
        name: 'Oposita',
        bundleIdentifier: APP_ID,
        developerName: 'IsmaelP19',
        subtitle: 'Tests, simulacros y repasos para tu oposición',
        localizedDescription: DESCRIPTION,
        iconURL,
        tintColor: TINT,
        screenshots,
        version,
        versionDate: date,
        downloadURL: downloadUrl,
        size,
        versions: [
          {
            version,
            buildVersion: String(build),
            date,
            localizedDescription: notesOf(version),
            downloadURL: downloadUrl,
            size,
            minOSVersion: minOS,
          },
          ...older,
        ],
      },
    ],
  };
}

/** Bundlers may write accents as escapes. */
const unescape = (text) =>
  text.replace(/\\x([\da-f]{2})|\\u([\da-f]{4})|\\u\{([\da-f]+)\}/gi, (_, a, b, c) =>
    String.fromCodePoint(parseInt(a ?? b ?? c, 16)),
  );

const beginning = (text) =>
  (text ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length >= 25)
    .map((line) => line.slice(0, 60))
    .slice(0, 3);

/**
 * How many texts of the question bank are in these files. Everything published
 * is public, and the bank must not be. `copy` is `oposita-mac.json`.
 */
export function countLeaks(files, copy) {
  const texts = new Set(
    copy.bank.flatMap(({ topics, questions, cards = [] }) => [
      ...topics.flatMap(({ summary }) => beginning(summary)),
      ...questions.flatMap(({ statement, explanation }) => [
        ...beginning(statement),
        ...beginning(explanation),
      ]),
      ...cards.flatMap(({ front, back }) => [...beginning(front), ...beginning(back)]),
    ]),
  );
  if (texts.size === 0) throw new Error('La copia no tiene preguntas con las que comparar.');
  const content = files.map((file) => unescape(file.toString('utf8'))).join('\n');
  return [...texts].filter((text) => content.includes(text)).length;
}
