# Oposita

Web app (PWA) to prepare multiple-choice exams for Spanish public-service positions. It works like a driving-school
test app: practise by topic, take random tests, sit full mock exams, review each question when it is due
and see where you are weak.

The first opposition included is **Técnico Informático, Ayuntamiento de Mairena del Alcor (2026)**: its 38 official
topics, its exam format (40 theoretical + 10 practical questions, a wrong answer subtracts a third) and 201 **sample
questions**, enough to try every feature. You can create more oppositions from the app.

The interface is in Spanish. Code and technical documentation are in English.

| Part | Technology |
| --- | --- |
| `frontend/` | Angular 22, TypeScript, Tailwind CSS 4, service worker |
| `backend/` | NestJS 12, Prisma 7, PostgreSQL 18 |
| `generator/` | Node program that writes questions with Codex, outside Docker |
| Delivery | Docker Compose, Nginx |

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how it works and why
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): design to publish it on the web, set aside: the app is used locally
- [docs/GENERATION.md](docs/GENERATION.md): questions generated from your own topics: how it works, limits and what is pending
- [docs/PLAN.md](docs/PLAN.md): phases, decisions and points checked against the official rules
- [docs/EXAMENES.md](docs/EXAMENES.md): official past exams to practise with, by topic (in Spanish)
- [docs/FUENTES.md](docs/FUENTES.md): source of each sample question (in Spanish)
- [AGENTS.md](AGENTS.md): conventions for people and coding agents

## First steps

You need Docker with a recent version of Compose (tested with 5.5).

```bash
cp .env.example .env
```

Edit `.env`: set `POSTGRES_PASSWORD` (and the same value inside `DATABASE_URL`), `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
`openssl rand -hex 24` generates a suitable password. The administrator is created the first time the app starts.

There is no login: with `APP_USER=owner`, the value in `.env.example`, the app opens as that administrator. Leave it empty
to ask for email and password.

## Development

### Everything in Docker

```bash
docker compose up --build --watch
```

Open <http://localhost:4200>. The API is at <http://localhost:3000/api>. Changes under `src/` reload on their own;
changes to dependencies or to the Prisma schema rebuild the image.

### Test user

To try things without touching your progress, start the app as the test user. A band at the top reminds you of it:

```bash
APP_USER=test docker compose up -d --build
```

To go back to your user, start it as always:

```bash
docker compose up -d
```

The test user has its own answers, reviews and exam date, but **the question bank is shared**: a question edited or
imported as the test user changes for you too.

### API and client on your machine

Needs Node.js 24.15 or later. Do not run it at the same time as the previous option: both use ports 3000 and 4200.

```bash
docker compose up -d db
```

```bash
cd backend && npm ci && npm run db:generate && npm run db:deploy && npm run build && npm run db:seed && npm run start:dev
```

In another terminal:

```bash
cd frontend && npm ci && npm start
```

### Tests

| Command | Where | What it covers |
| --- | --- | --- |
| `npm test` | `backend` | Scoring, shuffling, choice of questions, spaced review, import validation, weak topics. No database needed |
| `npm run test:e2e` | `backend` | The whole API against PostgreSQL. Needs `docker compose up -d db` |
| `npm run lint`, `npm run typecheck` | `backend` | Static checks |
| `npm run test:browser` | `backend` | A day of study in Chrome, at phone size. Needs Chrome and the frontend built |
| `npm test` | `frontend` | Client logic and pages |
| `npm run build` | both | Production build |

Integration tests create a temporary database, `oposita_test_<random>`, and drop it at the end. They never touch your
development data.

### Changing the data model

Edit `backend/prisma/schema.prisma` and, with the database running:

```bash
cd backend && npm run db:migrate -- --name describe_the_change && npm run db:generate
```

Commit the new folder in `prisma/migrations`. Production applies it on the next deployment.

## Production

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

This starts PostgreSQL, applies migrations, creates the initial content if it is missing, and starts the API and
Nginx. It always asks for a login. Only Nginx is published, on `HTTP_PORT` (8080 by default). Run the same command to deploy a new version.

### HTTPS

**You need HTTPS to install the app on a phone.** Browsers only allow service workers on HTTPS or `localhost`, and
the session cookie is only marked as `Secure` when the visit is encrypted. Two ways to get it:

- **Another proxy in front** (Caddy, Traefik, a Cloudflare tunnel): forward to `HTTP_PORT` and make sure the proxy
  sends `X-Forwarded-Proto: https`. Close `HTTP_PORT` to the outside in the firewall. All visitors then share the
  address of that proxy, and so the limit of 10 login attempts per minute.
- **Your own certificate**: put `fullchain.pem` and `privkey.pem` in `TLS_CERTS_DIR`, set `HTTP_PORT=80` and run:

  ```bash
  docker compose -f docker-compose.prod.yml -f docker-compose.tls.yml up -d --build
  ```

  Restart `web` after renewing the certificate. Nothing here renews it for you.

### Installing on a phone

- **Android** (Chrome): menu, *Instalar aplicación*.
- **iPhone** (Safari): share button, *Añadir a pantalla de inicio*.

The app opens without a connection, but answering questions needs one.

### Backups

On a Mac, install a task that keeps one copy a day, here and in iCloud Drive:

```bash
scripts/install-daily-backup.sh
```

Give it another folder as an argument to use an external disk instead. Each copy holds the database and `private/`, not
`.env`. The last 14 daily and 8 weekly copies are kept. If Docker is off it tries again every hour, and warns after three
days without a copy. The log is `backups/daily.log`. It copies the development database.

To check that the latest copy can be restored, without touching the current data:

```bash
scripts/check-backup.sh
```

To save a single copy in `backups/`:

```bash
scripts/backup.sh docker-compose.prod.yml
```

Without the argument, it copies the development database.

To restore it, which **replaces the current data**:

```bash
docker compose -f docker-compose.prod.yml exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' < backups/oposita-2026-12-25.dump
```

The daily copies are `.tar.gz` files: extract `oposita.dump` first with `tar -xzf`.

## Questions from your own topics

*Banco de preguntas → opposition → Temas → Subir material*. Upload a PDF, Word (.docx), Markdown or text file, check the
text, and ask for questions. They are written by a program that runs outside Docker and uses the Codex subscription of your
computer, without API keys. The text of the topic is sent to OpenAI.

You need Node.js 22 or later and [Codex CLI](https://developers.openai.com/codex/cli), signed in with `codex login`. Set
`GENERATOR_TOKEN` in `.env` (`openssl rand -hex 32`) and restart the API. Then, when you want questions:

```bash
npm start --prefix generator
```

Leave it open while it works; Ctrl+C closes it, and what is pending waits for the next time. Each question is discarded
unless its quote is in the text, a second pass, without the answer, reaches the same one, and the right option is not much
longer than the rest. That does not prove that it is right: check the ones that look odd, and
take them out of the bank from the explanation.

More in [docs/GENERATION.md](docs/GENERATION.md).

## Importing questions

*Banco de preguntas → opposition → Importar*. The file is JSON, up to 5 MB and 5,000 questions:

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
      "explanation": "RAID 5 distribuye la información y la paridad entre los discos.",
      "source": null,
      "reference": null,
      "tags": ["RAID", "almacenamiento"],
      "shuffleOptions": true
    }
  ]
}
```

