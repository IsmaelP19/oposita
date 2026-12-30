# AGENTS.md

Oposita is a PWA to prepare multiple-choice exams for Spanish public-service positions. Angular client, NestJS API,
PostgreSQL, and a generator that writes questions with Codex outside Docker. Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing how something works.

## Language

- Code, identifiers, comments, commits and technical docs: English. `README.md` is in Spanish.
- Everything the user reads, API error messages included: Spanish, informal "tú", short and concrete.

## Commands

Use Node 24.15 or later. The database comes from `docker compose up -d db`.

| Where | Command |
| --- | --- |
| `backend` | `npm run start:dev`, `npm test`, `npm run test:e2e`, `npm run lint`, `npm run typecheck`, `npm run build` |
| `backend` | `npm run test:browser`, with `frontend` built: the app in Chrome |
| `backend` | `npm run db:generate` after changing the schema or on a fresh clone |
| `frontend` | `npm start`, `npm test`, `npm run build` |
| `frontend` | `npm run build -- --configuration mobile`, the pages of the iPhone and iPad app with its engine |
| `generator` | `npm start`, `npm test`. No dependencies |

GitHub runs the same checks on every push to `main` (`.github/workflows/checks.yml`).

Before finishing a change, run the tests, `lint`, `typecheck` and `build` of the side you touched. Run `test:e2e` too
if you touched the API.

## Rules that protect the data

- **Never send the answer key early.** `correctIndex` and `explanation` leave the API only after the question is
  corrected, or after the exam is submitted. `session-view.ts` is the only place that builds that response. Other
  routes expose answers to administrators only.
- **Sessions are self-contained.** Read past results from `TestSessionQuestion`, never from `Question`.
- **Correct on the server.** Exam marks come from `scoreExam` in `backend/src/exams/scoring.ts` and nowhere else.
- **Two engines, one behaviour.** The iPhone and iPad app studies with `backend/src/local`, which imports nothing from Nest, Prisma
  or Node. If you change a study query, a validation or a response, change both and run `test:e2e`. Its migrations are not
  edited once they are published either.
- **Removing is also a change.** What the user removes from their progress has to be noted, or it comes back when the
  devices are merged. A new field of the progress goes in `copy-format.ts`, both engines and `copy/merge.ts`.
- **The bank only changes on the Mac.** The iPhone and the iPad read it (`frontend/src/mobile/bank.page.ts`) and send
  reports of wrong questions and cards with the progress. Saving, retiring or dismissing resolves the reports; they are kept
  as resolved, so that the devices do not send them again.
- **Do not trust the model.** Generated questions enter the bank only through `reviewQuestions` in
  `backend/src/generation/review.ts`. No API keys: the generator uses the subscription of the computer.
- **An explanation covers every option:** why the right one is right and, under «Por qué no las otras:», one line for each
  wrong one. It names them by their text, never by letter or position, because the options are shuffled.
- **Cards keep every answer, not a state.** `backend/src/cards/cards.ts` replays them to know when each card is due, so
  merging is a union. They never count for marks, weak topics or the progress of the questions.
- **`externalId` is identity.** Imports update by it. Do not regenerate or reuse it.
- **No opposition in the code.** Numbers such as 40, 10, 3 or 1/3 are data. Mairena appears only in `seed` and
  `seed-data`.
- **Filter by user.** Every query on sessions, progress or bookmarks takes the user from the guard (`@CurrentUser()`),
  never from the request.
- **Try things as the test user.** `APP_USER=test docker compose up -d --build`, never as the owner, whose progress is
  real. Then start it again without the variable. The question bank is shared by both.
- **No login only on this computer.** Do not pass `APP_USER` in `docker-compose.prod.yml` nor publish the development
  ports outside `127.0.0.1`.
- **Do not edit an applied migration.** Add another one.
- **Do not run `prisma migrate reset`** or delete volumes without the owner's explicit consent.
- **Pictures of the store are public.** Take `mobile/screenshots` with the sample questions and made-up cards, never with
  the owner's bank. Each version needs its notes in `mobile/notes.mjs`.
- **Do not commit `.env`**, certificates or dumps.

## Backend conventions

- ES modules: relative imports end in `.js`. Use `import type` for types in decorated signatures.
- One folder per domain. Controllers only translate HTTP; services hold the logic; rules that need no database are
  pure functions with a `.spec.ts` next to them.
- Routes require a session by default. Open one with `@Public()`; restrict it to administrators with `@AdminOnly()`.
- Every input has a DTO with `class-validator`. Unknown fields are rejected.
- Throw `AppError` with a stable code and a Spanish message.
- Changes to answers or to a finished session run inside `withUserLock`, which prevents double submissions.
- Prisma stays on version 7: version 8 had no matching `@prisma/client` when this was written.

## Frontend conventions

- Standalone components, `OnPush`, signals, `httpResource` for reads. No state library.
- `core/` holds services and models, `shared/` reusable components, `features/` one folder per area, loaded lazily.
- Colours come from the tokens in `styles.css`, which cover light and dark. Do not use raw Tailwind colours.
- Give every grid a base column (`grid-cols-1`). Without it, long text makes the page overflow on phones.
- Every screen handles loading, error and empty states (`shared/states.ts`).
- Touch targets of at least 44 px, visible focus, a label on every control, and never colour alone to convey a state.
- No inline scripts or external resources: the Content Security Policy in `frontend/nginx/site.inc` blocks them.

## Limits that must match

| Limit | Places |
| --- | --- |
| Size of an import | `MAX_FILE_BYTES` (`import.page.ts`), JSON limit (`app.setup.ts`), `client_max_body_size` (`site.inc`) |
| Size of study material | `MAX_FILE_BYTES` (`material.page.ts`), `MAX_UPLOAD_BYTES` (`read-body.ts`), nested `client_max_body_size` (`site.inc`) |
| Generated questions | Schemas in `generator/prompts.mjs`, `generation.dto.ts` |
| Import of cards | `CARD_LIMITS` (`card-import.ts`), the form and the example in `admin/cards.page.ts`, `README.md` |
| Import format | `import-validation.ts`, the example in `import.page.ts`, `README.md` |

## Out of scope for now

The free local model for the generator, text recognition, other AI features, payments, advanced gamification and social features. Do not add filler questions.
