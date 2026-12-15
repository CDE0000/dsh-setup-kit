/**
 * Host half of the composer skill picker.
 *
 * The entry is a browser-only contribution: it inserts draft text, so no Host
 * service, tool, or configuration is needed. This module exists because every
 * bundle patch inserts a Host row; keeping it inert makes the Client module the
 * only active part.
 */
export function apply() {}
