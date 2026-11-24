import { FRENCH, FRENCH_PATTERNS } from './fr';

// Switches the page between English and French by translating its text in place. The pages are
// written in English; the dictionary covers the client journey. Anything not in it stays English.
export type Language = 'en' | 'fr';

const storageKey = 'duuo-language';
const ATTRIBUTES = ['placeholder', 'title', 'aria-label', 'alt'];

// The English each text node or attribute had, so switching back restores it exactly.
const originalText = new WeakMap<Text, string>();
const originalAttributes = new WeakMap<Element, Map<string, string>>();

let language: Language = 'en';
let observer: MutationObserver | null = null;
const listeners = new Set<(language: Language) => void>();

export function translateText(english: string): string | null {
  const trimmed = english.trim().replace(/\s+/g, ' ');
  if (!trimmed || !/[A-Za-z$]/.test(trimmed)) return null;
  const exact = FRENCH[trimmed];
  if (exact !== undefined) return english.replace(english.trim(), exact);
  for (const [pattern, translate] of FRENCH_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match) return english.replace(english.trim(), translate(...match.slice(1)));
  }
  // Form errors read "Field name: what to fix"; translate each half.
  const separator = trimmed.indexOf(': ');
  if (separator > 0) {
    const field = translateText(trimmed.slice(0, separator));
    const message = translateText(trimmed.slice(separator + 2));
    if (field !== null && message !== null) return english.replace(english.trim(), `${field.trim()} : ${message.trim()}`);
  }
  return null;
}

function shouldSkip(node: Node) {
  const parent = node.parentElement;
  return !parent || parent.closest('script, style, [data-no-translate]') !== null;
}

function translateTextNode(node: Text) {
  if (shouldSkip(node)) return;
  const current = node.nodeValue ?? '';
  const stored = originalText.get(node);
  // React may have replaced our French with new English; that becomes the new original.
  const english = stored !== undefined && translateText(stored) === current ? stored : current;
  originalText.set(node, english);
  const french = translateText(english);
  if (french !== null && french !== current) node.nodeValue = french;
}

function translateAttributes(element: Element) {
  if (element.closest('[data-no-translate]')) return;
  for (const name of ATTRIBUTES) {
    const current = element.getAttribute(name);
    if (!current) continue;
    const stored = originalAttributes.get(element)?.get(name);
    const english = stored !== undefined && translateText(stored) === current ? stored : current;
    if (!originalAttributes.has(element)) originalAttributes.set(element, new Map());
    originalAttributes.get(element)!.set(name, english);
    const french = translateText(english);
    if (french !== null && french !== current) element.setAttribute(name, french);
  }
}

function translateTree(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) {
    translateTextNode(root as Text);
    return;
  }
  if (!(root instanceof Element)) return;
  translateAttributes(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) translateTextNode(node as Text);
    else translateAttributes(node as Element);
  }
}

function restoreTree(root: Element) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) {
      const english = originalText.get(node as Text);
      if (english !== undefined && translateText(english) === node.nodeValue) node.nodeValue = english;
    } else {
      const attributes = originalAttributes.get(node as Element);
      attributes?.forEach((english, name) => {
        if (translateText(english) === (node as Element).getAttribute(name)) (node as Element).setAttribute(name, english);
      });
    }
  }
}

function startObserving() {
  observer?.disconnect();
  observer = new MutationObserver((mutations) => {
    observer?.disconnect();
    for (const mutation of mutations) {
      if (mutation.type === 'characterData') translateTextNode(mutation.target as Text);
      else if (mutation.type === 'attributes') translateAttributes(mutation.target as Element);
      else mutation.addedNodes.forEach(translateTree);
    }
    observe();
  });
  observe();
}

function observe() {
  observer?.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTRIBUTES,
  });
}

export function setLanguage(next: Language) {
  language = next;
  try {
    localStorage.setItem(storageKey, next);
  } catch {
    // The choice still applies for this visit.
  }
  document.documentElement.lang = next === 'fr' ? 'fr-CA' : 'en';
  if (next === 'fr') {
    translateTree(document.body);
    startObserving();
  } else {
    observer?.disconnect();
    observer = null;
    restoreTree(document.body);
  }
  listeners.forEach((listener) => listener(next));
}

export function getLanguage() {
  return language;
}

export function onLanguageChange(listener: (language: Language) => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function startTranslator() {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(storageKey);
  } catch {
    // Start in English if storage is blocked.
  }
  if (saved === 'fr') setLanguage('fr');
}
