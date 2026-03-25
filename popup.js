'use strict';

// ============================================================
// CATEGORY CONFIG
// ============================================================
const CATEGORY_TAB_DEFS = [
  { label: 'All',        key: 'All',       icon: '🗂️' },
  { label: 'Favorites',  key: 'Favorites', icon: '⭐' },
  { label: 'Coding',     key: 'Coding',    icon: '💻' },
  { label: 'Writing',    key: 'Writing',   icon: '✍️' },
  { label: 'Marketing',  key: 'Marketing', icon: '📊' },
  { label: 'Data',       key: 'Data',      icon: '🗄️' },
  { label: 'Image Gen',  key: 'Image Gen', icon: '🎨' },
  { label: 'Custom',     key: 'Custom',    icon: '📁' },
];

// ============================================================
// STATE
// ============================================================
const state = {
  prompts: [],
  categories: [],
  currentCategory: 'All',
  searchQuery: '',
  editingPromptId: null,
  pendingInsertPrompt: null,   // prompt waiting for variable fill
  pendingInsertAction: 'insert', // 'insert' | 'copy'
};

// ============================================================
// DOM REFS — cached after DOMContentLoaded
// ============================================================
let $ = {};

function cacheRefs() {
  $ = {
    searchInput:          document.getElementById('search-input'),
    searchClear:          document.getElementById('search-clear'),
    categoryTabs:         document.getElementById('category-tabs'),
    promptList:           document.getElementById('prompt-list'),
    newPromptBtn:         document.getElementById('new-prompt-btn'),
    importExportBtn:      document.getElementById('import-export-btn'),
    importExportDropdown: document.getElementById('import-export-dropdown'),
    exportBtn:            document.getElementById('export-btn'),
    importFileInput:      document.getElementById('import-file-input'),
    modalBackdrop:        document.getElementById('modal-backdrop'),
    // Prompt modal
    promptModal:          document.getElementById('prompt-modal'),
    promptModalTitle:     document.getElementById('prompt-modal-title'),
    promptModalClose:     document.getElementById('prompt-modal-close'),
    promptModalCancel:    document.getElementById('prompt-modal-cancel'),
    promptModalSave:      document.getElementById('prompt-modal-save'),
    promptTitleInput:     document.getElementById('prompt-title-input'),
    promptCategorySelect: document.getElementById('prompt-category-select'),
    newCategoryWrapper:   document.getElementById('new-category-wrapper'),
    newCategoryInput:     document.getElementById('new-category-input'),
    newCategoryConfirm:   document.getElementById('new-category-confirm'),
    newCategoryCancel:    document.getElementById('new-category-cancel'),
    promptBodyTextarea:   document.getElementById('prompt-body-textarea'),
    variablesSection:     document.getElementById('variables-section'),
    variablesList:        document.getElementById('variables-list'),
    promptTagsInput:      document.getElementById('prompt-tags-input'),
    // Variable modal
    variableModal:        document.getElementById('variable-modal'),
    variableModalTitle:   document.getElementById('variable-modal-title'),
    variableModalClose:   document.getElementById('variable-modal-close'),
    variableModalCancel:  document.getElementById('variable-modal-cancel'),
    variableModalInsert:  document.getElementById('variable-modal-insert'),
    variableModalBody:    document.getElementById('variable-modal-body'),
    // Toast
    toastContainer:       document.getElementById('toast-container'),
  };
}

// ============================================================
// STORAGE HELPERS
// ============================================================
async function loadData() {
  const result = await storageGet(['prompts', 'categories']);
  state.prompts    = result.prompts    || [];
  state.categories = result.categories || [...DEFAULT_CATEGORIES];
}

async function savePromptsToStorage() {
  await storageSet({ prompts: state.prompts });
}

async function saveCategoriesToStorage() {
  await storageSet({ categories: state.categories });
}

