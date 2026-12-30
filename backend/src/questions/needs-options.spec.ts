import { needsOptions } from './needs-options.js';

describe('needsOptions', () => {
  it.each([
    '¿Cuál de las siguientes capacidades tiene un EDR?',
    '¿Cuál de estas direcciones IPv4 es privada?',
    'Señale la afirmación FALSA:',
    '¿Qué consulta es correcta?',
    'Todos son activos, pero uno NO. ¿Cuál?',
    'Sobre los cables de red, es falso que:',
    'El equipo no arranca. Para ello:',
    '(marque la respuesta errónea)',
  ])('shows the options of «%s»', (statement) => {
    expect(needsOptions(statement)).toBe(true);
  });

  it.each([
    '¿Qué puerto TCP usa LDAPS?',
    '¿Cuál es la función principal de un NAS?',
    'Un cortafuegos sirve para:',
    'El ping responde correctamente, pero no abre la web. ¿Qué revisas?',
  ])('can hide those of «%s»', (statement) => {
    expect(needsOptions(statement)).toBe(false);
  });
});
