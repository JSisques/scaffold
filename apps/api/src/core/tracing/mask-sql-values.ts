// A quoted name, which stays, or a value: a string or a number.
const NAME_OR_VALUE = /"(?:[^"]|"")*"|(?:\bE)?'(?:[^']|'')*'|\b\d[\w.]*/g;

/**
 * Changes the values of a statement to `?`. MikroORM writes them in its text,
 * where it doubles every quote, instead of sending them apart.
 */
export function maskSqlValues(text: string): string {
  return text.replace(NAME_OR_VALUE, (token) =>
    token.startsWith('"') ? token : "?",
  );
}
