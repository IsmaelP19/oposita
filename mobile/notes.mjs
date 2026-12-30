/**
 * What the user reads about each version when installing it. SideInstaller
 * shows it as Markdown: headings, lists and bold. A version cannot be published without its notes.
 */
export const NOTES = {
  '1.1.3': `
## Forma de responder
- **Seguro, dudo o al azar:** dilo antes de responder. Lo que aciertas al azar vuelve al día siguiente.
- **Simulacros:** el resultado muestra cuántos puntos has ganado o perdido por arriesgar.
- **Responder de memoria:** las opciones salen tapadas hasta que las pides, en Practicar y en Repaso.
- **Motivo del fallo:** no lo sabías, leíste mal o confundiste conceptos. Progreso muestra cuál se repite más.`,
  '1.1.2': `
- Pantalla con todos los temas, con buscador.
- Pantalla con todas las tarjetas, también con buscador.`,
  '1.1.1': `
- Las tarjetas del Mac llegan también a los dispositivos que ya tenían su copia.`,
  '1.1.0': `
- **Tarjetas:** puertos, plazos y artículos para repasar en ratos cortos.
- **iPad:** pantallas adaptadas, en vertical y en horizontal, y avances en común con el iPhone y el Mac.`,
  '1.0.4': `
- Cada pregunta explica también por qué no valen las otras opciones.`,
  '1.0.3': `
- Consulta del banco de preguntas, con buscador y filtros.
- Aviso «Está mal» para corregir una pregunta en el Mac.
- Icono nuevo.`,
  '1.0.2': `
- El iPhone y el Mac combinan sus avances.`,
  '1.0.1': `
- Primera versión publicada.`,
};

export function notesOf(version) {
  const notes = NOTES[version]?.trim();
  if (!notes) throw new Error(`Faltan las novedades de la ${version} en mobile/notes.mjs.`);
  return notes;
}