// ============================================================
// FILTERING
// ============================================================
function getFilteredPrompts() {
  let list = state.prompts;

  if (state.currentCategory === 'Favorites') {
    list = list.filter((p) => p.isFavorite);
  } else if (state.currentCategory !== 'All') {
    list = list.filter((p) => p.category === state.currentCategory);
  }

  if (state.searchQuery) {
    const q = state.searchQuery.toLowerCase();
    list = list.filter((p) => {
      const haystack = [
        p.title,
        p.body,
        (p.tags || []).join(' '),
        p.category,
      ].join(' ');
      return fuzzyMatch(q, haystack);
    });
  }

  return list;
}

function getCategoryCounts() {
  const counts = {};
  counts['All'] = state.prompts.length;
  counts['Favorites'] = state.prompts.filter((p) => p.isFavorite).length;
  for (const cat of state.categories) {
    counts[cat] = state.prompts.filter((p) => p.category === cat).length;
  }
  return counts;
}

// ============================================================
// RENDERING — CATEGORY TABS
// ============================================================
function renderCategoryTabs() {
  const counts = getCategoryCounts();
  const container = $.categoryTabs;
  container.innerHTML = '';

  // Built-in tabs
  CATEGORY_TAB_DEFS.forEach((def) => {
    const count = counts[def.key] !== undefined ? counts[def.key] : 0;
    const pill = buildTabPill(def.key, `${def.icon} ${def.label}`, count);
    container.appendChild(pill);
  });

  // Dynamic custom categories not already in CATEGORY_TAB_DEFS
  const builtinKeys = new Set(CATEGORY_TAB_DEFS.map((d) => d.key));
  state.categories.forEach((cat) => {
    if (!builtinKeys.has(cat)) {
      const count = counts[cat] !== undefined ? counts[cat] : 0;
      const pill = buildTabPill(cat, `📁 ${cat}`, count);
      container.appendChild(pill);
    }
  });
}

function buildTabPill(key, labelText, count) {
  const pill = document.createElement('button');
  pill.className = 'tab-pill' + (state.currentCategory === key ? ' active' : '');
  pill.setAttribute('role', 'tab');
  pill.setAttribute('aria-selected', state.currentCategory === key ? 'true' : 'false');
  pill.dataset.category = key;

  const span = document.createElement('span');
  span.textContent = labelText;
  pill.appendChild(span);

  const badge = document.createElement('span');
  badge.className = 'tab-count';
  badge.textContent = count;
  pill.appendChild(badge);

  return pill;
}

// ============================================================
// RENDERING — PROMPT LIST
// ============================================================
function renderPromptList() {
  const container = $.promptList;
  const filtered = getFilteredPrompts();

  if (state.prompts.length === 0) {
    container.innerHTML = renderEmptyStateHTML('vault');
    return;
  }

  if (filtered.length === 0) {
    if (state.searchQuery) {
      container.innerHTML = renderEmptyStateHTML('search');
    } else {
      container.innerHTML = renderEmptyStateHTML('category');
    }
    return;
  }

  // Render cards
  container.innerHTML = '';
  filtered.forEach((prompt) => {
    const card = buildPromptCard(prompt);
    container.appendChild(card);
  });
}

function renderEmptyStateHTML(type) {
  const configs = {
    vault: {
      icon: '🔐',
      title: 'Your vault is empty',
      sub: 'Click + New Prompt to get started',
      cta: true,
    },
    search: {
      icon: '🔍',
      title: 'No prompts match your search',
      sub: 'Try different keywords or clear the search',
      cta: false,
    },
    category: {
      icon: '📭',
      title: 'No prompts in this category yet',
      sub: 'Create a prompt and assign it to this category',
      cta: true,
    },
  };
  const cfg = configs[type] || configs.vault;
  return `
    <div class="empty-state">
      <div class="empty-icon">${cfg.icon}</div>
      <div class="empty-title">${cfg.title}</div>
      <div class="empty-sub">${cfg.sub}</div>
      ${cfg.cta ? '<button class="empty-cta" id="empty-cta-btn">＋ New Prompt</button>' : ''}
    </div>
  `;
}

