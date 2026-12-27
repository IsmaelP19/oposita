/** What SideStore reads to install and update the app. No dependencies. */

export const APP_ID = 'com.getincouch.Oposita';
const SOURCE_ID = 'com.getincouch.Oposita.sidestore';
/** 1.0 (1) and 1.0 (2) were installed by hand. */
const FIRST_BUILD = 3;

const DESCRIPTION = [
  'Prepara oposiciones con preguntas tipo test, sin conexión.',
  'ESTUDIO\nTests por temas, simulacros con nota y penalización, repasos espaciados y un plan para cada día.',
  'PROGRESO\nAciertos por tema, temas flojos y resultados de los simulacros.',
  'TUS DATOS\nLa aplicación viene sin preguntas: se cargan desde tu propia copia. Todo se guarda en el iPhone o el iPad, con copias en la carpeta de iCloud Drive que elijas.',
].join('\n\n');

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

/** The source with a new version on top of the ones already published. */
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
}) {
  if (previous && previous.identifier !== SOURCE_ID) {
    throw new Error('La fuente publicada es de otra aplicación.');
  }
  const older = previous?.apps[0].versions ?? [];
  if (older[0] && compare(version, older[0].version) <= 0) {
    throw new Error(`La versión ${version} no es posterior a la ${older[0].version} publicada.`);
  }
  const iconURL = `${siteUrl}/app-icon.png`;
  return {
    name: 'Oposita',
    identifier: SOURCE_ID,
    sourceURL: `${siteUrl}/source.json`,
    subtitle: 'Prepara tus oposiciones',
    description: 'Fuente de Oposita para SideStore.',
    website,
    iconURL,
    apps: [
      {
        name: 'Oposita',
        bundleIdentifier: APP_ID,
        developerName: 'IsmaelP19',
        subtitle: 'Preguntas tipo test para tus oposiciones',
        localizedDescription: DESCRIPTION,
        iconURL,
        version,
        versionDate: date,
        downloadURL: downloadUrl,
        size,
        versions: [
          {
            version,
            buildVersion: String(build),
            date,
            localizedDescription: `Oposita ${version}.`,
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
