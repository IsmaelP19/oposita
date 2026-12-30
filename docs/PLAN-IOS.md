# Plan para llevar Oposita al iPhone

Escrito el 27 de diciembre de 2026. **Estado: fases 1, 2 y 3 terminadas; la 4,
publicada, falta comprobar en el iPhone que una actualización conserva los datos. La 5, programada y probada con copias
de los datos, ya está activa en el Mac, y falta comprobarla en el iPhone.**

Objetivo: estudiar en el iPhone sin conexión y sin depender del Mac, con las pantallas actuales, instalando la
aplicación desde SideStore como Finance. Uso propio.

**Desde el 30 de diciembre de 2026 se instala con SideInstaller**, que lee la misma fuente. Donde este plan dice SideStore,
vale para los dos.

## Resumen

| Fase | Qué consigue | Tamaño | Se puede parar aquí |
| --- | --- | --- | --- |
| 0. Prueba mínima | Saber si funciona en tu iPhone antes de invertir más | Pequeño | Sí, si algo falla |
| 1. Copia en JSON | El Mac exporta e importa banco y progreso en un formato que el iPhone entiende | Medio | Sí, ya sirve como copia legible |
| 2. Motor local | Tests, corrección, repasos y estadísticas sin servidor | **Grande** | No, aún no se ve nada |
| 3. Aplicación | Primera versión para estudiar a diario | Medio | Sí |
| 4. Publicación | Actualizar desde SideStore, como Finance | Pequeño | Sí |
| 5. Combinar avances | Estudiar en los dos sitios sin perder nada | Medio | Fin |

La fase 2 concentra la mayor parte del trabajo y del riesgo. Hasta usar la fase 5 en los dos sitios, restaurar
una copia **sustituye** el progreso del dispositivo: conviene estudiar solo en uno.

## Cómo quedaría

```text
Pantallas de Angular (las mismas)
        │  peticiones a /api/…
        ├── en el Mac:    servidor NestJS → PostgreSQL
        └── en el iPhone: motor local     → SQLite dentro de la aplicación
                                 │
                 copias en una carpeta de iCloud Drive
```

Las pantallas ya piden todos los datos con el `HttpClient` de Angular. En el iPhone, un interceptor atiende esas mismas
peticiones con el motor local, con las mismas respuestas y los mismos errores. Así las pantallas casi no cambian.

### Decisiones

| Decisión | Por qué |
| --- | --- |
| **Capacitor 9**, en una carpeta `mobile/` | Aprovecha la web y pide Xcode 27, que ya tienes |
| **SQLite** para los datos del iPhone, el que ya trae iOS | Sin complementos de terceros. Guarda cada respuesta al momento y no depende del almacenamiento del navegador, que iOS puede borrar. Casi todas las consultas de estadísticas se adaptan sin rehacerlas |
| **No llevar PostgreSQL al iPhone** (PGlite) | Permitiría reutilizar más servidor, pero pesa mucho, Prisma no documenta su uso en el navegador y hay fallos de memoria conocidos en iOS con tecnología parecida |
| **El banco se gestiona solo en el Mac** | Importar, generar con IA, editar, retirar y eliminar preguntas no se llevan al iPhone. Allí se consulta y se avisa de las que están mal |
| **La aplicación se publica sin preguntas** | La descarga es pública. El banco se carga desde tu iCloud |
| **Cada dispositivo escribe solo su archivo** | Evita que iCloud cree versiones en conflicto |
| **Finance no se toca** | Se usa a diario. Oposita copia su forma de publicar, pero es otra aplicación, con su propio identificador, repositorio, fuente de SideStore y carpeta de iCloud |
| **Sin widget en la primera versión** | Menos piezas que firmar y renovar |

## Fase 0. Prueba mínima

Un prototipo desechable que responda a lo que no se puede saber desde el código.

El prototipo está en `mobile/` y `frontend/src/mobile/`. `mobile/make-ipa.sh` genera el archivo para SideStore. Los
datos inventados se quitaron en la fase 2 y la página de comprobaciones, en la 3.

