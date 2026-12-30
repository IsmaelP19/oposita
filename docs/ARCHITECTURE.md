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
  User ||--o{ ExamDate : "prepares for"
  Opposition ||--o{ ExamDate : "is examined on"
  Question ||--o{ Bookmark : about
  Topic ||--o{ Card : groups
  Card ||--o{ CardAnswer : about
  User ||--o{ CardAnswer : gives
  User ||--o{ CardReport : sends
  Card ||--o{ CardReport : about
```

[schema.prisma](../backend/prisma/schema.prisma) documents each field. Compared with the initial brief it adds
`AuthSession`, for logins that can be revoked, and `ExamSection`, so that an exam can have any number of parts.

## Where the data lives

| Data | Place | In Git | In the daily copy |
| --- | --- | --- | --- |
| Questions, topics, answers, progress, users, Markdown of uploaded files | PostgreSQL, volume `oposita-dev_db-data` | No | Yes |
| Original PDF or Word files | Nowhere: only their text is kept | No | No |
| Sample questions, syllabus and summaries | `backend/seed-data/`, loaded once by the seed | Yes | Yes, once loaded |
| Questions from official exams, as JSON | `private/` | No | Yes |
| Passwords and tokens | `.env` | No | **No** |
| Light or dark theme | `localStorage` of the browser | No | No |
| The app itself, to open offline | Service worker cache, production build only | No | No |

- The volume belongs to Docker and outlives the containers: `docker compose down` keeps it and `docker compose down -v`
  **deletes it**.
- Development and production use different volumes, `oposita-dev_db-data` and `oposita_db-data`. They share nothing.
- `scripts/backup-daily.sh` runs `pg_dump`, packs it with `private/` and writes it to `backups/` and to iCloud Drive,
  *Oposita copias*. A macOS task tries every 15 minutes, but there is one copy a day: what is done after it waits until the next
  day. The copies are not encrypted by Oposita.
- The same task writes `oposita-mac.json` to *Oposita iPhone* in iCloud Drive, if that folder exists, whenever the content
  changes. It runs `dist/copy/main.js` in the API container, always for `ADMIN_EMAIL`. Before that,
  `main.js merge` joins `oposita-iphone.json` and `oposita-ipad.json`, each one only if it changed. What there was goes to `backups/merges/`, 14 at most.
- launchd starts the task through a small app, `scripts/backup-helper`, installed in `~/Library/Application Support/Oposita`.
  macOS does not let a script started by launchd read files that another device left in iCloud Drive, and an app can have
  its own permission. Building it again loses the permission, so it is only built if it changed. To test the task, start
  it with `launchctl kickstart gui/$(id -u)/com.oposita.backup`: from a terminal it has other permissions.

## Copy as JSON

`copy-format.ts` defines the file and checks it whole before anything is written. It depends only on `common/domain.ts`, because the
iPhone and the iPad use the same source. A change that an older version could not read needs a new `COPY_VERSION`.

- `GET /api/copy` and `POST /api/copy` are for administrators: the file has the answer key.
- Things keep their ids. A new installation gives other ids to the same bank, so restoring also matches oppositions by
  slug, topics by number, exams by name and questions by external id, and translates the references.
- The progress of the user is replaced, in one transaction with the user lock. The bank is only added to or updated.
- Study material is not included, so restored questions lose the link to the document but keep its page and source.

## Merging the devices

`copy/merge.ts` joins two progresses. The Mac, the iPhone and the iPad run it with the files of the others, so the result cannot depend on who
does it, in which order or how many times. `merge.spec.ts` checks it with random days of study on two engines.

- **Tests** are the same if they started at the same instant with the same mode: ids may change when a copy is restored.
  One in progress is not taken, but its answers count for the reviews.
- **Notes of an answer.** If both have the same test, the confidence is taken from whichever has it, and the reason of a
  mistake from the last change (`mistakeReasonAt`, also set when it is removed). A device with an older version drops
  both, and gets them back when it is updated.
- **Reviews.** Each answer of the tests is an event. If one side knows all the events of a question, its review is taken.
  If not, `recordAnswer` is run again with all of them in order.
- **Cards.** Every answer is kept (`CardAnswer`) and joining them is a union, so there is no state to reconcile.
- **What was removed is written down**, or it would come back: `ProgressState` has the last reset and when the exam date
  was removed, and `RemovedBookmark` the bookmarks. The last change wins. A reset discards what finished before it.
- **Reports** of wrong questions and cards (`QuestionReport`, `CardReport`) also take the last change. Correcting, retiring or dismissing the
  question on the Mac marks them as resolved instead of deleting them, so the other devices do not bring them back.
- Restoring a copy from before a reset undoes it: it writes a later reset with the previous limit, which the other
  device obeys.
- `POST /api/copy/merge` does it on the server, which writes only the differences and never touches the bank, and in the
  engine, which also takes the bank of the Mac. There, `?preview=true` says what would change without writing.
- If nothing changes, nothing is written. So the two files stop changing once both have the same.
- `reset`, `examDateRemovedAt`, `removedBookmarks`, `reports`, `cards`, `cardAnswers` and `cardReports` are optional when
  reading, for the copies made before they existed. An older version ignores the ones it does not know.

## Study engine of the iPhone and the iPad

The app for the iPhone and the iPad shows the same pages without a server. `frontend/src/mobile/local-api.ts` intercepts their requests to
`/api/` and `backend/src/local/engine.ts` answers them from a SQLite database inside the app.

```mermaid
flowchart LR
  Pages["Angular pages"] -->|"Mac"| API["NestJS API"] --> PG[("PostgreSQL")]
  Pages -->|"iPhone, iPad"| Engine["LocalEngine"] --> Lite[("SQLite")]
  API --> Rules["Shared rules"]
  Engine --> Rules
```

- **Shared, the same files:** choice of questions (`picking.ts`), answers, deadlines and marks (`session-rules.ts`,
  `scoring.ts`), reviews and daily plan (`progress/`), what each response shows (`session-view.ts`, `study-view.ts`) and
  the copy format. They import nothing from Nest, Prisma or Node.
- **Written twice:** the queries, and the validation of requests. `test/study.e2e-spec.ts` runs the same tests against
  both, and compares every study response with the same history. A change in one of them needs the other.
- Only study requests exist there, with one user who is not an administrator. The bank is managed on the Mac: of its
  routes, only the list of questions exists, for `src/mobile/bank.page.ts`, which hides each answer until asked for.
- Requests run one at a time and each one writes in a single transaction, which takes the place of the user lock.
- The answer key is inside the app, which has a single user. The responses still hide it until it is due.
- `platform.ts` holds what differs from the web: `src/mobile/platform.ts` takes its place in the `mobile` build, and
  `src/mobile/copy-section.ts` that of the copies in the settings. Without questions, `signedIn` leads to `/empezar`.
- **Copies.** `local/backup.ts` writes `oposita-iphone.json` or `oposita-ipad.json` in the folder chosen by the user, and
  reads those of the other devices. The names below are the ones of the iPhone.
  Each device writes only its own files. Every write of the engine also notes `changedAt`, in the same transaction, so
  what is not copied yet is known even after iOS closes the app. Before a restore, what there was goes to
  `oposita-iphone-anterior.json`; if that fails, nothing is restored.
- The app merges the copies of the other devices when it opens, once per copy and version of the local
  database: an older app ignores the data it does not know. The bank comes only from the Mac. What there was goes to
  `oposita-iphone-antes-de-combinar.json`; if that fails, nothing changes. The open page is loaded again, except a test.
- **Publishing.** `mobile/publish.mjs` builds the app on the Mac, compares it with the bank of `oposita-mac.json`, and
  publishes the file as a release, and the icon and `source.json` in the `gh-pages` branch. The repository must be
  public. `mobile/source.mjs` has the rules, with tests.
- `no-admin.routes.ts` replaces the admin pages, so their code is not in the app.
- `tsconfig.mobile.json` includes the engine only in the `mobile` build. The web build does not contain it.
- To compare with a real copy too: `OPOSITA_COPY=/path/oposita-mac.json npm run test:e2e -- study`. If it fails, it says
  where, not what.

## A test, from start to end

1. **Create.** `question-picker.ts` chooses the questions, as described in [Choice of questions](#choice-of-questions).
   The session copies statement, options in the order shown,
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

### Choice of questions

| Mode | Questions |
| --- | --- |
| `TOPICS`, `RANDOM`, `BOOKMARKS` | At random among the ones that match |
| `CASE` | Every active question with that `caseName`, ordered by `casePosition` |
| `REVIEW` | The ones due today or earlier: lowest level first, then the most overdue |
| `INITIAL` | One per topic, in syllabus order |
| `EXAM`, theory | Shared among all the topics: one from each, then a second round, and so on |
| `EXAM`, practice | One or two blocks of consecutive questions, each from a different case |

`INITIAL` and `EXAM` take questions never seen before the rest, and then the ones seen longest ago (`draw.ts`, pure
functions). A question counts as seen once its solution could be read: it was answered, or its session was completed.
`seenBefore` keeps that fact in each session, so the result of an exam can separate new questions from known ones.

This is a way to train, not a forecast: a real exam may leave topics out.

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
| New | Never answered nor left blank |
| Correct | Never failed, but its level is still below `CONSOLIDATION_STREAK` |
| Failed | It was failed or left blank, and has not reached that level since |
| Consolidated | It reached that level |

`progress.ts` spaces the reviews. Each question has a level and the day of its next review (`dueOn`, a calendar day in
`APP_TIME_ZONE`):

- A right answer on that day or later raises the level. The next review is 1, 3, 7, 16 and then 35 days away.
- An early right answer counts in the statistics and changes nothing else. With the default of 3, consolidating takes
  at least 4 days.
- A right answer with doubts (`confidence` `UNSURE`) keeps the level and waits the same days again. One at random (`GUESS`)
  keeps the level too, and the question is due the next day. Null, from before it was asked, counts as sure.
- A mistake sends the question back to level 0 and *Failed*, due the same day.
- A blank does the same as a mistake once the test ends, but is counted apart and does not affect the mark. In practice,
  a skipped question reveals nothing and can still be answered until then: it has `answeredAt` but no `selectedIndex`.
  Questions that a practice test ended early never reached stay as they were.

In an exam, `riskBalance` (`scoring.ts`) compares the mark with the one of leaving blank what was answered with doubts or
at random. The mark itself never depends on the confidence. In a test from memory, `hideOptions` says which questions
start with their options hidden: all but those that `questions/needs-options.ts` finds in the wording. The options are in the
response anyway; only the page hides them.

With an exam date, no review is left for after it. One that would be goes to a day of the final week, different for each
question. `idealDueOn` keeps the day it would have without an exam, so moving or removing the date undoes it.

### Daily plan

`plan.ts` works out *Hoy* on every visit from the results, so nothing is stored that could go out of date:

- Reviews due today.
- Cards due today, and up to 10 new ones.
- One to three topics, enough to go through the ones not mastered before the final week. The least known go first, and a
  topic rests three days. A topic is done when a `TOPICS` test with answers in it is finished that day.
- A mock exam when seven days have gone by since the last one, or since the first test.

### Cards

A card (`Card`) is one fact: front, back and source. Whoever studies says whether they knew it. `cards/cards.ts` has the
rules, shared by both engines:

- When a card is due comes from replaying its answers with the intervals of the questions. Nothing else is stored.
- They count for nothing else: not for marks, weak topics or the progress of the questions.
- `CardAnswer` has no session. Each answer is saved at once, so a deck can be left at any point.
- Importing is all or nothing (`card-import.ts`), and updates by `externalId`. A topic with cards cannot be deleted.
- `mobile/publish.mjs` checks that no card of the bank is inside the published app.

### Reading

`Topic.summary` holds notes in Markdown. The seed fills it only where it is null, so a summary edited or emptied by hand
stays so. The page of a topic shows the list under `## Para ampliar` apart, as its links. The client converts Markdown with `marked`, shows any HTML as text and lets Angular sanitize the result.

### Weak topics

`weak-topics.ts` looks at the last 10 answers of each topic. Below 70 % the topic is weak. It needs 3 answers, and with
fewer than 5 it is marked as provisional. Topics without answers are listed apart.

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

- **No login, for local use.** With `APP_USER=owner` or `test`, the API takes everyone as that user and ignores cookies.
  There is no password to protect it, so it only accepts requests to a local address, and never from another website open
  in the browser (`isLocalRequest`). Only the development Compose file passes the variable, because it publishes the
  ports on this computer alone. The production one always asks for a login. The points below apply when there is one.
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
