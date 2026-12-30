# Plan: iPad, tarjetas y forma de responder

Ampliación de Oposita para el Mac, el iPhone y el iPad. Cada fase deja algo que ya se puede usar y termina con una
versión publicada para SideInstaller. Se puede parar después de cualquiera.

**Estado:** fases 1 y 2 hechas el 27 de diciembre de 2026, y la 3, el 30. Las demás, por empezar.

| Fase | Qué consigue | Depende de |
| --- | --- | --- |
| 1. iPad | Estudiar en tres dispositivos sin que se pisen las copias | — |
| 2. Tarjetas de datos | Repasar puertos, plazos y artículos en ratos cortos | 1 |
| 3. Forma de responder | Saber qué aciertas por suerte y por qué fallas | 1 |
| 4. Aviso diario | Un recordatorio con los repasos de ese día | 2, para contar también las tarjetas |
| 5. Notas propias | Tus apuntes en cada tema y en cada pregunta | 1 |

La fase 1 va primero porque hoy el iPad y el iPhone escribirían el mismo archivo, y porque las demás guardan datos nuevos
que también hay que combinar.

## Fase 1. iPad

**Problema.** Cada dispositivo guarda su copia en iCloud con un nombre fijo, y la aplicación usa siempre
`oposita-iphone.json`. Con dos, el último que guarda sustituye la copia del otro. No borra lo que hay dentro de cada
dispositivo, pero el Mac puede no llegar a ver esos avances, y las copias de seguridad de los dos se mezclan.

- El iPad escribe sus propios archivos: `oposita-ipad.json`, el anterior y el de antes de combinar. Los del iPhone no
  cambian de nombre.
- El Mac combina los dos, y vigila los dos archivos.
- El iPhone y el iPad leen también la copia del otro, así que se combinan sin esperar al Mac. Las preguntas siguen
  viniendo solo del Mac.
- Pantallas adaptadas al iPad, en vertical y en horizontal. Hoy se vería como un iPhone ampliado.
- Textos que dicen «iPhone» y valen para los dos.

**Terminada cuando** se estudia por separado en los tres, se combinan en cualquier orden y los tres acaban igual.

## Fase 2. Tarjetas de datos

- Una tarjeta tiene pregunta corta, respuesta, tema y fuente. Se le da la vuelta y se marca «La sabía» o «No la sabía».
- Usan los plazos de las preguntas (1, 3, 7, 16 y 35 días, sin pasar de la fecha de examen), pero se cuentan aparte: no
  cambian los aciertos ni los temas flojos.
- Sesiones cortas, de 10 o 20 tarjetas, o las que tocan hoy. Aparecen en el plan de hoy.
- Se crean, corrigen e importan en el Mac, como las preguntas. En el iPhone y el iPad se estudian y se puede avisar de una
  que está mal.
- Contenido inicial: entre 120 y 150, solo de datos que se preguntan tal cual y cada uno contrastado con su fuente. Se
  guardan en `private/`, no en GitHub.
- Se guarda cada respuesta, no solo el estado final, para que combinar tres dispositivos dé siempre el mismo resultado.

**Terminada cuando** se repasan las de hoy sin conexión en el iPad y al día siguiente salen las que tocan en el iPhone.

## Fase 3. Forma de responder

Las tres comparten pantalla y se guardan con cada respuesta.

**Seguro, dudo o al azar.** Se elige antes de responder. Viene marcado «Seguro», para no añadir un toque a cada pregunta.

- Acertar «al azar» no sube de nivel el repaso: la pregunta vuelve al día siguiente. Acertar «dudando» repite el mismo
  plazo. Fallar funciona como ahora.
- El resultado separa lo que aciertas seguro, dudando y al azar, y pone delante los fallos en los que estabas seguro.
- En los simulacros, cuántos puntos has ganado o perdido al arriesgar. La nota se calcula como ahora.

**Responder de memoria.** Opción al empezar un test: las opciones salen tapadas hasta tocar «Ver opciones». No está en los
simulacros, que imitan el examen, ni en las preguntas que no se entienden sin sus opciones («señale la incorrecta»). Se
reconocen por cómo está escrito el enunciado: si alguna se tapa sin deber, basta con tocar «Ver opciones».

**Motivo del fallo.** Tras fallar: «No lo sabía», «Leí mal» o «Confundí conceptos». Es opcional y se puede poner también al
revisar un simulacro. *Progreso* muestra el reparto y qué hacer con cada uno.

**Terminada cuando** los tres datos se guardan en el Mac, el iPhone y el iPad, y sobreviven a combinarlos.

## Fase 4. Aviso diario

- Se activa en *Ajustes* del iPhone o del iPad, a la hora que elijas. Cada uno tiene el suyo, para no recibirlo dos veces.
- «Hoy tienes 12 repasos y 8 tarjetas». Al tocarlo se abre el plan de hoy. Si no toca nada, no avisa.
- Son avisos del propio dispositivo: no pasan por ningún servidor.
- **Límite:** se preparan al usar la aplicación, para los 14 días siguientes. Si estudias en otro dispositivo y no abres
  este, el número puede no estar al día.

**Terminada cuando** llega con la aplicación cerrada, abre el plan y deja de llegar al desactivarlo.

## Fase 5. Notas propias

- En cada tema y en cada pregunta, desde el Mac, el iPhone y el iPad. Texto sencillo, con listas y negrita.
- En una pregunta solo se ven después de corregirla, para que no den la respuesta.
- Un apartado con todas y un buscador.
- Se pueden tener varias por tema o pregunta. Así, escribir en dos dispositivos a la vez no pisa nada; si cambias la misma
  nota en los dos, queda la última versión.
- Van en las copias y no salen de tus dispositivos ni de tu iCloud.

**Terminada cuando** una nota escrita en el iPad aparece en el Mac y en el iPhone, y al borrarla desaparece de los tres.

## Riesgos

| Riesgo | Qué se hace |
| --- | --- |
| Perder avances al cambiar la combinación | Copia previa, y pruebas con tres dispositivos en todos los órdenes |
| Un dispositivo sin actualizar borra los datos nuevos | No los borra: combinar es sumar, y lo que falta en una copia se conserva. Comprobado con copias sin tarjetas |
| Tarjetas con errores | Fuente obligatoria en cada una y aviso de «Está mal» |
| Marcar demasiadas cosas en cada pregunta | «Seguro» viene marcado y el motivo es opcional |
| La firma caduca a los 7 días también en el iPad | Renovar en SideInstaller, sin borrar la aplicación |
| Mejorar la app en vez de estudiar | Cada fase se puede usar ya. Se puede parar en cualquiera |

## Fuera de este plan

- **Simulacro en papel**, descartado.
- **Aviso de cambios en las normas:** basta con una revisión de las normas citadas antes del examen.
- Widget, audio y chat con IA.
