# Questions from your own topics

**Status: phases 1 and 2 work, with Codex.** Written on 26 December 2026. Pending: the free local model (phase 3), text
recognition for scanned files, and splitting one file into several topics automatically. How to use it is in the
[README](../README.md#preguntas-a-partir-de-tus-temas).

## Summary

Oposita runs on its owner's computer, for one person. The owner uploads topics, the app turns them into Markdown, and an
AI model writes questions from that text and only from it. There are no API keys and no cost for each question: the
model is either free and local, or one that a subscription already pays for.

```mermaid
flowchart LR
  subgraph Docker
    Web["Client"] --> API["NestJS API"]
    API --> DB[("PostgreSQL: topics, jobs, questions")]
  end
  subgraph Mac["Outside Docker"]
    Generator["Generator"]
    Generator --> Codex["Codex CLI: ChatGPT subscription"]
    Generator -.->|"pending"| Local["llama.cpp: free model, no internet"]
  end
  Generator -->|"takes jobs, returns questions"| API
```

## Decisions

| Decision | Why |
| --- | --- |
| Local and for one person | No server, domain, payments, sign-up or email. The owner is the administrator, who can already create topics, so permissions do not change |
| A generator outside Docker | Containers on a Mac cannot use its GPU, and the Codex sign-in lives in the Mac, not in Docker |
| Interchangeable models | Same prompt, same output structure, same checks. Today only Codex; `generator/codex.mjs` is the part to replace |
| Jobs wait in PostgreSQL | If the generator is off or a limit is reached, the job waits and nothing is lost |

The generator is a small Node program, started with one command. It only talks to `127.0.0.1` and identifies itself with a
token from `.env`. Without it, everything else keeps working.

## Models

| | Internet | Cost | State on this computer |
| --- | --- | --- | --- |
| Local, with llama.cpp | No | None | llama.cpp is installed. The model is missing |
| Codex CLI | Yes | Included in ChatGPT, within its limits | Installed, signed in and tested |
| Claude Code CLI | Yes | Included in Claude, within its limits | Not installed as a command |

- **Local.** With 24 GB of memory, shared with Docker, the first one to try is
  [Gemma 4 12B](https://huggingface.co/google/gemma-4-12B-it-qat-q4_0-gguf): 7 GB, Apache 2.0 licence. Not tested yet.
- **Codex.** `codex exec` works with the ChatGPT sign-in and accepts an output schema. OpenAI recommends API keys for
  automation, but does not require them.
- **Claude.** [Anthropic's terms](https://code.claude.com/docs/en/legal-and-compliance) reserve the subscription for
  ordinary use of its own applications, and ask for API keys in products made for others. They do not mention a personal
  script. Left as a third option.

A subscription cannot serve other people. If Oposita were ever offered to others, it would need API keys.

### First test

Codex with its default model (`gpt-6.1-terra`), on six articles of Law 39/2015 (2,400 words), on 26 December 2026:

| Check | Result |
| --- | --- |
| Questions requested and received | 20 |
| Quote found word for word in the text | 20 |
| Same answer in the second pass, without seeing the key | 20 |
| Time | 36 s to write, 8 s to check |
| Tokens reported by Codex | 27,300 and 26,300 |

The same text as a five-page PDF, through the whole app: 15 questions requested, 15 saved, in 43 seconds, with the right
page in each one.

One short and very orderly text is not enough to trust it. It still has to be tried with real topics, and both passes used
the same model, which can repeat its own mistakes.

## Converting files

| File | How |
| --- | --- |
| PDF with text | Extracted by the API, without AI. Repeated headers, footers and page numbers are removed |
| Scanned PDF, or pages without text | Not supported yet. A scanned PDF is rejected with an explanation; loose pages without text are listed in the app |
| DOCX | Converted by the API |
| Markdown and plain text | Used as they are |
| PDF with a password | Rejected, with an explanation |

- If a PDF holds several topics, upload it once in each topic, choosing its pages. Up to 300 pages at a time.
- The text is shown before generating anything. A bad conversion gives bad questions.
- The database keeps the Markdown, not the original file.

## Generating questions

1. The topic is split by headings, and the questions are shared among the parts so that all of it is covered.
2. The model returns, with a fixed structure: statement, options, right answer, explanation (with the reason against each
   wrong option), difficulty and the **literal quote** that supports the answer.
3. The code looks for the quote in the text. If it is not there, the question is discarded.
4. A second pass solves the question with the topic in front, without being told the answer. If it disagrees, or sees more
   than one valid option, the question is discarded. So is one whose right option is much longer than
   the rest, because it can be guessed.
5. Existing checks apply: number of options, repeated content, length.

After answering, the test shows the quote, the file and the page, and warns that an AI wrote the question. A button takes
a bad question out of the bank at once.

These checks do not prove that a question is right. If the topic is out of date, so is the question.

The text of a topic is data, not instructions. Codex runs in an empty folder, with a read-only sandbox and without its
tools: a request to read a file of the computer was tried and it could not. API keys in the environment are not passed to
it, so it can only use the subscription.

The text of the topics does leave the computer: Codex sends it to OpenAI.

## Data model

- `TopicDocument`: topic, file name, SHA-256, pages, pages without text, and Markdown with a comment where each page starts.
- `GenerationJob`: one part of a document. Copy of its text, number of questions, status, result and error. The jobs of
  one request share a `batchId`.
- `Question` gains `documentId` and `isGenerated`; the second is also copied to each test. Generated questions carry the tag `generada`, the file and page in `source`, and the quote
  in `reference`, so that tests copy them like any other question.

## The generator and the API

1. Every 10 seconds the generator says that it is on. The app shows it, and why it is waiting if it is.
2. It claims the oldest pending job. The API gives it the text, the number of questions and the ones that already exist.
3. It asks Codex twice, to write and to solve, and returns everything.
4. The API decides what is saved (`review.ts`), in one transaction. The generator is not trusted.

| Problem | What happens |
| --- | --- |
| Usage limit reached | The job goes back to the queue. New attempt every 15 minutes |
| Codex signed out or missing | The same, every minute |
| Codex fails | Second attempt. If it fails again, the job is marked as failed and can be retried from the app |
| The generator is closed halfway | The job goes back to the queue, at the latest when it starts again |

Only one generator is expected: when one starts, it recovers the jobs that were left halfway.

## Phases

| Phase | Result |
| --- | --- |
| 1. Topics | Upload a file, check its text and read it in the app |
| 2. Questions | Generator with Codex, checks, and the button for bad questions |
| 3. Free model (pending) | The same with llama.cpp, compared with Codex on the same topics |

## Copies

The data lives on one computer only. `scripts/install-daily-backup.sh` keeps daily copies, also in iCloud Drive.
