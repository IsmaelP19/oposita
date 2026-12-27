import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { existsSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright-core';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { AuthService } from '../src/auth/auth.service.js';
import { ImportService } from '../src/import/import.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { SeedService } from '../src/seed/seed.service.js';

const CLIENT = join(import.meta.dirname, '../../frontend/dist/oposita/browser');
const EMAIL = 'browser@test.local';
const PASSWORD = 'browser-test-password';

let app: NestExpressApplication;
let browser: Browser;
let page: Page;
const errors: string[] = [];

beforeAll(async () => {
  if (!existsSync(CLIENT)) throw new Error('Build the frontend first');
  const module = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  app = module.createNestApplication<NestExpressApplication>();
  // In production Nginx does this.
  app.useStaticAssets(CLIENT);
  app.use(
    (
      req: { path: string; method: string },
      res: { sendFile: (path: string) => void },
      next: () => void,
    ) =>
      req.method === 'GET' && !req.path.startsWith('/api')
        ? res.sendFile(join(CLIENT, 'index.html'))
        : next(),
  );
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  const auth = app.get(AuthService);
  const seed = new SeedService(
    app.get(PrismaService),
    app.get(ImportService),
    auth,
  );
  await seed.seedMairena2026(true);
  await seed.seedSummaries();
  await seed.seedAdmin(EMAIL, PASSWORD, 'Browser');

  browser = await chromium.launch({ channel: 'chrome' });
  const { port } = app.getHttpServer().address() as AddressInfo;
  page = await browser.newPage({
    baseURL: `http://127.0.0.1:${port}`,
    viewport: { width: 375, height: 812 },
  });
  page.setDefaultTimeout(10_000);
  page.on('pageerror', (error) => errors.push(error.message));
});

afterAll(async () => {
  await browser?.close();
  await app?.close();
});

const button = (name: string | RegExp) => page.getByRole('button', { name });
const heading = (name: string | RegExp) =>
  page.getByRole('heading', { name }).first();

/** Phones must not scroll sideways. */
async function expectToFit(): Promise<void> {
  const extra = await page.evaluate(
    'document.documentElement.scrollWidth - document.documentElement.clientWidth',
  );
  expect(extra, page.url()).toBeLessThanOrEqual(0);
}

it('goes through a day of study', async () => {
  await page.goto('/');
  await page.getByLabel('Correo electrónico').fill(EMAIL);
  await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
  await button('Entrar').click();
  await heading('Hoy').waitFor();
  await expectToFit();

  // Exam date.
  await button('Poner fecha').click();
  const inAMonth = new Date(Date.now() + 30 * 86_400_000);
  await page.getByLabel('Día').fill(inAMonth.toISOString().slice(0, 10));
  await button('Guardar').click();
  await page.getByText(/Faltan (29|30) días/).waitFor();

  // Read the recommended topic and do its test.
  await page.getByRole('link', { name: 'Leer' }).first().click();
  await heading('Resumen').waitFor();
  await expectToFit();
  await button('Hacer un test corto').click();
  await page.waitForURL('**/test/*');
  await expectToFit();
  const verdict = page.getByText(/^\s*(Correcta|Incorrecta)\s*$/);
  // Leave the first question for the end.
  await button('Siguiente').click();
  await page.getByText(/Pregunta 2 de/).waitFor();
  for (;;) {
    await page.keyboard.press('1');
    await verdict.waitFor();
    if (await button('Ver resultado').isVisible()) break;
    await button('Siguiente').click();
    await verdict.waitFor({ state: 'hidden' });
  }
  await button('Ver resultado').click();
  await button('Volver a ellas').click();
  await page.getByText(/Pregunta 1 de/).waitFor();
  expect(await verdict.isVisible()).toBe(false);
  await page.keyboard.press('1');
  await verdict.waitFor();
  await button('Ver resultado').click();
  await page.waitForURL('**/resultado');
  await heading('Preguntas').waitFor();
  await expectToFit();

  // Today shows it as done.
  await page.goto('/');
  await page.getByText(/Tema \d+\..*, hecho/).waitFor();
});

it('opens every page of the menu on a phone', async () => {
  for (const [path, title] of [
    ['/practicar', 'Practicar'],
    ['/temas', 'Temas'],
    ['/simulacro', 'Simulacro'],
    ['/repaso', 'Repaso'],
    ['/progreso', /./],
    ['/guia', 'Guía rápida'],
    ['/ajustes', 'Ajustes'],
  ] as const) {
    await page.goto(path);
    await page.getByRole('heading', { level: 1, name: title }).waitFor();
    await expectToFit();
  }
  expect(errors).toEqual([]);
});

it('reviews a question that was reported', async () => {
  const prisma = app.get(PrismaService);
  const { id: questionId } = await prisma.question.findFirstOrThrow({
    orderBy: [{ topic: { number: 'asc' } }, { externalId: 'asc' }],
  });
  const { id: userId } = await prisma.user.findFirstOrThrow();
  const note = 'La correcta es la B';
  await prisma.questionReport.create({
    data: { userId, questionId, note, reportedAt: new Date() },
  });

  await page.goto('/admin');
  await page.getByText('1 aviso', { exact: true }).click();
  await page.getByRole('link', { name: 'Revisar' }).click();
  await page.getByText('Solo se muestran las que tienen un aviso').waitFor();
  await expectToFit();
  await page.getByText(`«${note}»`).click();
  await heading('Editar pregunta').waitFor();
  await page.getByText(`«${note}»`).waitFor();
  await expectToFit();
  await button('Está bien: quitar el aviso').click();
  await heading('Preguntas').waitFor();
  await page.getByText('Aviso quitado.').waitFor();
  expect(
    await prisma.questionReport.count({ where: { resolvedAt: null } }),
  ).toBe(0);
  expect(errors).toEqual([]);
});