function buildPromptCard(prompt) {
  const card = document.createElement('div');
  card.className = 'prompt-card';
  card.dataset.id = prompt.id;
  card.setAttribute('role', 'listitem');

  const tagsHTML = (prompt.tags || [])
    .slice(0, 3)
    .map((t) => `<span class="tag-pill">#${escapeHtml(t)}</span>`)
    .join('');

  const usageText = prompt.usageCount > 0 ? `Used ${prompt.usageCount}×` : '';

  card.innerHTML = `
    <div class="card-top">
      <div class="card-title">${escapeHtml(prompt.title)}</div>
      <button
        class="star-btn${prompt.isFavorite ? ' favorited' : ''}"
        data-action="favorite"
        data-id="${prompt.id}"
        aria-label="${prompt.isFavorite ? 'Remove from favorites' : 'Add to favorites'}"
        title="${prompt.isFavorite ? 'Remove from favorites' : 'Add to favorites'}"
      >${prompt.isFavorite ? '★' : '☆'}</button>
    </div>
    <div class="card-preview">${escapeHtml(truncate(prompt.body, 110))}</div>
    <div class="card-meta">
      <span class="category-pill">${escapeHtml(prompt.category || 'General')}</span>
      ${tagsHTML}
      ${usageText ? `<span class="usage-badge">${usageText}</span>` : ''}
    </div>
    <div class="card-actions">
      <button class="btn-insert" data-action="insert" data-id="${prompt.id}" aria-label="Insert prompt into AI chat">
        ↗ Insert
      </button>
      <button class="btn-copy" data-action="copy" data-id="${prompt.id}" aria-label="Copy prompt to clipboard">
        📋 Copy
      </button>
      <button class="btn-edit" data-action="edit" data-id="${prompt.id}" aria-label="Edit prompt" title="Edit">
        ✏️
      </button>
      <button class="btn-delete" data-action="delete" data-id="${prompt.id}" aria-label="Delete prompt" title="Delete">
        🗑️
      </button>
    </div>
  `;

  return card;
}

// ============================================================
// ACTIONS — FAVORITE TOGGLE
// ============================================================
async function toggleFavorite(id) {
  const idx = state.prompts.findIndex((p) => p.id === id);
  if (idx === -1) return;

  state.prompts[idx].isFavorite = !state.prompts[idx].isFavorite;
  state.prompts[idx].updatedAt = Date.now();

  try {
    await savePromptsToStorage();
    // Animate star button
    const starBtn = document.querySelector(`.star-btn[data-id="${id}"]`);
    if (starBtn) {
      starBtn.classList.toggle('favorited', state.prompts[idx].isFavorite);
      starBtn.textContent = state.prompts[idx].isFavorite ? '★' : '☆';
      starBtn.setAttribute('aria-label', state.prompts[idx].isFavorite ? 'Remove from favorites' : 'Add to favorites');
      starBtn.classList.add('bounce');
      setTimeout(() => starBtn.classList.remove('bounce'), 250);
    }
    // Re-render tabs to update count
    renderCategoryTabs();
    // If we're on Favorites tab, re-render list
    if (state.currentCategory === 'Favorites') {
      renderPromptList();
    }
  } catch (err) {
    showToast('Failed to update favorite', 'error');
  }
}

// ============================================================
// ACTIONS — INSERT
// ============================================================
async function handleInsert(id) {
  const prompt = state.prompts.find((p) => p.id === id);
  if (!prompt) return;

  const vars = extractVariables(prompt.body);
  if (vars.length > 0) {
    openVariableModal(prompt, 'insert');
  } else {
    await doInsert(prompt.body, prompt);
  }
}

