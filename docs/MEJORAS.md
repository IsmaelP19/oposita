# Plan de mejoras

Escrito el 26 de diciembre de 2026. **Estado: fases 0 a 4 hechas. La 5 y la 6 están
aplazadas: son para la plaza fija, que ahora no se prepara.** Recoge todas las mejoras del
análisis de ese día, en el orden en que conviene hacerlas.

Objetivo: primero, la bolsa de Técnico Informático de Mairena del Alcor (38 temas). Después, plazas fijas en
ayuntamientos cercanos.

## Resumen

| Fase | Qué consigue | Depende de |
| --- | --- | --- |
| 0. Proteger | No perder el trabajo ni romper nada sin enterarse | — |
| 1. Temas de prioridad alta | Preguntas de lo que Mairena ya ha preguntado y no está en el banco | 0 |
| 2. Método de estudio | Repaso espaciado, simulacro fiable y prueba inicial | 0; rinde más con la 1 |
| 3. Resto del banco | Temas de prioridad media, supuestos completos y menos pistas | 1 |
| 4. Plan diario y lectura | Saber qué toca hoy y estudiar el tema dentro de la app | 2 |
| 5. Plaza fija: test | Segunda oposición con 90 temas y su bloque jurídico | 3 |
| 6. Plaza fija: escrito | Practicar preguntas a desarrollar y supuestos escritos | 5 |

Las fases 0 a 4 son para la bolsa. La 5 y la 6 no deben retrasarlas.

**Calendario.** No hay fecha de examen. En la plaza de 2025, Mairena examinó el 16 de diciembre, unos tres meses
después de cerrar el plazo. La bolsa se tramita por urgencia y puede ir más deprisa, así que las fases 0 a 2 deberían
estar antes del 7 de enero y la 3 y la 4, antes de acabar enero.

## Fase 0. Proteger

| Tarea | Detalle |
| --- | --- |
| Guardar el código | Commit y subida de lo pendiente: modo oscuro, temas en PDF, generación y fuentes. Antes, revisar que no entra `.env`, `private/` ni ninguna copia |
| Copias automáticas | Tarea diaria de macOS (`launchd`) que ejecuta `scripts/backup.sh`. Conserva 14 diarias y 8 semanales. Incluye `private/`, que tampoco está en Git |
| Copia fuera del Mac | Segunda copia en iCloud Drive o en un disco externo. Hoy no hay Time Machine configurado: si falla el disco, se pierde el banco |
| Probar la restauración | Restaurar la última copia en una base de datos temporal y comparar el número de preguntas |
| Comprobaciones al subir | GitHub Actions: tipos, lint, pruebas y compilación de `backend`, `frontend` y `generator`; pruebas e2e con PostgreSQL |
| Avisos de seguridad | Versiones corregidas de `effect` y `mysql2` fijadas en `backend/package.json` |
| Corregir `EXAMENES.md` | Añadir el examen de Mairena de 2025, la bolsa de El Viso y lo que hoy dice mal |

**Terminada cuando** hay una copia de hoy fuera del Mac, una restauración probada y las comprobaciones pasan en GitHub.

## Fase 1. Temas de prioridad alta

