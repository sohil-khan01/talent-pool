/**
 * One toast system for the whole website. It lives outside React, so it can be called from any component,
 * helper or API function:
 *
 *     import { toast } from '../utils/toast';
 *     toast.success('Saved');   toast.error('Could not save');   toast.warning('...');   toast.info('...');
 *
 * <GlobalToaster /> (mounted once in App.jsx) shows them. The old `useToast()` hook still works and now
 * feeds this same system, so every page shows its messages in the same place and style.
 */
const MAX_VISIBLE = 5;
const DEDUPE_MS = 800;

let items = [];
let nextId = 1;
const listeners = new Set();
const recent = new Map(); // "type|message" -> time it was last shown

const emit = () => listeners.forEach((fn) => fn(items));

/** Whatever was passed (string, Error, API error object) as one readable sentence. */
const asText = (message) => {
  if (message instanceof Error) return message.message || 'Something went wrong';
  if (message && typeof message === 'object') return String(message.message || message.error || 'Something went wrong');
  return String(message ?? '').trim();
};

const show = (type, message, duration) => {
  const text = asText(message);
  if (!text) return null;
  const key = `${type}|${text}`;
  const now = Date.now();
  if (now - (recent.get(key) || 0) < DEDUPE_MS) return null;      // the same message twice in a blink is one toast
  recent.set(key, now);
  const id = nextId++;
  const ms = duration ?? (type === 'error' ? 6000 : 4000);        // errors stay a little longer
  items = [...items.slice(-(MAX_VISIBLE - 1)), { id, type, message: text, duration: ms }];
  emit();
  return id;
};

export const toast = {
  success: (message, duration) => show('success', message, duration),
  error: (message, duration) => show('error', message, duration),
  warning: (message, duration) => show('warning', message, duration),
  info: (message, duration) => show('info', message, duration),
};

export const toastStore = {
  subscribe(fn) { listeners.add(fn); fn(items); return () => listeners.delete(fn); },
  remove(id) { items = items.filter((t) => t.id !== id); emit(); },
};

// `useToast()` keeps its old shape, but the toasts are drawn by <GlobalToaster />, so the list it returns is always empty.
const NO_TOASTS = [];
const noop = () => {};
export const useToast = () => ({ toasts: NO_TOASTS, toast, remove: noop });
