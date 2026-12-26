# Architecture

```mermaid
flowchart LR
  Browser["Browser or installed PWA"] --> Nginx
  Nginx -->|"static files"| Client["Angular build"]
  Nginx -->|"/api"| API["NestJS API"]
  API --> DB[("PostgreSQL")]
  Generator["Generator, outside Docker"] -->|"jobs and questions"| API
  Generator --> Codex["Codex CLI"]
  Migrate["migrate job"] -->|"migrations and seed"| DB
```

Client and API share one origin, so there is no CORS and the session cookie can be `SameSite=Strict`. In development
the Angular server plays the part of Nginx and proxies `/api`.

## Data model

```mermaid
erDiagram
  Opposition ||--o{ Topic : has
  Opposition ||--o{ Question : has
  Opposition ||--o{ ExamConfiguration : has
  ExamConfiguration ||--|{ ExamSection : "is made of"
  Topic ||--o{ Question : groups
  Topic ||--o{ TopicDocument : "is studied with"
  TopicDocument ||--o{ GenerationJob : "is split into"
  TopicDocument |o--o{ Question : "gave rise to"
  Question ||--|{ AnswerOption : offers
  User ||--o{ AuthSession : "signs in with"
  User ||--o{ TestSession : takes
  TestSession ||--|{ TestSessionQuestion : contains
  Question |o--o{ TestSessionQuestion : "was copied to"
  User ||--o{ UserQuestionProgress : accumulates
  Question ||--o{ UserQuestionProgress : about
  User ||--o{ Bookmark : saves
  Question ||--o{ Bookmark : about
```

[schema.prisma](../backend/prisma/schema.prisma) documents each field. Compared with the initial brief it adds
`AuthSession`, for logins that can be revoked, and `ExamSection`, so that an exam can have any number of parts.

## A test, from start to end

1. **Create.** `question-picker.ts` draws the questions. A practical case (`CASE`) is the exception: it brings every
   active question with that `caseName`, ordered by `casePosition`. The session copies statement, options in the order shown,
   answer key, explanation and topic. An exam also copies its rules. Later edits to the bank or to the exam cannot
   change this session.
2. **Shuffle.** Options are shuffled together with the mark of which one is right, and the index is stored after the
   shuffle. Questions with `shuffleOptions: false` keep their order.
3. **Answer.** In practice, each answer is final and the response brings the correction. In an exam, answers can be
   changed or cleared and the response reveals nothing.
4. **Finish.** The server corrects the exam and updates the progress of each question. Repeating the request returns
   the same result. An exam past its deadline is submitted with what was answered: when the client's clock runs out,
   or the next time the server looks at the session. Answers are accepted up to 5 seconds late to allow for the
   network.

Answers and submissions of one user run one at a time, through a PostgreSQL advisory lock.

### Exam mark

```text
mark = max(0, (points of right answers - points of wrong answers × penalty) / total points × maximum mark)
```

Blanks add and subtract nothing. The zero floor applies to the whole exam, not to each part. The mark is shown with two
decimals, but the exact value decides whether it is a pass.

Example with the Mairena rules: 30 right, 9 wrong and 11 blank give (30 − 3) / 50 × 10 = **5.40**.

### Progress of a question

| Status | When |
| --- | --- |
| New | Never answered. Leaving it blank does not count as answering |
| Correct | Every answer so far was right, but the streak is still short |
| Failed | It was failed and has not yet been answered right `CONSOLIDATION_STREAK` times in a row |
| Consolidated | It reached that streak |

A new mistake sends any question back to *Failed* and resets the streak.

## Import

Preview and commit send the same file and run the same steps: `import-validation.ts` checks the format,
`import-plan.ts` compares it with the bank. Nothing is stored in between, and the commit is one transaction.

- Same `externalId`: updates the question, or leaves it alone if nothing changed.
- Different `externalId`, same content: duplicate, not imported. Content is compared by a hash of the normalised
  statement and options.
- Invalid questions block the import unless the administrator chooses to discard them.

## Generated questions

The API converts the uploaded files (`documents/`), splits them into jobs and reviews what comes back (`generation/`). The
program in `generator/` only calls Codex. Details in [GENERATION.md](GENERATION.md).

## Security

- Passwords use scrypt with a salt for each user.
- The cookie holds a random token; the database only stores its SHA-256. It is `HttpOnly`, `SameSite=Strict`, and
  `Secure` over HTTPS.
- Sign-in, registration and password changes are limited to 10 attempts a minute for each address.
- Registration is closed unless `ALLOW_REGISTRATION=true`.
- Only Nginx is published. The API runs as an unprivileged user, without the Prisma CLI.
- `/api/generator` does not accept the session cookie, only `GENERATOR_TOKEN`. Without that variable it is closed.
- `trust proxy` is 1: the API trusts only Nginx for the visitor's address.

## PWA

The Angular service worker stores the app itself, not the API responses. The app opens offline and says that it needs a
connection. If the network fails in the middle of an exam, answers wait in the open page and are sent again; closing the
page before that loses them.

Files with a hash in their name are cached for a year. The rest are revalidated on each load, which is how the installed
app finds out about new versions.

## Known limits

- One API instance is assumed: the sign-in limit and the state of the generator are kept in memory.
- `backend/package.json` overrides two dependencies of the Prisma 7 CLI, `effect` and `mysql2`, with patched versions.
  Remove the overrides when Prisma updates them.
- Daily backups only exist on macOS, for the development database. No password recovery by email or certificate renewal.