**1.1. Examen de Mairena de 2025.** El [cuestionario](https://www.mairenadelalcor.es/export/sites/mairenadelalcor/.galleries/Documentos-Ofertas-de-Empleo-2026/20251217_Otros_ACUERDO-1-CALIFICACION-PROVISIONAL-PRIMER-EJERCICIO-FASE-OPOSICION.pdf)
trae la plantilla en la última página, como imagen, y se lee bien. Unas 35 de sus 90 preguntas entran en los 38 temas.

- Aplicar la rectificación de la pregunta 69, que está en el
  [acuerdo 2](https://www.mairenadelalcor.es/export/sites/mairenadelalcor/.galleries/Documentos-Ofertas-de-Empleo-2026/20260116_Otros_ACUERDO-2-16012026-Resol-alegaciones-1-ejercicio_calificacion-definitiva_anuncio-apertura-de-sobre.pdf).
- Contrastar cada respuesta con su norma o documentación, como en las importaciones anteriores. Las dudosas, fuera.
- Pasar de 4 a 3 opciones conservando el distractor más largo, para no dar pistas.

**1.2. Huecos por tema.**

| Tema | Qué hay que cubrir | Fuente principal |
| --- | --- | --- |
| 33. Interoperabilidad | Documento y expediente electrónicos, metadatos, formatos, SIR e intermediación de datos | RD 4/2010 y normas técnicas |
| 38. Reutilización | Datos abiertos, licencias, formatos reutilizables y anonimización | Ley 37/2007 y guías de la AEPD |
| 22. Automatización | PowerShell, programación de tareas en Windows y API | Documentación de Microsoft |
| 31. Correo y fraude | SPF, DKIM, suplantación y adjuntos maliciosos | Guías del CCN y de INCIBE |
| 29. ENS | Categorías, medidas del anexo II, auditoría y declaración de aplicabilidad | RD 311/2022 |
| 17. Almacenamiento | DAS, NAS, SAN y niveles RAID | Exámenes oficiales y fabricantes |

Orden para conseguir cada pregunta: examen oficial; si no hay, norma o documentación oficial subida como material y
generación con Codex; si tampoco, el hueco queda anotado. **Sin relleno:** ninguna pregunta entra sin fuente.

**1.3. Ver la cobertura.** En el banco, una tabla por tema con las preguntas teóricas y prácticas y los epígrafes de las
bases sin ninguna. Los epígrafes se marcan con etiquetas en `tags`, sin cambiar la base de datos.

**1.4. Temas con muy poca teoría.** El 7 solo tiene una pregunta teórica; el 3, el 5, el 16 y el 22, dos. Suben a 4 como
mínimo, porque con el nuevo simulacro saldrían siempre las mismas.

**Terminada cuando** cada epígrafe de estos 6 temas tiene al menos una pregunta con fuente y cada tema, 6 teóricas o más.

## Fase 2. Método de estudio

Antes de tocar la página de hacer el test (`session.page.ts`, 606 líneas), se escriben sus pruebas: responder, corregir,
dejar en blanco, entregar, abandonar y perder la conexión.

**2.1. Repaso espaciado.** Cambia `progress.ts` y añade a `UserQuestionProgress` el nivel y la fecha del próximo repaso.

- Tras cada acierto, la pregunta vuelve a los 1, 3, 7, 16 y 35 días. Un fallo la devuelve al principio.
- Acertar antes de la fecha cuenta en las estadísticas, pero no sube de nivel. Así no se consolida en una tarde.
- Vuelven todas, también las acertadas a la primera y las consolidadas.
- Una pregunta en blanco se repasa como un fallo, tanto al practicar como en un simulacro, pero no cuenta como error en
  la nota.
- «Repaso» enseña primero lo que toca hoy. El progreso que ya exista se conserva.

**2.2. Simulacro fiable.** Cambia `question-picker.ts`.

- Parte teórica repartida entre todos los temas. Con 40 preguntas y 38 temas, una de cada uno y dos al azar.
- Dentro de cada tema, primero las nunca vistas y después las que hace más tiempo que no salen.
- El resultado separa los aciertos en preguntas nuevas y en repetidas. El primer dato es el que predice.
- Parte práctica con bloques seguidos de uno o dos supuestos, no con preguntas sueltas de varios.
- Segunda configuración, «Simulacro con tiempo», de 60 minutos y marcada como orientativa: las bases no fijan duración.

Es un reparto para entrenar, no una predicción: el tribunal no está obligado a preguntar de todos los temas.

**2.3. Prueba inicial.** Un test de 38 preguntas, una por tema, con el mismo reparto. Da el primer mapa de lo que sabes.

**2.4. Temas débiles.** Cuentan las últimas 10 respuestas de cada tema, no todo el historial. Con 3 respuestas ya
aparece, marcado como provisional. Los temas sin respuestas salen aparte, no como si fueran bien.

**Terminada cuando** en 100 simulacros de prueba no falta ningún tema, una pregunta no se consolida en menos de 4 días
y pasan las pruebas nuevas y las que ya había.

## Fase 3. Resto del banco

**3.1. Prioridad media.**

| Temas | Qué hay que cubrir |
| --- | --- |
| 4 | Permisos NTFS y de recurso compartido, cuotas, registros y administración remota |
| 14 y 15 | Redes virtuales, almacenamiento, alta disponibilidad, perfiles y disponibilidad |
| 35 | Cambios, catálogo y niveles de servicio |
| 28 y 30 | Fases de respuesta, notificación de incidentes, conservación de registros y alertas |
| 3, 11, 20 y 37 | Recuperación del sistema; canales e invitados; antispam; WCAG y declaración de accesibilidad |
| 16 | Usuarios, permisos, copias y recuperación |

**3.2. El resto hasta 6 teóricas por tema.** Entre las fases 1 y 3 harían falta unas 90 más. El banco pasaría de 140 a
unas 230 teóricas: de 3 a 5 simulacros sin repetir. Es una referencia, no un cupo.

**3.3. Supuestos prácticos completos.** Al menos 3 de 10 preguntas, parecidos a un ayuntamiento pequeño: alta de un
puesto, caída de un servicio y restauración tras un ransomware. Primero se buscan oficiales. Los propios irán marcados
como tales y contrastados. Además, prácticas para los temas 4, 14, 15, 29, 30, 31, 33, 35 y 38, que no tienen.

**3.4. Que la longitud no delate la respuesta.** Antes de esta fase, la correcta era la más larga en 36 de las 85 preguntas
propias y en 96 de las 220 oficiales (43 %).

- Preguntas propias: reescribir las opciones descompensadas.
- Generadas: `review.ts` rechaza las que tengan la correcta mucho más larga que las demás.
- Oficiales: no se reescriben. Se cambia el distractor que se quitó, si el original tenía otro más largo.

**Terminada cuando** ningún epígrafe de las bases está sin preguntas, o su hueco está anotado, y la correcta es la más
larga en menos del 38 %.

**Cómo quedó** (26 de diciembre). El banco pasó de 305 a 431 preguntas: 294 teóricas y 137 prácticas. Todos los epígrafes
tienen alguna y todos los temas, al menos 6 teóricas y 1 práctica. La correcta es la más larga en 137 (32 %): 39 de las 201
propias y 98 de las 230 oficiales.

- Se escribieron 86 teóricas y tres supuestos propios de 10 preguntas. Se importó otro supuesto oficial, el de Las Rozas
  (10 preguntas).
- En las oficiales solo se cambiaron dos distractores: en casi todas las demás, el que se quitó era más corto o el examen
  ya tenía 3 opciones.

## Fase 4. Plan diario y lectura

**Hecha el 26 de diciembre de 2026.** Cómo quedó:

- **Fecha de examen.** Se pone en Inicio, por usuario y oposición. Admite una estimada.
- **Inicio con «Hoy».** Sustituye al test rápido: los repasos que tocan, de 1 a 3 temas según el tiempo que quede, con
  «Leer» y un test de 10 preguntas, y un simulacro a la semana. Se calcula al abrir.
- **Repasos y examen.** Ninguno queda para después de la fecha: los que caerían más tarde se reparten en la última semana.
  Al quitar o mover la fecha, vuelven a su día.
- **Leer los temas.** Página de cada tema con epígrafes, progreso, material subido y un resumen. Se edita desde el banco.
- **De la pregunta al tema.** La explicación de una pregunta generada abre el documento por su página.
- **Material.** No había temario propio subido, así que los 38 temas tienen un **resumen escrito con IA** a partir de las
  explicaciones contrastadas del banco, con enlaces a las fuentes.
- **Pruebas** de las cinco páginas y un recorrido completo en Chrome (`npm run test:browser`), también en GitHub.
- **Sin inicio de sesión**, por petición: la aplicación abre con el usuario propietario, y con `APP_USER=test`, con uno de
  pruebas.

**Límites.** Los resúmenes no sustituyen a un temario: cubren sobre todo lo que pregunta el banco, así que leerlos puede
subir la nota de los simulacros más de lo que subiría la del examen. No los ha revisado un especialista.

## Fase 5. Plaza fija: test

**Aplazada** el 26 de diciembre de 2026.

Modelo: las [bases de la plaza de Mairena de 2025](https://www.mairenadelalcor.es/export/sites/mairenadelalcor/.galleries/documentos-ofertas-empleo/20250709_Otros_BOP-TELECO-SEVILLA-8-JULIO-2025-NUM-129.pdf).
Esa plaza ya está cubierta; sirve para preparar las siguientes.

1. **Segunda oposición** con sus 90 temas y su test: 80 preguntas más 10 de reserva, 4 opciones, fallo a un tercio.
   La app ya admite varias oposiciones, pero no preguntas de reserva: se añaden aquí y sirven también para la bolsa.
2. **Examen completo de 2025**, con sus 4 opciones, contrastado igual que en la fase 1.
3. **Preguntas compartidas.** Las del banco que encajen se copian a la nueva oposición con otro número de tema. Compartirlas
   de verdad obligaría a rehacer el modelo de datos, y no compensa para una persona.
4. **Bloque jurídico** (17 temas): Constitución, régimen local, Ley 39/2015, contratos, transparencia, empleo público,
   haciendas locales, prevención e igualdad. Material del BOE consolidado y preguntas de exámenes oficiales. Va primero
   porque suele repetirse entre ayuntamientos.
5. **Materias técnicas nuevas:** programación, ciclo de vida, firma electrónica, contratación TIC, telecomunicaciones,
   inteligencia artificial y blockchain.
6. **Convocatorias.** Revisión mensual del BOP y de las sedes de Mairena, El Viso, Carmona, Alcalá de Guadaíra y otros
   cercanos. Cuando salga una, se adapta el temario a sus bases.

**Terminada cuando** se puede hacer un simulacro de 80 preguntas con esas reglas y el bloque jurídico tiene material y
preguntas en sus 17 temas.

## Fase 6. Plaza fija: escrito

**Aplazada** el 26 de diciembre de 2026.

- **Modo «Desarrollo».** Enunciado, tiempo y espacio para escribir. Al entregar, muestra un guion de puntos clave y te
  corriges con una rúbrica: contenido, orden y precisión. El guion no se envía antes, igual que las soluciones.
- **Dos formatos,** los de Mairena: 5 preguntas en 3 horas como máximo y 2 supuestos en 4 horas como máximo.
- **Contenido inicial:** 10 preguntas y 4 supuestos, con su guion y sus fuentes.
- **Corrección con Codex,** solo como opción posterior: orienta, pero no sustituye a un preparador.

**Terminada cuando** se puede hacer cada ejercicio completo, guardarlo y ver la evolución.

## Lo que depende de ti

| Qué | Para cuándo | Si no lo decides |
| --- | --- | --- |
| Presentar la solicitud con tasa, anexo I firmado, vida laboral y méritos | 7 de enero | Quedas fuera, o sin puntos de méritos |
| Dónde va la segunda copia: iCloud Drive o disco externo | Fase 0 | iCloud Drive, si das permiso |
| Si tienes temario propio, subirlo | Fase 4; mejor, desde la 1 | Se usan normas y guías oficiales |
| Hacer la prueba inicial | Al acabar la fase 2 | El plan diario empieza a ciegas |
| Pedir a Carmona el cuestionario de junio de 2025 | Cuando quieras | Seguimos sin él |

## Riesgos

| Riesgo | Cómo se reduce |
| --- | --- |
| El examen llega antes de acabar | El orden pone delante lo que más nota da. La fase 5 no empieza hasta cerrar la 3 |
| Preguntas generadas con errores | Cita literal obligatoria, segunda lectura, revisión por tema y botón para retirarlas |
| Las normas cambian | Cada pregunta cita su norma. Las de ENS, ENI y protección de datos se revisan antes del examen |
| Mejorar la app en vez de estudiar | Cada fase deja algo utilizable. Ninguna obliga a parar |

## Fuera de este plan

Modelo gratuito local, reconocimiento de PDF escaneados y despliegue en internet.