- Abrir las pantallas actuales dentro de una aplicación de iOS, con datos de ejemplo.
- Instalarla en tu iPhone con SideStore, a partir de un archivo generado en el Mac.
- Elegir una carpeta de iCloud Drive y leer un archivo de ella, también después de cerrar y volver a abrir. Finance ya
  lo hace en Swift; aquí se adapta como un complemento pequeño.
- Guardar un dato en SQLite y comprobar que sigue ahí tras renovar la firma.

**Terminada cuando** las cuatro cosas funcionan en el iPhone real; el simulador no basta. **Si falla** la carpeta de
iCloud, se usa el selector de archivos de iOS en cada copia. Si falla lo demás, se replantea hacerla nativa.

## Fase 1. Copia en JSON

Las copias diarias son volcados de PostgreSQL, que el iPhone no puede leer. Se mantienen como están y se añade otra.

- Formato con número de versión y dos partes: **banco** (oposición, temas, resúmenes, preguntas y simulacros) y
  **progreso** (tests, repasos, favoritas y fecha de examen). Conserva los identificadores, para poder combinar después.
- Exportar e importar desde *Ajustes* en el Mac. Importar pide confirmación y antes guarda una copia de seguridad.
- Copia automática en la carpeta *Oposita iPhone* de iCloud (`oposita-mac.json`), cada hora si algo ha cambiado.
- Sin contraseñas, correo ni sesiones de acceso.

**Terminada cuando** exportar e importar en una base vacía deja los mismos datos, las mismas estadísticas y los mismos
repasos pendientes, comprobado con pruebas automáticas.

## Fase 2. Motor local

- **Compartir las reglas que ya son independientes:** intervalos de repaso, plan diario, sorteo de preguntas, nota y
  temas flojos. Se usan los mismos archivos, no una copia. Hay que separar antes lo que depende del servidor, como
  el sorteo aleatorio (`node:crypto`) y los errores (NestJS), y ajustar las imágenes de Docker, que hoy construyen
  servidor y web por separado.
- **Rehacer sobre SQLite** la creación y corrección de tests, el registro de repasos y las estadísticas.
- **Atender las peticiones de estudio**, unas 20: sesión de usuario, oposición, plan, tests, repaso, favoritas, fecha de
  examen, estadísticas, lectura de temas y borrar el progreso.
- **Pasar las mismas pruebas** al servidor y al motor local. Es lo que garantiza que los dos corrigen y puntúan igual.
- El código del motor no debe llegar a la web del Mac.

**Terminada cuando** las pruebas de estudio pasan en los dos y, con una copia del mismo progreso, «Hoy» y «Progreso»
muestran los mismos datos.

Hecho así: el motor está en `backend/src/local`, junto a las reglas que comparte, y no hizo falta cambiar las imágenes de
Docker. Las pruebas comunes están en `backend/test/study.e2e-spec.ts`. No incluye leer los documentos subidos, porque la
copia no los lleva.

## Fase 3. Aplicación

- Primer arranque: elegir la carpeta de iCloud y cargar el banco. Sin copia, explica cómo crearla en el Mac.
- *Ajustes* del iPhone: última copia, copiar ahora, restaurar y actualizar el banco. Actualizar el banco conserva el
  progreso.
- Copia automática al terminar un test, sin depender de que iOS dé permiso para trabajar en segundo plano.
- Quitar lo que no aplica: contraseña, instalación como web, banco de preguntas y su parte de la guía.
- Adaptar márgenes, teclado, enlaces externos, tema claro y oscuro, icono y pantalla de inicio.
- Un simulacro con tiempo debe cerrarse bien aunque la aplicación haya estado cerrada, como ahora.

**Terminada cuando** puedes hacer en modo avión la prueba inicial, un repaso y un simulacro, cerrar la aplicación a
mitad y continuar, y restaurar tu copia tras reinstalarla.

Hecho así: en la carpeta de iCloud, el Mac escribe `oposita-mac.json` y el iPhone, `oposita-iphone.json`. Antes de
restaurar o de borrar el progreso, lo que había pasa a `oposita-iphone-anterior.json`. La copia se hace al terminar o
descartar un test y al salir de la aplicación; si iOS la cierra antes, se hace al volver a abrirla. En el iPhone solo se
usa en vertical.

