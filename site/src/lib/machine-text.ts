/**
 * Text for machine fields: the page title, meta description, Open Graph and Twitter tags, image alt text and the
 * schema.org names. Decision D-2 (2026-10-29) dropped the ™ from these; the owner's brand rule says the product is
 * written CustomDomain™ every time it is the brand, and customdomain.ai already puts the mark in its titles, so D-2 is
 * retired (2026-12-18). Machine fields now carry the same text as the page. Only surrounding white space is trimmed.
 */

/** The text for a machine field. */
export function machineText(text: string): string;
export function machineText(text: string | undefined): string | undefined;
export function machineText(text: string | undefined): string | undefined {
  return text?.trim();
}