async function doInsert(finalText, prompt) {
  // Increment usage count
  const idx = state.prompts.findIndex((p) => p.id === prompt.id);
  if (idx !== -1) {
    state.prompts[idx].usageCount = (state.prompts[idx].usageCount || 0) + 1;
    state.prompts[idx].updatedAt = Date.now();
    savePromptsToStorage().catch(() => {});
    // Update usage badge in DOM without full re-render
    const badge = document.querySelector(`.prompt-card[data-id="${prompt.id}"] .usage-badge`);
    if (badge) badge.textContent = `Used ${state.prompts[idx].usageCount}×`;
  }

  // Send to content script via background
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) throw new Error('No active tab');

    const supportedHosts = [
      'chatgpt.com', 'chat.openai.com', 'claude.ai',
      'gemini.google.com', 'www.perplexity.ai',
      'chat.deepseek.com', 'grok.com',
    ];

    let tabHost = '';
    try { tabHost = new URL(tab.url || '').hostname; } catch (_) {}

    if (!supportedHosts.includes(tabHost)) {
      // Not on a supported AI site — just copy instead
      await copyTextToClipboard(finalText);
      showToast('Copied to clipboard! (Open an AI site to insert directly)', 'info');
      return;
    }

    const response = await chrome.tabs.sendMessage(tab.id, {
      action: 'INSERT_PROMPT',
      text: finalText,
    });

    if (response && response.success) {
      showToast('Prompt inserted! ✓', 'success');
      window.close();
    } else {
      throw new Error(response && response.error ? response.error : 'Insertion failed');
    }
  } catch (err) {
    // Fallback: copy to clipboard
    try {
      await copyTextToClipboard(finalText);
      showToast("Couldn't insert prompt. Copied to clipboard instead!", 'info');
    } catch (clipErr) {
      showToast('Failed to insert or copy prompt', 'error');
    }
  }
}

// ============================================================
// ACTIONS — COPY
// ============================================================
async function handleCopy(id) {
  const prompt = state.prompts.find((p) => p.id === id);
  if (!prompt) return;

  const vars = extractVariables(prompt.body);
  if (vars.length > 0) {
    openVariableModal(prompt, 'copy');
  } else {
    await doCopy(prompt.body);
  }
}

async function doCopy(text) {
  try {
    await copyTextToClipboard(text);
    showToast('Copied to clipboard!', 'success');
  } catch (err) {
    showToast('Failed to copy to clipboard', 'error');
  }
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    await navigator.clipboard.writeText(text);
  } else {
    // Fallback using execCommand
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
  }
}

// ============================================================
// ACTIONS — DELETE
// ============================================================
async function handleDelete(id) {
  const card = document.querySelector(`.prompt-card[data-id="${id}"]`);
  if (card) {
    card.classList.add('deleting');
    await new Promise((r) => setTimeout(r, 230));
  }

  const idx = state.prompts.findIndex((p) => p.id === id);
  if (idx !== -1) {
    state.prompts.splice(idx, 1);
    try {
      await savePromptsToStorage();
      showToast('Prompt deleted', 'info');
      renderCategoryTabs();
      renderPromptList();
    } catch (err) {
      showToast('Failed to delete prompt', 'error');
    }
  }
}

// ============================================================
// PROMPT MODAL — OPEN / CLOSE
// ============================================================
function openNewPromptModal() {
  state.editingPromptId = null;
  $.promptModalTitle.textContent = 'New Prompt';
  $.promptModalSave.textContent = 'Save Prompt';

  // Reset fields
  $.promptTitleInput.value = '';
  $.promptBodyTextarea.value = '';
  $.promptTagsInput.value = '';
  $.variablesSection.classList.remove('visible');
  $.variablesList.innerHTML = '';
  $.newCategoryWrapper.classList.remove('visible');
  $.newCategoryInput.value = '';

  // Populate category select
  populateCategorySelect(null);

  $.promptModalSave.disabled = true;
  openModal($.promptModal);
  setTimeout(() => $.promptTitleInput.focus(), 220);
}

function openEditPromptModal(id) {
  const prompt = state.prompts.find((p) => p.id === id);
  if (!prompt) return;

  state.editingPromptId = id;
  $.promptModalTitle.textContent = 'Edit Prompt';
  $.promptModalSave.textContent = 'Update Prompt';

  $.promptTitleInput.value = prompt.title;
  $.promptBodyTextarea.value = prompt.body;
  $.promptTagsInput.value = (prompt.tags || []).join(', ');
  $.newCategoryWrapper.classList.remove('visible');
  $.newCategoryInput.value = '';

  populateCategorySelect(prompt.category);
  updateVariablesPreview(prompt.body);
  validatePromptForm();

  openModal($.promptModal);
  setTimeout(() => $.promptTitleInput.focus(), 220);
}

