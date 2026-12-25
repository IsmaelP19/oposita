# Technical plan

The repository started empty, so there was no legacy code to integrate. This plan records the phases of the MVP and
the decisions behind them. For how the finished system works, see [ARCHITECTURE.md](ARCHITECTURE.md).

## Phases

| Phase | Scope | Done when |
| --- | --- | --- |
| 1. Domain core | Prisma schema, migrations, pure functions for scoring, shuffling, progress and import validation | Unit tests pass without a database |
| 2. API | Auth, study catalogue, test sessions, statistics, administration, import | Integration tests pass against a real PostgreSQL |
| 3. Seed | Mairena 2026 opposition, 38 official topics, exam format, sample questions | A full 40 + 10 mock exam can be generated from a clean database |
| 4. Web client | App shell, study flows, results, statistics, administration, PWA | Every MVP flow works at mobile and desktop widths, light and dark |
| 5. Delivery | Docker images, Compose for development and production, Nginx, documentation | `docker compose up` yields a working app from a clean checkout |

## Key decisions

- **One opposition is data, not code.** Exam length, parts, points, penalty, pass mark, duration and number of options
  live in the database. The code never mentions Mairena outside the seed.
- **Sessions snapshot their questions.** A `TestSessionQuestion` stores the statement, the options in the order shown,
  the answer key and the explanation. Editing or deleting a question cannot alter past results.
- **The server owns correction.** The answer key is sent only after a question is answered (practice) or after the exam
  is submitted (mock exam). Scores are never computed in the browser.
- **Cookie sessions, not JWT.** The client and API share an origin, so an opaque token in an `HttpOnly`,
  `SameSite=Strict` cookie is simpler and can be revoked.
- **Import is a two-step, stateless operation.** Preview and commit run the same validation. The file is resent on
  commit, so no draft is stored on the server.

## Points checked against the official rules (BOP-SE-2026-244009)

- **Topic titles.** The seed uses the wording of Annex II, which differs from the initial brief in several topics
  (for example topic 15, "Virtualización de puestos de usuario").
- **Duration.** The rules leave it to the examining board. The exam is seeded without a time limit; set one in the
  administration area once it is announced.
- **Weight of each part.** The rules say the mark is the sum of both parts, with a maximum of 10, but do not state what
  each part is worth. The seed assumes all 50 questions weigh the same (0.2 points). Points are configurable per part.
- **Pass mark.** 5 out of 10. The board may lower it, so it is configurable.
- **Reserve questions.** The rules mention them without giving a number. They are not modelled in the MVP.

## Out of scope for the MVP

AI features, payments, advanced gamification, social features, offline answering, email-based password recovery, and
sharing one question between several oppositions.
