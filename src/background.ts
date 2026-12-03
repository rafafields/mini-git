// Color de fondo de la terminal (OSC 11), para elegir la paleta de texto.
// mini-git pregunta al arrancar; la respuesta llega por la entrada como
// ESC ] 11 ; rgb:RRRR/GGGG/BBBB y termina en BEL o en ESC \.
// Si la terminal no contesta, se queda la paleta de fondo oscuro.

export const BG_QUERY = '\x1b]11;?\x07';

/** ¿Fondo claro? A partir del cuerpo de la respuesta ("rgb:ffff/ffff/ffff"); null si no se entiende. */
export function isLightBackground(spec: string): boolean | null {
  const m = /^rgba?:([0-9a-f]{1,4})\/([0-9a-f]{1,4})\/([0-9a-f]{1,4})/i.exec(spec.trim());
  if (!m) return null;
  const [r, g, b] = [m[1], m[2], m[3]].map((h) => parseInt(h, 16) / (16 ** h.length - 1));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5;
}
