/**
 * Escape user input before building a RegExp from it.
 * Without this, a search like "c++" or "(" throws "Invalid regular expression"
 * and the endpoint answers 500 instead of just returning no matches.
 */
export const escapeRegex = (value = '') =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Case-insensitive "contains" RegExp for a search term (also safe if the query string repeated the key). */
export const containsRegex = (value = '') => new RegExp(escapeRegex(String(value).trim()), 'i');
