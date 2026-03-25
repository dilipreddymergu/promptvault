'use strict';

/**
 * Generate a UUID v4
 * @returns {string}
 */
function generateId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Format a timestamp as "Mar 24, 2026"
 * @param {number} timestamp
 * @returns {string}
 */
function formatDate(timestamp) {
  const date = new Date(timestamp);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Extract all unique {{variable_name}} patterns from a prompt body.
 * Returns them in the order they first appear.
 * @param {string} promptBody
 * @returns {string[]}
 */
function extractVariables(promptBody) {
  const regex = /\{\{([a-zA-Z0-9_]+)\}\}/g;
  const seen = new Set();
  const result = [];
  let match;
  while ((match = regex.exec(promptBody)) !== null) {
    if (!seen.has(match[1])) {
      seen.add(match[1]);
      result.push(match[1]);
    }
  }
  return result;
}

/**
 * Replace all {{variable_name}} occurrences with values from the map.
 * @param {string} promptBody
 * @param {Object} variableMap  { variable_name: "value" }
 * @returns {string}
 */
function fillVariables(promptBody, variableMap) {
  return promptBody.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (match, key) => {
    return Object.prototype.hasOwnProperty.call(variableMap, key)
      ? variableMap[key]
      : match;
  });
}

/**
 * Truncate text to maxLength, appending ellipsis if needed.
 * @param {string} text
 * @param {number} maxLength
 * @returns {string}
 */
function truncate(text, maxLength) {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 1) + '…';
}

/**
 * Standard debounce — returns a function that delays invoking fn by delay ms.
 * @param {Function} fn
 * @param {number} delay
 * @returns {Function}
 */
function debounce(fn, delay) {
  let timer = null;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

/**
 * Fuzzy match — returns true if every word in query appears somewhere
 * in text (case-insensitive).
 * @param {string} query
 * @param {string} text
 * @returns {boolean}
 */
function fuzzyMatch(query, text) {
  if (!query) return true;
  const lower = text.toLowerCase();
  const words = query.toLowerCase().trim().split(/\s+/);
  return words.every((word) => lower.includes(word));
}

/**
 * Trigger a JSON file download.
 * @param {*} data  — anything JSON-serialisable
 * @param {string} filename
 */
function exportToJson(data, filename) {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'promptvault-export.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Read a JSON file and return the parsed data with basic validation.
 * @param {File} file
 * @returns {Promise<{prompts: any[], categories: string[]}>}
 */
function importFromJson(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        // Validate structure
        if (typeof parsed !== 'object' || parsed === null) {
          return reject(new Error('Invalid JSON: not an object'));
        }
        // Accept either { prompts, categories } object or a bare array of prompts
        let prompts, categories;
        if (Array.isArray(parsed)) {
          prompts = parsed;
          categories = [];
        } else {
          prompts = parsed.prompts;
          categories = parsed.categories || [];
        }
        if (!Array.isArray(prompts)) {
          return reject(new Error('Invalid format: prompts must be an array'));
        }
        // Validate each prompt has at minimum id, title, body
        const valid = prompts.every(
          (p) =>
            p &&
            typeof p === 'object' &&
            typeof p.title === 'string' &&
            typeof p.body === 'string'
        );
        if (!valid) {
          return reject(
            new Error('Invalid format: each prompt must have title and body fields')
          );
        }
        resolve({ prompts, categories });
      } catch (err) {
        reject(new Error('Could not parse JSON file: ' + err.message));
      }
    };
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsText(file);
  });
}

/**
 * Format a variable name for display: underscores → spaces, title case.
 * @param {string} name
 * @returns {string}
 */
function formatVariableName(name) {
  return name
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Wrap chrome.storage.local.get in a Promise.
 * @param {string|string[]|null} keys
 * @returns {Promise<Object>}
 */
function storageGet(keys) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(keys, (result) => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else {
        resolve(result);
      }
    });
  });
}

/**
 * Wrap chrome.storage.local.set in a Promise.
 * @param {Object} data
 * @returns {Promise<void>}
 */
function storageSet(data) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set(data, () => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else {
        resolve();
      }
    });
  });
}
