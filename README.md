# Oposita

Web app (PWA) to prepare multiple-choice exams for Spanish public-service positions. It works like a driving-school
test app: practise by topic, take random tests, sit full mock exams, review your mistakes and see where you are weak.

The first opposition included is **Técnico Informático, Ayuntamiento de Mairena del Alcor (2026)**: its 38 official
topics, its exam format (40 theoretical + 10 practical questions, a wrong answer subtracts a third) and 50 **sample
questions**, enough to try every feature. You can create more oppositions from the app.

The interface is in Spanish. Code and technical documentation are in English.

| Part | Technology |
| --- | --- |
| `frontend/` | Angular 22, TypeScript, Tailwind CSS 4, service worker |
| `backend/` | NestJS 12, Prisma 7, PostgreSQL 18 |
| Delivery | Docker Compose, Nginx |

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how it works and why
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

## Development

### Everything in Docker

```bash
docker compose up --build --watch
```

Open <http://localhost:4200>. The API is at <http://localhost:3000/api>. Changes under `src/` reload on their own;
changes to dependencies or to the Prisma schema rebuild the image.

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
| `npm test` | `backend` | Scoring, shuffling, progress, import validation, weak topics. No database needed |
| `npm run test:e2e` | `backend` | The whole API against PostgreSQL. Needs `docker compose up -d db` |
| `npm run lint`, `npm run typecheck` | `backend` | Static checks |
| `npm test` | `frontend` | Client logic |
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
Nginx. Only Nginx is published, on `HTTP_PORT` (8080 by default). Run the same command to deploy a new version.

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

There are no automatic backups. To make one:

```bash
mkdir -p backups && docker compose -f docker-compose.prod.yml exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > "backups/oposita-$(date +%F).dump"
```

To restore it, which **replaces the current data**:

```bash
docker compose -f docker-compose.prod.yml exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' < backups/oposita-2026-12-25.dump
```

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

You see a preview before anything is saved: new, updated, unchanged, duplicated and invalid questions.

The 50 sample questions carry the tag `muestra` and identifiers that start with `SAMPLE-`. They were written and checked by an AI
against the sources in [docs/FUENTES.md](docs/FUENTES.md); no specialist has reviewed them. Replace them with your own
bank; `SEED_SAMPLE_QUESTIONS=false` leaves them out when the opposition is first created.

Keep imported exam papers in `private/`, which Git ignores: they are for personal study, not for redistribution. A new
database does not include them, so import them again from there.

## Configuration

Every variable is described in [.env.example](.env.example). There is no password recovery by email: change your
password in *Ajustes* while you are signed in.