function closePromptModal() {
  closeModal($.promptModal);
  state.editingPromptId = null;
}

function populateCategorySelect(selectedCategory) {
  const select = $.promptCategorySelect;
  select.innerHTML = '';

  const allCats = getAllCategories();
  allCats.forEach((cat) => {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    if (cat === selectedCategory) opt.selected = true;
    select.appendChild(opt);
  });

  // "Create new category" option
  const newOpt = document.createElement('option');
  newOpt.value = '__new__';
  newOpt.textContent = '＋ Create New Category…';
  select.appendChild(newOpt);
}

function getAllCategories() {
  const builtIn = DEFAULT_CATEGORIES;
  const extra = state.categories.filter((c) => !builtIn.includes(c));
  return [...builtIn, ...extra];
}

function updateVariablesPreview(text) {
  const vars = extractVariables(text);
  if (vars.length === 0) {
    $.variablesSection.classList.remove('visible');
    $.variablesList.innerHTML = '';
  } else {
    $.variablesSection.classList.add('visible');
    $.variablesList.innerHTML = vars
      .map((v) => `<span class="var-pill">{{${escapeHtml(v)}}}</span>`)
      .join('');
  }
}

function validatePromptForm() {
  const titleOk = $.promptTitleInput.value.trim().length > 0;
  const bodyOk  = $.promptBodyTextarea.value.trim().length > 0;
  $.promptModalSave.disabled = !(titleOk && bodyOk);
}

// ============================================================
// PROMPT MODAL — SAVE
// ============================================================
async function savePrompt() {
  const title    = $.promptTitleInput.value.trim();
  const body     = $.promptBodyTextarea.value.trim();
  const category = $.promptCategorySelect.value;
  const tagsRaw  = $.promptTagsInput.value.trim();
  const tags     = tagsRaw
    ? tagsRaw.split(',').map((t) => t.trim()).filter(Boolean)
    : [];

  if (!title || !body) return;
  if (category === '__new__') {
    showToast('Please finish creating your new category first', 'info');
    return;
  }

  const now = Date.now();

  if (state.editingPromptId) {
    // Update existing
    const idx = state.prompts.findIndex((p) => p.id === state.editingPromptId);
    if (idx !== -1) {
      state.prompts[idx] = {
        ...state.prompts[idx],
        title, body, category, tags,
        updatedAt: now,
      };
    }
  } else {
    // Create new
    state.prompts.unshift({
      id: generateId(),
      title, body, category, tags,
      isFavorite: false,
      usageCount: 0,
      createdAt: now,
      updatedAt: now,
    });
  }

  try {
    await savePromptsToStorage();
    closePromptModal();
    showToast(state.editingPromptId ? 'Prompt updated!' : 'Prompt saved!', 'success');
    renderCategoryTabs();
    renderPromptList();
  } catch (err) {
    showToast('Failed to save prompt', 'error');
  }
}

// ============================================================
// VARIABLE FILL MODAL
// ============================================================
function openVariableModal(prompt, action) {
  state.pendingInsertPrompt  = prompt;
  state.pendingInsertAction  = action;

  $.variableModalTitle.textContent = `Fill in variables for: ${truncate(prompt.title, 30)}`;

  const vars = extractVariables(prompt.body);
  $.variableModalBody.innerHTML = '';

  vars.forEach((varName) => {
    const group = document.createElement('div');
    group.className = 'var-input-group';

    const label = document.createElement('label');
    label.className = 'var-input-label';
    label.textContent = formatVariableName(varName);
    label.setAttribute('for', `var-input-${varName}`);

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'var-input-field';
    input.id = `var-input-${varName}`;
    input.dataset.varName = varName;
    input.placeholder = `Enter ${formatVariableName(varName).toLowerCase()}…`;
    input.autocomplete = 'off';

    // Allow Enter to move to next input or submit if last
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const inputs = Array.from($.variableModalBody.querySelectorAll('.var-input-field'));
        const idx = inputs.indexOf(input);
        if (idx < inputs.length - 1) {
          inputs[idx + 1].focus();
        } else {
          submitVariableModal();
        }
      }
    });

    group.appendChild(label);
    group.appendChild(input);
    $.variableModalBody.appendChild(group);
  });

  openModal($.variableModal);

  // Focus first input
  const firstInput = $.variableModalBody.querySelector('.var-input-field');
  if (firstInput) setTimeout(() => firstInput.focus(), 220);
}

