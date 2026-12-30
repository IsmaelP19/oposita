import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { platform } from '../../core/platform';
import { Icon, type IconName } from '../../shared/icon';

interface Place {
  path: string;
  icon: IconName;
  name: string;
  use: string;
}

/** How the application works, to look up at any time. */
@Component({
  selector: 'app-guide-page',
  imports: [Icon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <h1 class="page-title">Guía rápida</h1>

      <section class="card mt-5" aria-labelledby="start-title">
        <h2 id="start-title" class="text-xl">Para empezar</h2>
        <ol class="mt-3 list-decimal space-y-2.5 pl-5 marker:font-bold marker:text-brand-ink">
          <li>
            <strong>Haz la prueba inicial.</strong> Una pregunta por tema, para saber por dónde
            empezar. La tienes en Inicio.
          </li>
          <li>
            <strong>Pon la fecha del examen</strong>, aunque sea estimada. El plan se ajusta a los
            días que quedan.
          </li>
          <li>
            <strong>Sigue el plan de «Hoy».</strong> Primero los repasos y las tarjetas, después un
            tema y, una vez a la semana, un simulacro.
          </li>
        </ol>
        <a routerLink="/" class="btn btn-primary mt-5 w-full sm:w-auto">Ir a Inicio</a>
      </section>

      <section class="mt-8" aria-labelledby="places-title">
        <h2 id="places-title" class="text-xl">Qué hay en cada sitio</h2>
        <ul class="mt-2 divide-y divide-line">
          @for (place of places; track place.path) {
            <li>
              <a
                [routerLink]="place.path"
                class="-mx-2 flex items-start gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-raised"
              >
                <app-icon [name]="place.icon" class="mt-0.5 text-brand-ink" />
                <span class="min-w-0 flex-1">
                  <span class="block font-semibold">{{ place.name }}</span>
                  <span class="block text-muted">{{ place.use }}</span>
                </span>
                <app-icon name="next" class="mt-0.5 text-muted" />
              </a>
            </li>
          }
        </ul>
      </section>

      <section class="mt-8" aria-labelledby="test-title">
        <h2 id="test-title" class="text-xl">Durante un test</h2>
        <ul class="mt-3 list-disc space-y-2 pl-5 marker:text-muted">
          <li>
            Al practicar ves la solución en cuanto respondes. En un simulacro, solo al entregarlo.
          </li>
          <li>
            Antes de responder, di si lo haces «Seguro», si «Dudo» o «Al azar». Si no tocas nada,
            cuenta como «Seguro».
          </li>
          <li>
            Si fallas, puedes indicar el motivo. En Progreso verás cuál se repite más y qué hacer.
          </li>
          <li>
            Con «Responder de memoria», en Practicar y en Repaso, las opciones salen tapadas. No se
            tapan en las preguntas que no se entienden sin ellas.
          </li>
          <li>
            Si dudas, pasa a la siguiente: la pregunta queda pendiente y puedes volver antes de
            terminar.
          </li>
          <li>La hoja de respuestas, arriba a la derecha, te lleva a cualquier pregunta.</li>
          <li>El marcador guarda la pregunta en tus favoritas.</li>
          <li>Puedes salir y continuar otro día desde Inicio.</li>
          @if (platform.web) {
            <li>Con teclado: 1, 2, 3 o A, B, C para responder, y las flechas para moverte.</li>
          }
        </ul>
      </section>

      <section class="mt-8" aria-labelledby="review-title">
        <h2 id="review-title" class="text-xl">Cómo funciona el repaso</h2>
        <ul class="mt-3 list-disc space-y-2 pl-5 marker:text-muted">
          <li>Cada pregunta que aciertas vuelve a los 1, 3, 7, 16 y 35 días.</li>
          <li>
            Si la fallas o la dejas en blanco, pasa a «Errores» y empieza de nuevo ese mismo día.
          </li>
          <li>
            Si la aciertas al azar, vuelve al día siguiente. Si dudabas, se repite el mismo plazo.
          </li>
          <li>
            Queda consolidada cuando la aciertas en varios repasos seguidos, cada uno en su día.
          </li>
          <li>Acertarla antes de tiempo cuenta en las estadísticas, pero no adelanta el repaso.</li>
        </ul>
      </section>

      <section class="mt-8" aria-labelledby="cards-title">
        <h2 id="cards-title" class="text-xl">Cómo funcionan las tarjetas</h2>
        <ul class="mt-3 list-disc space-y-2 pl-5 marker:text-muted">
          <li>
            Cada una pregunta un dato: un puerto, un plazo, un artículo… Di la respuesta para ti y
            dale la vuelta.
          </li>
          <li>
            Si no la sabías, vuelve a salir al final. Si la sabías, vuelve los mismos días que las
            preguntas.
          </li>
          <li>Cada día empiezan hasta 10 nuevas. Puedes ver más cuando quieras.</li>
          <li>En «Todas las tarjetas» puedes consultarlas, por tema o por texto.</li>
          <li>Van aparte: no cambian tus aciertos ni tus temas flojos.</li>
        </ul>
      </section>

      <section class="mt-8" aria-labelledby="mark-title">
        <h2 id="mark-title" class="text-xl">Cómo se calcula la nota</h2>
        <p class="mt-3">
          Los simulacros usan las reglas de tu oposición, que puedes ver antes de empezar. Las
          respuestas en blanco no suman ni restan. Las prácticas no tienen nota, solo porcentaje de
          aciertos.
        </p>
        <p class="mt-3">
          Al entregar un simulacro verás cuántos puntos has ganado o perdido en las que respondiste
          con dudas o al azar.
        </p>
      </section>

      @if (auth.isAdmin()) {
        <section class="mt-8" aria-labelledby="bank-title">
          <h2 id="bank-title" class="text-xl">Añadir y quitar preguntas</h2>
          <p class="mt-3">
            Todo está en
            <a routerLink="/admin" class="font-semibold text-brand-ink underline"
              >Banco de preguntas</a
            >, dentro de tu oposición.
          </p>
          <ul class="mt-3 list-disc space-y-2 pl-5 marker:text-muted">
            <li><strong>Añadir:</strong> escríbelas a mano o importa un archivo.</li>
            <li>
              <strong>Generar con IA:</strong> sube el material de un tema y pide preguntas. Hay que
              tener abierto el generador en el ordenador.
            </li>
            <li>
              <strong>Eliminar varias:</strong> en «Preguntas», filtra si quieres, pulsa
              «Seleccionar» y elige cuáles.
            </li>
            <li>
              <strong>Retirar una que está mal:</strong> al ver su explicación, pulsa «Está mal:
              quitar del banco». Deja de salir, pero se puede recuperar.
            </li>
            <li>
              <strong>Revisar los avisos del iPhone y del iPad:</strong> en «Preguntas», pulsa
              «Revisar». Corrige la pregunta, elimínala o quita el aviso si está bien.
            </li>
            <li>
              <strong>Tarjetas:</strong> tienen su propia pestaña, donde también se revisan sus
              avisos.
            </li>
          </ul>
        </section>
      }

      @if (!platform.web) {
        <section class="mt-8" aria-labelledby="copies-title">
          <h2 id="copies-title" class="text-xl">El Mac, el iPhone y el iPad</h2>
          <ul class="mt-3 list-disc space-y-2 pl-5 marker:text-muted">
            <li>
              Al terminar un test o unas tarjetas se guarda una copia en tu carpeta de iCloud.
            </li>
            <li>
              Puedes estudiar en todos. Al abrir la aplicación se suman los tests terminados y las
              tarjetas de los demás. El Mac suma los tuyos cuando está encendido con Oposita
              abierto.
            </li>
            <li>
              Un test a medias sigue donde lo empezaste. Cuando lo cierres, pasará a los demás.
            </li>
            <li>Si borras tu progreso en uno, también se borrará en los demás.</li>
            <li>
              Puedes consultar todas las preguntas en
              <a routerLink="/banco" class="font-semibold text-brand-ink underline"
                >Banco de preguntas</a
              >. Se añaden y se corrigen en el Mac, y llegan aquí al combinar.
            </li>
            <li>
              Si ves una pregunta con un error, pulsa «Está mal» debajo de su explicación. El aviso
              aparecerá en el Mac para que la corrijas o la quites.
            </li>
          </ul>
        </section>
      }

      <section class="mt-8" aria-labelledby="reset-title">
        <h2 id="reset-title" class="text-xl">Empezar de cero</h2>
        <p class="mt-3">
          En
          <a routerLink="/ajustes" class="font-semibold text-brand-ink underline">Ajustes</a>
          puedes borrar tus tests, estadísticas y repasos. Las preguntas no se tocan.
          @if (auth.isAdmin()) {
            Antes puedes descargar ahí mismo una copia, por si quieres volver atrás.
          }
          @if (!platform.web) {
            Antes se guarda en iCloud una copia de lo que tienes.
          }
        </p>
      </section>
    </div>
  `,
})
export class GuidePage {
  protected readonly auth = inject(AuthService);
  protected readonly platform = platform;

  protected readonly places: Place[] = [
    { path: '/', icon: 'home', name: 'Inicio', use: 'Qué estudiar hoy y cómo vas en cada tema.' },
    {
      path: '/temas',
      icon: 'book',
      name: 'Temas',
      use: 'El resumen de cada tema, con sus enlaces, sus tarjetas y su test.',
    },
    {
      path: '/practicar',
      icon: 'practice',
      name: 'Practicar',
      use: 'Tests por temas, de todo el temario o supuestos prácticos.',
    },
    {
      path: '/simulacro',
      icon: 'exam',
      name: 'Simulacro',
      use: 'Un examen completo, con nota y penalización.',
    },
    {
      path: '/repaso',
      icon: 'review',
      name: 'Repaso',
      use: 'Lo que toca repasar, tus errores y tus favoritas.',
    },
    {
      path: '/tarjetas',
      icon: 'cards',
      name: 'Tarjetas',
      use: 'Datos sueltos para memorizar: puertos, plazos, artículos…',
    },
    {
      path: '/progreso',
      icon: 'stats',
      name: 'Progreso',
      use: 'Resultados, temas flojos e historial de tests.',
    },
  ];
}
