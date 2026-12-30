<img src="frontend/public/icons/icon-192.png" alt="Logo de Oposita: un libro abierto dentro de un anillo de progreso" width="96">

# Oposita

Aplicación para preparar los exámenes tipo test de las oposiciones, en el ordenador, el iPhone y el iPad. Al abrirla te dice qué
estudiar hoy: las preguntas y las tarjetas que toca repasar, un tema para leer y practicar, y un simulacro cada semana.

Funciona en tu propio ordenador con Docker, sin cuentas ni claves API. Tus respuestas se quedan en él; la copia diaria en
iCloud Drive es opcional. La [aplicación para iPhone y iPad](#en-el-iphone-y-el-ipad) funciona sin conexión y suma sus avances a los
del Mac.

| Hoy | Pregunta | Tema | Progreso |
| --- | --- | --- | --- |
| ![Inicio con el plan de hoy](docs/images/today.png) | ![Pregunta corregida, con su explicación y su fuente](docs/images/question.png) | ![Página de un tema con su resumen](docs/images/topic.png) | ![Estadísticas de las respuestas](docs/images/progress.png) |

La primera oposición incluida es **Técnico Informático, Ayuntamiento de Mairena del Alcor (2026)**: sus 38 temas oficiales
con un resumen de cada uno, el formato de su examen (40 preguntas teóricas y 10 prácticas; cada fallo resta un tercio) y
201 **preguntas de muestra**. Puedes crear más oposiciones desde la aplicación.

La interfaz está en español. El código y la documentación técnica, en inglés.

## Funcionalidades

### Estudiar

- **Plan de hoy.** Los repasos y las tarjetas que tocan, de uno a tres temas según lo bien que los lleves y los días que queden, y un
  simulacro a la semana. Se calcula cada vez que abres la aplicación.
- **Fecha de examen**, oficial o estimada. Ningún repaso queda para después.
- **Temas:** la lista completa, con buscador. Cada uno reúne sus epígrafes, su resumen, enlaces para ampliar, tu propio
  material, sus tarjetas y un test.
- **Prueba inicial:** una pregunta por tema, para saber por dónde empezar.

### Practicar

- **Por temas o todo el temario**, con el número de preguntas que quieras, en orden o al azar, o solo las nuevas.
- **Supuestos prácticos**, completos y en su orden.
- **La solución al momento**, con el motivo de la correcta, por qué no valen las otras, su fuente y su referencia.
- **Dejar preguntas para el final**: las saltas sin ver la solución y vuelves a ellas antes de terminar. Las que sigan en
  blanco no restan, pero se repasan como un error.
- **Simulacros** con el formato, la penalización y la nota mínima oficiales. La parte teórica abarca todos los temas, y
  las soluciones solo aparecen al entregar. El resultado separa las preguntas nuevas de las que ya habías visto.
- **Atajos de teclado.** Además, si la conexión falla un momento, la respuesta no se pierde.

### Recordar

- **Repaso espaciado:** cada pregunta vuelve 1, 3, 7, 16 y 35 días después de acertarla. Si la fallas, empieza de nuevo.
- **Seguro, dudo o al azar:** lo dices antes de responder. Lo que aciertas al azar vuelve al día siguiente, y en los simulacros
  ves cuántos puntos has ganado o perdido al arriesgar.
- **Responder de memoria:** las opciones salen tapadas hasta que las pides, en los tests y en los repasos.
- **Motivo del fallo:** no lo sabías, leíste mal o confundiste conceptos. *Progreso* muestra cuál se repite más y qué hacer.
- **Tarjetas:** un dato en cada una, como un puerto, un plazo o un artículo. Piensas la respuesta, le das la vuelta y dices
  si la sabías. Vuelven con los mismos plazos que las preguntas, hasta 10 nuevas al día, y no cambian tus aciertos. También
  puedes ver 10 o 20 de un tema cuando quieras, o consultarlas todas con un buscador.
- **Errores, favoritas y consolidadas**, cada grupo en su lista.
- **Progreso:** resultados por día y por tema, notas de los simulacros, temas flojos e historial de tests.

### Banco de preguntas

- **Oposiciones, temas, preguntas, tarjetas y formatos de examen**, que se editan desde la aplicación.
- **Importación desde JSON**, con una vista previa de lo nuevo, lo cambiado, lo repetido y lo que no es válido.
- **Preguntas a partir de tus temas:** subes un PDF, Word, Markdown o texto, y Codex las escribe con tu suscripción de
  ChatGPT. Cada una conserva la cita literal y la página de la que sale.
- **Cobertura:** qué puntos del temario aún no tienen preguntas.
- **Retirar una pregunta mala** desde su explicación, o **eliminar varias** a la vez, sin perder los resultados anteriores.
- **Avisos de preguntas y tarjetas que están mal:** los envías mientras estudias y aquí los revisas, para corregirlas,
  quitarlas o descartar el aviso.

### En el iPhone y el iPad

| Banco de preguntas | Aviso de una pregunta |
| --- | --- |
| <img src="docs/images/iphone-bank.png" alt="Banco de preguntas en el iPhone, con buscador y filtros" width="260"> | <img src="docs/images/iphone-report.png" alt="Respuesta de una pregunta y formulario para avisar de que está mal" width="260"> |

- **Todo el estudio, sin conexión y sin el Mac:** plan de hoy, temas, tests, simulacros, repasos, tarjetas y progreso.
- **Consultar el banco:** busca por texto y filtra por tema, tipo, dificultad o avisos. La respuesta, su explicación y su
  fuente se quedan ocultas hasta que las pides.
- **«Está mal»:** marca una pregunta desde el banco o desde un test y, si quieres, escribe qué falla. El aviso pasa al Mac.
- **Avances en común:** al abrirla se suman los tests y las tarjetas de los otros dispositivos, y el Mac suma los suyos.
- **Pantallas adaptadas al iPad**, en vertical y en horizontal.
- **Copia automática** en iCloud Drive al terminar cada test o serie de tarjetas y al salir. Cada dispositivo tiene la suya.
- **Instalación y actualizaciones con SideInstaller.** La descarga no lleva preguntas: las recibe de tu Mac por iCloud Drive.

Solo en el Mac: añadir, importar, generar, corregir y eliminar preguntas y tarjetas, y leer el material que subes a los temas.
[Cómo instalarla](#aplicación-para-iphone-y-ipad).

### La aplicación

- **Guía rápida** dentro de la aplicación, siempre a mano.
- **Empezar de cero:** borra tus tests, estadísticas y repasos desde *Ajustes*, sin tocar las preguntas.
- Para móvil y ordenador, en claro y oscuro. La versión de [producción](#producción) se puede instalar como aplicación.
- En tu ordenador se abre sin iniciar sesión, y tiene un [usuario de pruebas](#usuario-de-pruebas) aparte.
- [Copias de seguridad](#copias-de-seguridad) diarias en tu Mac y en iCloud Drive.
- **Copia en un archivo:** descarga o restaura tus preguntas y tu progreso desde *Ajustes*.

## Cómo está hecha

```mermaid
flowchart LR
  Browser["Navegador"] --> Web["Cliente Angular"]
  Web -->|"/api"| API["API NestJS"]
  API --> DB[("PostgreSQL")]
  Generator["Generador, fuera de Docker"] <-->|"trabajos y preguntas"| API
  Generator --> Codex["Codex"]
  DB -->|"copia diaria"| Backups["backups/ e iCloud Drive"]
  DB <-->|"preguntas, avances y avisos"| Cloud["Oposita iPhone, en iCloud Drive"]
  Cloud <--> Phone["Aplicación para iPhone y iPad, con SQLite"]
```

| Parte | Tecnología |
| --- | --- |
| `frontend/` | Angular 22, TypeScript, Tailwind CSS 4, service worker |
| `backend/` | NestJS 12, Prisma 7, PostgreSQL 18 |
| `generator/` | Programa de Node que escribe preguntas con Codex, fuera de Docker |
| `mobile/` | Capacitor 9 y SQLite: la aplicación para iPhone y iPad, con las mismas pantallas y reglas |
| `scripts/` | Copias de seguridad y combinación de avances |
| Despliegue | Docker Compose, y Nginx en producción |

Lo que haces en el ordenador se guarda en PostgreSQL, en un volumen de Docker; lo del iPhone y el iPad, dentro de su aplicación. Los detalles están en
[Where the data lives](docs/ARCHITECTURE.md#where-the-data-lives).

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): cómo funciona y por qué (en inglés)
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): diseño para publicarla en internet, aparcado porque se usa en local (en inglés)
- [docs/GENERATION.md](docs/GENERATION.md): preguntas generadas a partir de tus temas: cómo funciona, límites y qué falta (en inglés)
- [docs/MEJORAS.md](docs/MEJORAS.md): plan de mejoras, con lo hecho y lo aplazado
- [docs/PLAN-ESTUDIO.md](docs/PLAN-ESTUDIO.md): plan del iPad, las tarjetas y lo que viene después
- [docs/PLAN-IOS.md](docs/PLAN-IOS.md): cómo se llevó al iPhone, con sus decisiones y riesgos
- [docs/PLAN.md](docs/PLAN.md): fases, decisiones y puntos contrastados con las bases oficiales (en inglés)
- [docs/EXAMENES.md](docs/EXAMENES.md): exámenes oficiales anteriores para practicar, por tema
- [docs/FUENTES.md](docs/FUENTES.md): fuente de cada pregunta de muestra y de los resúmenes
- [AGENTS.md](AGENTS.md): convenciones para personas y agentes de programación (en inglés)

## Primeros pasos

Necesitas Docker con una versión reciente de Compose (probado con la 5.5).

```bash
cp .env.example .env
```

Edita `.env`: rellena `POSTGRES_PASSWORD` (y pon el mismo valor dentro de `DATABASE_URL`), `ADMIN_EMAIL` y
`ADMIN_PASSWORD`. `openssl rand -hex 24` genera una contraseña adecuada. El administrador se crea la primera vez que
arranca la aplicación.

No hay inicio de sesión: con `APP_USER=owner`, el valor de `.env.example`, la aplicación se abre con ese administrador.
Déjalo vacío para que pida correo y contraseña.

## Desarrollo

### Todo en Docker

```bash
docker compose up --build --watch
```

Abre <http://localhost:4200>. La API está en <http://localhost:3000/api>. Los cambios en `src/` se recargan solos; los de
dependencias o del esquema de Prisma reconstruyen la imagen.

### Usuario de pruebas

Para probar cosas sin tocar tu progreso, arranca la aplicación con el usuario de pruebas. Una franja en la parte superior
te lo recuerda:

```bash
APP_USER=test docker compose up -d --build
```

Para volver a tu usuario, arráncala como siempre:

```bash
docker compose up -d
```

El usuario de pruebas tiene sus propias respuestas, repasos y fecha de examen, pero **el banco de preguntas es común**: si
editas o importas una pregunta con él, también cambia para ti.

### API y cliente en tu equipo

Necesitas Node.js 24.15 o posterior. No lo uses a la vez que la opción anterior: ambas ocupan los puertos 3000 y 4200.

```bash
docker compose up -d db
```

```bash
cd backend && npm ci && npm run db:generate && npm run db:deploy && npm run build && npm run db:seed && npm run start:dev
```

En otra terminal:

```bash
cd frontend && npm ci && npm start
```

### Pruebas

| Comando | Dónde | Qué comprueba |
| --- | --- | --- |
| `npm test` | `backend` | Puntuación, mezcla, elección de preguntas, repaso espaciado, plan de hoy, validación al importar y temas flojos. No necesita base de datos |
| `npm run test:e2e` | `backend` | La API completa con PostgreSQL. Necesita `docker compose up -d db` |
| `npm run test:browser` | `backend` | Un día de estudio en Chrome, a tamaño de móvil. Necesita la base de datos, Chrome y el frontend compilado |
| `npm run lint`, `npm run typecheck` | `backend` | Comprobaciones estáticas |
| `npm test` | `frontend` | Lógica y páginas del cliente |
| `npm run build` | ambos | Compilación de producción |

Las pruebas de integración y las de navegador crean una base de datos temporal, `oposita_test_<aleatorio>`, y la borran al
terminar. Nunca tocan tus datos de desarrollo.

### Cambiar el modelo de datos

Edita `backend/prisma/schema.prisma` y, con la base de datos en marcha:

```bash
cd backend && npm run db:migrate -- --name describe_el_cambio && npm run db:generate
```

Incluye en el commit la carpeta nueva de `prisma/migrations`. Producción la aplica en el siguiente despliegue.

## Producción

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

Arranca PostgreSQL, aplica las migraciones, crea el contenido inicial si falta y levanta la API y Nginx. Siempre pide
iniciar sesión. Solo se publica Nginx, en `HTTP_PORT` (8080 por defecto). Para desplegar una versión nueva, ejecuta el mismo
comando.

### HTTPS

**Para instalar la aplicación en un móvil necesitas HTTPS.** Los navegadores solo permiten service workers con HTTPS o en
`localhost`, y la cookie de sesión solo se marca como `Secure` cuando la visita va cifrada. Hay dos formas:

- **Otro proxy delante** (Caddy, Traefik, un túnel de Cloudflare): reenvía a `HTTP_PORT` y asegúrate de que el proxy manda
  `X-Forwarded-Proto: https`. Cierra `HTTP_PORT` al exterior en el cortafuegos. Todas las visitas comparten entonces la
  dirección de ese proxy y, con ella, el límite de 10 intentos de inicio de sesión por minuto.
- **Tu propio certificado:** pon `fullchain.pem` y `privkey.pem` en `TLS_CERTS_DIR`, define `HTTP_PORT=80` y ejecuta:

  ```bash
  docker compose -f docker-compose.prod.yml -f docker-compose.tls.yml up -d --build
  ```

  Reinicia `web` después de renovar el certificado. Aquí nada lo renueva por ti.

### Instalar la web en el móvil

- **Android** (Chrome): menú, *Instalar aplicación*.
- **iPhone** (Safari): botón de compartir, *Añadir a pantalla de inicio*.

Se abre sin conexión, pero para responder preguntas hace falta. Para estudiar sin conexión en un iPhone o un
iPad, usa la aplicación de abajo.

### Aplicación para iPhone y iPad

Funciona sin conexión y sin el Mac, con las preguntas y el progreso que cargues desde la carpeta *Oposita iPhone* de
iCloud Drive.

1. En iCloud Drive, crea la carpeta *Oposita iPhone*. El Mac deja en ella tus preguntas con la tarea de las
   [copias de seguridad](#copias-de-seguridad).
2. En [SideInstaller](https://sideinstaller.net/), abre *Herramientas → Fuentes*, añade
   `https://ismaelp19.github.io/oposita/source.json` e instala Oposita. La misma fuente sirve en SideStore.
3. Al abrirla por primera vez, elige esa carpeta y la copia con la que empiezas.

En el iPad se instala igual, con la misma carpeta.

Las versiones nuevas aparecen en esa misma pantalla. Si la tenías instalada con SideStore, usa el mismo Apple ID: se
instala encima y conserva tus datos. Con otro quedaría como una aplicación aparte. No borres la aplicación para actualizarla: se perdería lo que aún no esté en
la copia de iCloud.

Para generar una versión hacen falta Xcode 27 y `gh` con la sesión iniciada:

```bash
npm run check --prefix mobile
```

Genera la aplicación y comprueba que no lleva ninguna de tus preguntas, sin publicar nada. Para publicarla, con todo
subido a GitHub y el repositorio público:

```bash
npm run publish --prefix mobile
```

La ficha que se ve al instalarla sale de `mobile/source.mjs`; sus capturas, de `mobile/screenshots`; y las novedades de cada
versión, de `mobile/notes.mjs`, sin las que no se publica.

El número de versión sube solo. Para cambiar el primero o el segundo, edita `version` en `mobile/package.json`.

#### Combinar los dispositivos

El iPhone y el iPad suman al abrirse lo del Mac y lo del otro. El Mac suma lo de los dos con la tarea de las
[copias de seguridad](#copias-de-seguridad), si está encendido con Oposita abierto, o a mano en *Ajustes → Combinar con el
iPhone y el iPad*.

- Pasan los tests cerrados, los repasos, las respuestas de las tarjetas, las favoritas y la fecha de examen. Un test a medias sigue donde lo empezaste.
- Las preguntas y las tarjetas van siempre del Mac al iPhone y al iPad. Las preguntas se consultan allí en *Ajustes → Banco de preguntas*.
- Al pulsar «Está mal», el aviso pasa al Mac: *Banco de preguntas → oposición → Preguntas* o *Tarjetas → Revisar*. Al
  corregirla, quitarla o descartar el aviso, se cierra en todos.
- **Borrar tu progreso en uno lo borra también en los demás.**
- Restaurar una copia no quita lo que tengan los otros dispositivos: volverá al combinar.
- Antes de cambiar nada se guarda lo que había: en el Mac, en `backups/merges/`; en los demás, en la carpeta de iCloud.

### Copias de seguridad

En un Mac, instala una tarea que guarda una copia al día, aquí y en iCloud Drive:

```bash
scripts/install-daily-backup.sh
```

Necesita Xcode o sus herramientas (`xcode-select --install`), porque crea una aplicación pequeña, *Oposita copias*, que
ejecuta la tarea. La primera vez, macOS pide permiso para que acceda a iCloud Drive: acéptalo, o el Mac no podrá sumar lo
que estudies en el iPhone y el iPad. Si mueves el proyecto de carpeta, vuelve a ejecutarlo.

Para usar un disco externo en lugar de iCloud, pásale otra carpeta como argumento. Cada copia contiene la base de datos y
`private/`, pero no `.env`. Se conservan las últimas 14 diarias y 8 semanales. Si Docker está apagado, lo intenta de nuevo
a los 15 minutos, y avisa tras tres días sin copia. El registro está en `backups/daily.log`. Copia la base de datos de desarrollo.

Para comprobar que la última copia se puede restaurar, sin tocar los datos actuales:

```bash
scripts/check-backup.sh
```

Para guardar una sola copia en `backups/`:

```bash
scripts/backup.sh docker-compose.prod.yml
```

Sin el argumento, copia la base de datos de desarrollo.

Para restaurarla, lo que **sustituye los datos actuales**:

```bash
docker compose -f docker-compose.prod.yml exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' < backups/oposita-2026-12-25.dump
```

Las copias diarias son archivos `.tar.gz`: extrae antes `oposita.dump` con `tar -xzf`.

#### Copia en JSON

*Ajustes → Copia de tus datos* descarga un archivo con el banco de preguntas y tu progreso, y lo restaura en esta u otra
instalación. No lleva correos, contraseñas ni el material subido a los temas, así que no sustituye a la copia diaria.
Al restaurar:

- Tu progreso pasa a ser el de la copia. El de otros usuarios no cambia.
- Las preguntas de la copia se añaden o se actualizan. Las que no estén en ella se conservan.
- Antes se descarga una copia de lo que hay.

La tarea de las copias diarias también guarda este archivo, cada 15 minutos y solo si algo ha cambiado, en la carpeta
*Oposita iPhone* de iCloud Drive, si existe. Es siempre el progreso de `ADMIN_EMAIL`, no el del usuario de pruebas.

## Preguntas a partir de tus temas

*Banco de preguntas → oposición → Temas → Subir material*. Sube un archivo PDF, Word (.docx), Markdown o de texto, revisa el
texto y pide preguntas. Las escribe un programa que funciona fuera de Docker y usa la suscripción de Codex de tu ordenador,
sin claves API. El texto del tema se envía a OpenAI.

Necesitas Node.js 22 o posterior y [Codex CLI](https://developers.openai.com/codex/cli), con la sesión iniciada mediante
`codex login`. Define `GENERATOR_TOKEN` en `.env` (`openssl rand -hex 32`) y reinicia la API. Después, cuando quieras
preguntas:

```bash
npm start --prefix generator
```

Déjalo abierto mientras trabaja; se cierra con Ctrl+C, y lo pendiente espera a la próxima vez. Una pregunta se descarta si
su cita no está en el texto, si una segunda lectura, sin ver la solución, no llega a la misma respuesta, o si la opción
correcta es mucho más larga que las demás. Eso no demuestra que sea correcta: comprueba las que te parezcan raras y
retíralas del banco desde la explicación.

Más información en [docs/GENERATION.md](docs/GENERATION.md).

## Importar preguntas

*Banco de preguntas → oposición → Importar*. El archivo es un JSON de hasta 5 MB y 5000 preguntas:

```json
{
  "schemaVersion": 1,
  "oppositionSlug": "mairena-informatica-2026",
  "questions": [
    {
      "externalId": "MAI-2026-T17-0001",
      "topicNumber": 17,
      "type": "theoretical",
      "difficulty": "medium",
      "statement": "¿Qué nivel RAID utiliza paridad distribuida?",
      "options": ["RAID 0", "RAID 1", "RAID 5"],
      "correctOptionIndex": 2,
      "explanation": "RAID 5 reparte los datos y la paridad entre los discos.\n\nPor qué no las otras:\n- «RAID 0»: reparte los datos, sin paridad.\n- «RAID 1»: duplica los datos en espejo, sin paridad.",
      "source": null,
      "reference": null,
      "tags": ["RAID", "almacenamiento"],
      "shuffleOptions": true
    }
  ]
}
```

| Campo | Notas |
| --- | --- |
| `externalId` | Obligatorio, único en la oposición, de 3 a 64 caracteres. **No lo reutilices ni lo cambies nunca**: al importar de nuevo el mismo, la pregunta se actualiza y conserva sus estadísticas |
| `type` | `theoretical` (teórica) o `practical` (práctica) |
| `difficulty` | `easy` (fácil), `medium` (media) o `hard` (difícil) |
| `options` | Tantas como defina la oposición (3 en Mairena) |
| `correctOptionIndex` | Se cuenta desde **0** |
| `source`, `reference`, `explanation`, `tags` | Opcionales |
| `caseName`, `casePosition` | Opcionales, siempre juntos. Las preguntas con el mismo `caseName` forman un supuesto práctico, que se hace entero en *Practicar → Supuestos*; `casePosition` es su orden, desde **1** |
| `shuffleOptions` | `false` si una opción menciona a otras por su posición («A y B son correctas»). Por defecto, `true` |

Una etiqueta con el nombre de un punto del tema, como `DAS` o `metadatos`, cuenta la pregunta para ese punto en
*Banco de preguntas → oposición → Cobertura*, que muestra los puntos sin preguntas. Los puntos salen de la descripción del
tema.

Antes de guardar nada ves una vista previa con las preguntas nuevas, actualizadas, sin cambios, duplicadas y no válidas.

Las 201 preguntas de muestra llevan la etiqueta `muestra` e identificadores que empiezan por `SAMPLE-`. Las escribió y
contrastó una IA con las fuentes de [docs/FUENTES.md](docs/FUENTES.md); ningún especialista las ha revisado. Sustitúyelas
por tu propio banco: con `SEED_SAMPLE_QUESTIONS=false` no se cargan al crear la oposición.

### Tarjetas

*Banco de preguntas → oposición → Tarjetas → Importar*. Si hay algún error, no se guarda ninguna:

```json
{
  "schemaVersion": 1,
  "oppositionSlug": "mairena-informatica-2026",
  "cards": [
    {
      "externalId": "DATO-REDES-001",
      "topicNumber": 8,
      "front": "¿Qué puerto usa HTTPS?",
      "back": "443/TCP",
      "source": "IANA, registro de puertos"
    }
  ]
}
```

`source` es opcional. `externalId` funciona como en las preguntas: al importar el mismo, la tarjeta se actualiza y conserva
tus respuestas. La aplicación se publica sin ninguna.

Guarda los exámenes importados en `private/`, que Git ignora: son para estudio personal, no para redistribuirlos. Una base
de datos nueva no los incluye, así que tendrás que volver a importarlos desde ahí.

## Configuración

Todas las variables están explicadas en [.env.example](.env.example). No se puede recuperar la contraseña por correo: si usas
el inicio de sesión, cámbiala en *Ajustes* con la sesión abierta.