function closeVariableModal() {
  closeModal($.variableModal);
  state.pendingInsertPrompt = null;
}

async function submitVariableModal() {
  if (!state.pendingInsertPrompt) return;

  const inputs = $.variableModalBody.querySelectorAll('.var-input-field');
  const varMap = {};
  inputs.forEach((inp) => {
    varMap[inp.dataset.varName] = inp.value;
  });

  const finalText = fillVariables(state.pendingInsertPrompt.body, varMap);
  const action    = state.pendingInsertAction;
  const prompt    = state.pendingInsertPrompt;

  closeVariableModal();

  if (action === 'copy') {
    await doCopy(finalText);
  } else {
    await doInsert(finalText, prompt);
  }
}

// ============================================================
// MODAL OPEN / CLOSE HELPERS
// ============================================================
function openModal(modalEl) {
  $.modalBackdrop.classList.add('visible');
  modalEl.classList.remove('closing');
  modalEl.classList.add('open');
  modalEl.removeAttribute('aria-hidden');

  // Trap focus
  trapFocus(modalEl);
}

function closeModal(modalEl) {
  modalEl.classList.add('closing');
  modalEl.classList.remove('open');
  modalEl.setAttribute('aria-hidden', 'true');

  setTimeout(() => {
    modalEl.classList.remove('closing');
    // Only hide backdrop if no other modal is open
    const anyOpen = $.promptModal.classList.contains('open') ||
                    $.variableModal.classList.contains('open');
    if (!anyOpen) {
      $.modalBackdrop.classList.remove('visible');
    }
  }, 200);
}

function closeAllModals() {
  if ($.promptModal.classList.contains('open'))   closeModal($.promptModal);
  if ($.variableModal.classList.contains('open')) closeModal($.variableModal);
  state.editingPromptId    = null;
  state.pendingInsertPrompt = null;
}

