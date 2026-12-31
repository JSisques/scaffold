/** A kebab-case name in the shapes that code writes it. */
export interface IName {
  /** `invoice-line` */
  kebab: string;
  /** `InvoiceLine` */
  pascal: string;
  /** `invoiceLine` */
  camel: string;
  /** `INVOICE_LINE` */
  constant: string;
  /** `invoice line` */
  words: string;
}

const capitalize = (word: string) =>
  word.charAt(0).toUpperCase() + word.slice(1);

export function toName(kebab: string): IName {
  const parts = kebab.split("-");
  const pascal = parts.map(capitalize).join("");
  return {
    kebab,
    pascal,
    camel: pascal.charAt(0).toLowerCase() + pascal.slice(1),
    constant: parts.join("_").toUpperCase(),
    words: parts.join(" "),
  };
}

/** `dueAt` as `due-at`, the name of its files. */
export const toKebab = (camel: string) =>
  camel.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

/** `an invoice`, `a note`. */
export const aOrAn = (words: string) =>
  `${/^[aeiou]/.test(words) ? "an" : "a"} ${words}`;
