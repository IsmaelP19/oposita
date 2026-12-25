import { AnswerQueue } from './answer-queue';

/** Fake server whose replies are released by the test. */
function fakeServer() {
  const received: [string, number | null][] = [];
  const waiting: { resolve: () => void; reject: (error: Error) => void }[] = [];
  return {
    received,
    save: (id: string, index: number | null) => {
      received.push([id, index]);
      return new Promise<void>((resolve, reject) => waiting.push({ resolve, reject }));
    },
    async reply(ok = true) {
      const request = waiting.shift();
      if (!request) throw new Error('No request is waiting');
      if (ok) request.resolve();
      else request.reject(new Error('offline'));
      await new Promise((resolve) => setTimeout(resolve));
    },
  };
}

describe('AnswerQueue', () => {
  it('sends one request at a time, in order', async () => {
    const server = fakeServer();
    const queue = new AnswerQueue(server.save);
    queue.set('q1', 0);
    queue.set('q2', 1);
    expect(server.received).toEqual([['q1', 0]]);
    expect(queue.state()).toBe('saving');
    await server.reply();
    expect(server.received).toEqual([
      ['q1', 0],
      ['q2', 1],
    ]);
    await server.reply();
    expect(queue.state()).toBe('saved');
  });

  it('ends with the last choice when it changes while saving', async () => {
    const server = fakeServer();
    const queue = new AnswerQueue(server.save);
    queue.set('q1', 0);
    queue.set('q1', 1);
    queue.set('q1', null);
    await server.reply();
    expect(server.received).toEqual([
      ['q1', 0],
      ['q1', null],
    ]);
    await server.reply();
    expect(queue.state()).toBe('saved');
    expect(await queue.flush()).toBe(true);
  });

  it('keeps answers after a failure and sends them on retry', async () => {
    const server = fakeServer();
    const queue = new AnswerQueue(server.save);
    queue.set('q1', 2);
    queue.set('q2', 0);
    await server.reply(false);
    expect(queue.state()).toBe('error');

    const flushed = queue.flush();
    await server.reply();
    await server.reply();
    expect(await flushed).toBe(true);
    expect(server.received.slice(1)).toEqual([
      ['q1', 2],
      ['q2', 0],
    ]);
  });

  it('reports that answers are missing when the retry fails too', async () => {
    const server = fakeServer();
    const queue = new AnswerQueue(server.save);
    queue.set('q1', 2);
    await server.reply(false);
    const flushed = queue.flush();
    await server.reply(false);
    expect(await flushed).toBe(false);
  });
});