| Field | Notes |
| --- | --- |
| `externalId` | Required, unique in the opposition, 3 to 64 characters. **Never reuse or change it**: importing the same one again updates that question and keeps its statistics |
| `type` | `theoretical` or `practical` |
| `difficulty` | `easy`, `medium` or `hard` |
| `options` | As many as the opposition defines (3 for Mairena) |
| `correctOptionIndex` | Counts from **0** |
| `source`, `reference`, `explanation`, `tags` | Optional |
| `caseName`, `casePosition` | Optional, always together. Questions with the same `caseName` form one practical case, taken whole in *Practicar → Supuestos*; `casePosition` is their order, from **1** |
| `shuffleOptions` | `false` when an option mentions others by position ("A y B son correctas"). `true` by default |

A tag with the name of a point of the topic, such as `DAS` or `metadatos`, counts the question for that point in
*Banco de preguntas → opposition → Cobertura*, which lists the points without questions. The points come from the
description of the topic.

You see a preview before anything is saved: new, updated, unchanged, duplicated and invalid questions.

The 201 sample questions carry the tag `muestra` and identifiers that start with `SAMPLE-`. They were written and checked by an AI
against the sources in [docs/FUENTES.md](docs/FUENTES.md); no specialist has reviewed them. Replace them with your own
bank; `SEED_SAMPLE_QUESTIONS=false` leaves them out when the opposition is first created.

Keep imported exam papers in `private/`, which Git ignores: they are for personal study, not for redistribution. A new
database does not include them, so import them again from there.

## Configuration

Every variable is described in [.env.example](.env.example). There is no password recovery by email: change your
password in *Ajustes* while you are signed in.