// Simple focus trap
function trapFocus(el) {
  const focusable = el.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
  if (!focusable.length) return;
  const first = focusable[0];
  const last  = focusable[focusable.length - 1];

  el._trapHandler = (e) => {
    if (e.key !== 'Tab') return;
    if (e.shiftKey) {
      if (document.activeElement === first) {
        e.preventDefault();
        last.focus();
      }
    } else {
      if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };
  el.addEventListener('keydown', el._trapHandler);
}

// ============================================================
// IMPORT / EXPORT
// ============================================================
function handleExport() {
  const data = {
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    prompts: state.prompts,
    categories: state.categories,
  };
  exportToJson(data, `promptvault-export-${Date.now()}.json`);
  showToast('Export complete! ✓', 'success');
  closeDropdown();
}

async function handleImport(file) {
  try {
    const { prompts: imported, categories: importedCats } = await importFromJson(file);

    // Merge: skip prompts whose IDs already exist
    let addedCount = 0;
    const existingIds = new Set(state.prompts.map((p) => p.id));

    imported.forEach((p) => {
      // Ensure required fields
      const normalised = {
        id:         p.id || generateId(),
        title:      p.title,
        category:   p.category || 'Custom',
        body:       p.body,
        tags:       Array.isArray(p.tags) ? p.tags : [],
        isFavorite: Boolean(p.isFavorite),
        usageCount: Number(p.usageCount) || 0,
        createdAt:  p.createdAt || Date.now(),
        updatedAt:  p.updatedAt || Date.now(),
      };
      if (!existingIds.has(normalised.id)) {
        state.prompts.push(normalised);
        existingIds.add(normalised.id);
        addedCount++;
      }
    });

    // Merge categories
    importedCats.forEach((cat) => {
      if (typeof cat === 'string' && !state.categories.includes(cat)) {
        state.categories.push(cat);
      }
    });

    await savePromptsToStorage();
    await saveCategoriesToStorage();

    showToast(`Imported ${addedCount} prompt${addedCount !== 1 ? 's' : ''}`, 'success');
    renderCategoryTabs();
    renderPromptList();
  } catch (err) {
    showToast(err.message || 'Import failed', 'error');
  }
}

// ============================================================
// IMPORT/EXPORT DROPDOWN
// ============================================================
function toggleDropdown() {
  const isOpen = $.importExportDropdown.classList.contains('open');
  if (isOpen) {
    closeDropdown();
  } else {
    $.importExportDropdown.classList.add('open');
    $.importExportBtn.setAttribute('aria-expanded', 'true');
  }
}

function closeDropdown() {
  $.importExportDropdown.classList.remove('open');
  $.importExportBtn.setAttribute('aria-expanded', 'false');
}

// ============================================================
// TOAST NOTIFICATIONS
// ============================================================
function showToast(message, type) {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  toast.setAttribute('role', 'status');
  $.toastContainer.appendChild(toast);

  // Auto-dismiss after 2.5 s
  const dismiss = () => {
    toast.classList.add('hiding');
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
    setTimeout(() => toast.remove(), 250); // fallback
  };

  setTimeout(dismiss, 2500);
}

// ============================================================
// CATEGORY DRAG-SCROLL
// ============================================================
function setupCategoryDragScroll() {
  const el = $.categoryTabs;
  let isDown = false;
  let startX = 0;
  let scrollLeft = 0;

  el.addEventListener('mousedown', (e) => {
    isDown = true;
    startX = e.pageX - el.offsetLeft;
    scrollLeft = el.scrollLeft;
    el.style.cursor = 'grabbing';
  });

  el.addEventListener('mouseleave', () => {
    isDown = false;
    el.style.cursor = 'grab';
  });

  el.addEventListener('mouseup', () => {
    isDown = false;
    el.style.cursor = 'grab';
  });

  el.addEventListener('mousemove', (e) => {
    if (!isDown) return;
    e.preventDefault();
    const x = e.pageX - el.offsetLeft;
    const walk = (x - startX) * 1.5;
    el.scrollLeft = scrollLeft - walk;
  });
}

// ============================================================
// HELPER: HTML ESCAPE
// ============================================================
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ============================================================
// EVENT LISTENERS
// ============================================================
function setupEventListeners() {
  // Search input with debounce
  const debouncedSearch = debounce((val) => {
    state.searchQuery = val;
    renderPromptList();
  }, 150);

  $.searchInput.addEventListener('input', (e) => {
    const val = e.target.value;
    $.searchClear.classList.toggle('visible', val.length > 0);
    debouncedSearch(val);
  });

  $.searchClear.addEventListener('click', () => {
    $.searchInput.value = '';
    $.searchClear.classList.remove('visible');
    state.searchQuery = '';
    $.searchInput.focus();
    renderPromptList();
  });

  // Category tabs (event delegation)
  $.categoryTabs.addEventListener('click', (e) => {
    const pill = e.target.closest('.tab-pill');
    if (!pill) return;
    state.currentCategory = pill.dataset.category;
    renderCategoryTabs();
    renderPromptList();
  });

  // Prompt list (event delegation for all card actions)
  $.promptList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) {
      // Check for empty state CTA
      if (e.target.closest('#empty-cta-btn')) openNewPromptModal();
      return;
    }
    const action = btn.dataset.action;
    const id     = btn.dataset.id;
    if (!id) return;
    switch (action) {
      case 'favorite': toggleFavorite(id); break;
      case 'insert':   handleInsert(id);   break;
      case 'copy':     handleCopy(id);     break;
      case 'edit':     openEditPromptModal(id); break;
      case 'delete':   handleDelete(id);   break;
    }
  });

  // New prompt button
  $.newPromptBtn.addEventListener('click', openNewPromptModal);

  // Import/Export dropdown toggle
  $.importExportBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleDropdown();
  });

  $.exportBtn.addEventListener('click', handleExport);

  $.importFileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) handleImport(file);
    e.target.value = ''; // reset so same file can be re-imported
    closeDropdown();
  });

  // Close dropdown when clicking outside
  document.addEventListener('click', (e) => {
    if (!$.importExportContainer && !document.getElementById('import-export-container').contains(e.target)) {
      closeDropdown();
    }
    const container = document.getElementById('import-export-container');
    if (container && !container.contains(e.target)) {
      closeDropdown();
    }
  });

  // Backdrop click closes modals
  $.modalBackdrop.addEventListener('click', closeAllModals);

  // ── Prompt Modal ──
  $.promptModalClose.addEventListener('click',  closePromptModal);
  $.promptModalCancel.addEventListener('click', closePromptModal);
  $.promptModalSave.addEventListener('click',   savePrompt);

  $.promptTitleInput.addEventListener('input',   validatePromptForm);
  $.promptBodyTextarea.addEventListener('input', (e) => {
    updateVariablesPreview(e.target.value);
    validatePromptForm();
  });

  $.promptCategorySelect.addEventListener('change', (e) => {
    if (e.target.value === '__new__') {
      $.newCategoryWrapper.classList.add('visible');
      setTimeout(() => $.newCategoryInput.focus(), 50);
    } else {
      $.newCategoryWrapper.classList.remove('visible');
    }
  });

  $.newCategoryConfirm.addEventListener('click', async () => {
    const name = $.newCategoryInput.value.trim();
    if (!name) return;
    if (state.categories.includes(name)) {
      showToast('Category already exists', 'info');
      return;
    }
    state.categories.push(name);
    try {
      await saveCategoriesToStorage();
      populateCategorySelect(name);
      $.newCategoryWrapper.classList.remove('visible');
      $.newCategoryInput.value = '';
      showToast(`Category "${name}" added`, 'success');
    } catch (err) {
      showToast('Failed to save category', 'error');
    }
  });

  $.newCategoryCancel.addEventListener('click', () => {
    $.newCategoryWrapper.classList.remove('visible');
    $.newCategoryInput.value = '';
    // Reset select back to first real category
    if ($.promptCategorySelect.options.length > 0) {
      $.promptCategorySelect.selectedIndex = 0;
    }
  });

  // ── Variable Modal ──
  $.variableModalClose.addEventListener('click',  closeVariableModal);
  $.variableModalCancel.addEventListener('click', closeVariableModal);
  $.variableModalInsert.addEventListener('click', submitVariableModal);

  // ── Global keyboard shortcuts ──
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if ($.variableModal.classList.contains('open')) {
        closeVariableModal();
      } else if ($.promptModal.classList.contains('open')) {
        closePromptModal();
      }
    }
    // Ctrl/Cmd + Enter submits open modal
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      if ($.variableModal.classList.contains('open')) {
        submitVariableModal();
      } else if ($.promptModal.classList.contains('open') && !$.promptModalSave.disabled) {
        savePrompt();
      }
    }
  });

  // Settings tooltip button
  document.getElementById('settings-btn').addEventListener('click', () => {
    showToast('Settings coming soon', 'info');
  });
}

// ============================================================
// INIT
// ============================================================
async function init() {
  cacheRefs();

  try {
    await loadData();
  } catch (err) {
    showToast('Failed to load data', 'error');
    state.prompts    = [];
    state.categories = [...DEFAULT_CATEGORIES];
  }

  // Seed starter prompts on first install (also handled by background.js,
  // but handle here as well in case popup opens before background fires)
  if (state.prompts.length === 0) {
    state.prompts    = STARTER_PROMPTS.map((p) => ({ ...p, createdAt: Date.now(), updatedAt: Date.now() }));
    state.categories = [...DEFAULT_CATEGORIES];
    try {
      await savePromptsToStorage();
      await saveCategoriesToStorage();
    } catch (_) {}
  }

  setupEventListeners();
  setupCategoryDragScroll();
  renderCategoryTabs();
  renderPromptList();
}

document.addEventListener('DOMContentLoaded', init);
