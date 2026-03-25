'use strict';

// ============================================================
// SITE-SPECIFIC SELECTORS
// ============================================================
const SITE_SELECTORS = {
  'chatgpt.com':          ['#prompt-textarea', 'div[contenteditable="true"]'],
  'chat.openai.com':      ['#prompt-textarea', 'div[contenteditable="true"]'],
  'claude.ai':            ['div[contenteditable="true"].ProseMirror', 'div[contenteditable="true"]', '[contenteditable]'],
  'gemini.google.com':    ['.ql-editor', 'div[contenteditable="true"]', 'rich-textarea div[contenteditable]'],
  'www.perplexity.ai':    ['textarea[placeholder]', 'textarea', 'div[contenteditable="true"]'],
  'chat.deepseek.com':    ['#chat-input', 'textarea', 'div[contenteditable="true"]'],
  'grok.com':             ['textarea', 'div[contenteditable="true"]'],
};

// ============================================================
// FIND ACTIVE INPUT
// ============================================================
function findActiveInput() {
  const host = window.location.hostname;
  const siteSelectors = SITE_SELECTORS[host] || [];

  // 1. Try site-specific selectors first (in priority order)
  for (const selector of siteSelectors) {
    try {
      const el = document.querySelector(selector);
      if (el && isVisible(el)) return el;
    } catch (_) {}
  }

  // 2. Generic fallback: ProseMirror editors
  const proseMirror = document.querySelector('.ProseMirror[contenteditable="true"]');
  if (proseMirror && isVisible(proseMirror)) return proseMirror;

  // 3. Generic fallback: Quill editors
  const quill = document.querySelector('.ql-editor[contenteditable="true"]');
  if (quill && isVisible(quill)) return quill;

  // 4. Generic fallback: any visible contenteditable (prefer largest)
  const contenteditables = Array.from(
    document.querySelectorAll('[contenteditable="true"]')
  ).filter(isVisible);
  if (contenteditables.length > 0) {
    return contenteditables.reduce((best, el) =>
      el.offsetWidth * el.offsetHeight > best.offsetWidth * best.offsetHeight ? el : best
    );
  }

  // 5. Generic fallback: any visible textarea
  const textareas = Array.from(document.querySelectorAll('textarea')).filter(isVisible);
  if (textareas.length > 0) {
    return textareas.reduce((best, el) =>
      el.offsetWidth * el.offsetHeight > best.offsetWidth * best.offsetHeight ? el : best
    );
  }

  return null;
}

function isVisible(el) {
  if (!el) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
    return false;
  }
  if (el.offsetWidth === 0 && el.offsetHeight === 0) return false;
  return true;
}

// ============================================================
// TEXT INSERTION
// ============================================================
function insertText(text) {
  const el = findActiveInput();
  if (!el) return { success: false, error: 'Could not find a chat input on this page' };

  try {
    el.focus();

    // ── Strategy 1: contenteditable div (ChatGPT, Claude, Gemini) ──
    if (el.getAttribute('contenteditable') === 'true' || el.isContentEditable) {
      // Move caret to end
      const selection = window.getSelection();
      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(el);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
      }

      // Try execCommand (works in most Chrome versions)
      const inserted = document.execCommand('insertText', false, text);

      if (!inserted) {
        // execCommand failed — use InputEvent (works with some frameworks)
        const inputEvent = new InputEvent('input', {
          bubbles: true,
          cancelable: true,
          inputType: 'insertText',
          data: text,
        });
        el.dispatchEvent(inputEvent);
      }

      // Dispatch additional events to trigger React / Vue state updates
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));

      return { success: true };
    }

    // ── Strategy 2: textarea / input ──
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
      const start = el.selectionStart != null ? el.selectionStart : el.value.length;
      const end   = el.selectionEnd   != null ? el.selectionEnd   : el.value.length;
      const current = el.value;
      const newValue = current.substring(0, start) + text + current.substring(end);

      // Use native setter so React's synthetic event system picks up the change
      const descriptor =
        Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value') ||
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');

      if (descriptor && descriptor.set) {
        descriptor.set.call(el, newValue);
      } else {
        el.value = newValue;
      }

      const newCaret = start + text.length;
      el.setSelectionRange(newCaret, newCaret);

      el.dispatchEvent(new Event('input',  { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));

      // React-specific: trigger synthetic change
      const nativeInputEvent = new InputEvent('input', {
        bubbles: true,
        cancelable: true,
        inputType: 'insertText',
        data: text,
      });
      el.dispatchEvent(nativeInputEvent);

      return { success: true };
    }

    return { success: false, error: 'Unsupported input element type' };
  } catch (err) {
    return { success: false, error: err.message || 'Insertion threw an exception' };
  }
}

// ============================================================
// MESSAGE LISTENER
// ============================================================
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === 'INSERT_PROMPT') {
    const result = insertText(message.text || '');
    sendResponse(result);
    return false; // Synchronous response
  }
});
