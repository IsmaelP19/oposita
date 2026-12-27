/** Without accents or capitals, so that «direccion» finds «Dirección». */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Whether the text has every word of the search, in any order. */
export function matches(text: string, search: string): boolean {
  const target = plain(text);
  return plain(search)
    .split(/\s+/)
    .every((word) => target.includes(word));
}