## Fase 4. Publicación

- Fuente propia, que se añade en SideStore junto a la de Finance. El repositorio de Finance no se modifica.
- Identificador propio, `com.getincouch.Oposita`, el mismo desde el prototipo de la fase 0. Así SideStore la instala al
  lado de Finance, nunca encima, y el prototipo no ocupa otro hueco.
- La fuente es `https://ismaelp19.github.io/oposita/source.json`. SideStore solo descarga de sitios públicos, así que el
  repositorio tiene que serlo. La aplicación va en una Release, y su icono y `source.json`, en la rama `gh-pages`.
- Se publica desde el Mac con `npm run publish --prefix mobile`, no desde GitHub como Finance. Así cada versión se compara
  antes con tu banco, que no está en GitHub, y no se publica si contiene alguna pregunta, explicación o resumen.
- Las pantallas para administrar el banco no van en la aplicación del iPhone.

**Terminada cuando** una versión nueva aparece en SideStore, al actualizar se conserva el progreso, y Finance sigue
instalada, con sus datos y recibiendo sus propias actualizaciones.

## Fase 5. Combinar avances

- Cada dispositivo lee el archivo del otro e incorpora los tests **cerrados** que no tenía, también los abandonados,
  porque sus respuestas cuentan. Uno a medias se queda donde se empezó.
- Si una pregunta solo se ha respondido en un sitio, se toma su estado. Si se ha respondido en los dos, se recalcula su
  repaso con todas las respuestas en orden.
- Las favoritas y la fecha de examen se toman del último cambio.
- «Borrar mi progreso» se propaga: lo borrado no vuelve al combinar.
- El banco siempre va del Mac al iPhone.
- Antes de combinar se guarda una copia, y repetirlo no duplica nada.

**Terminada cuando** estudiar por separado en los dos y combinar, en cualquier orden, da el mismo resultado en ambos.

Hecho así: el iPhone combina al abrirse, si el Mac ha dejado una copia nueva, y con *Combinar ahora* en *Ajustes*. El Mac
lo hace con la tarea de las copias, en cuanto cambia el archivo del iPhone o cada 15 minutos, y también a mano desde
*Ajustes*. Hace falta que el Mac esté encendido, con Docker. Lo que había antes queda en
`oposita-iphone-antes-de-combinar.json` y en `backups/merges/`.

- Las respuestas de un test a medias ya cuentan para los repasos del otro dispositivo. El test pasa cuando se cierra.
- Restaurar una copia no quita lo que tenga el otro: vuelve al combinar. Sí deshace un «Borrar mi progreso», en los dos.
- Después se añadió la consulta del banco en el iPhone, con la respuesta oculta hasta pedirla, y los avisos de preguntas
  que están mal. Se combinan como las favoritas: vale el último cambio, y uno ya revisado no vuelve.
- El orden se decide por la hora de cada dispositivo. Con un reloj mal puesto, puede ganar el cambio equivocado.

## Riesgos

| Riesgo | Qué se hace |
| --- | --- |
| El Mac y el iPhone calculan distinto | Las mismas reglas y las mismas pruebas para los dos |
| Publicar tus preguntas por error | Aplicación vacía y comprobación en cada publicación |
| Una copia antigua pisa avances recientes | Mostrar fecha y contenido antes de restaurar, y copia previa |
| La firma caduca a los 7 días | Renovar en SideStore. No borrar la aplicación: se borrarían los datos |
| Solo caben 3 aplicaciones activas con un Apple ID gratuito | SideStore, Finance y Oposita ocupan las tres. Antes de la fase 0 se comprueba que hay un hueco libre; si no, no se desactiva Finance |
| Cada mejora futura puede tocar dos motores | Las pruebas comunes avisan si uno se queda atrás |

## Lo que haría falta de ti

- **Fase 0:** el iPhone, SideStore funcionando e instalar el prototipo.
- **Fase 4:** añadir la fuente en SideStore.
- Tu Apple ID solo lo usas tú en SideStore; no hace falta en el proyecto ni en GitHub.

## Fuera de este plan

App Store, Android, widget, notificaciones, generar preguntas desde el iPhone y sincronización instantánea.
