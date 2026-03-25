'use strict';

// ============================================================
// INSTALL HOOK — seed starter prompts
// ============================================================
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    try {
      const result = await chrome.storage.local.get(['prompts', 'categories']);
      // Only seed if the vault is truly empty
      if (!result.prompts || result.prompts.length === 0) {
        // Starter prompts are defined in starter-prompts.js which is loaded by
        // the popup.  We duplicate the minimal set here for the background context.
        const now = Date.now();
        const starterPrompts = [
          {
            id: 'starter-001', title: 'Code Review', category: 'Coding',
            body: 'Review the following {{language}} code for bugs, security vulnerabilities, performance issues, and best practices. Suggest specific improvements with code examples:\n\n{{code}}',
            tags: ['review', 'quality'], isFavorite: false, usageCount: 0, createdAt: now, updatedAt: now,
          },
          {
            id: 'starter-002', title: 'Explain Code', category: 'Coding',
            body: 'Explain this code step by step in simple terms. Describe what each section does, any patterns used, and potential edge cases:\n\n{{code}}',
            tags: ['explain', 'learning'], isFavorite: false, usageCount: 0, createdAt: now, updatedAt: now,
          },
          {
            id: 'starter-003', title: 'Write Unit Tests', category: 'Coding',
            body: 'Write comprehensive unit tests for this {{language}} function using {{test_framework}}. Include edge cases, error scenarios, and use descriptive test names:\n\n{{code}}',
            tags: ['testing', 'quality'], isFavorite: false, usageCount: 0, createdAt: now, updatedAt: now,
          },
          {
            id: 'starter-004', title: 'Debug Error', category: 'Coding',
            body: "I'm getting this error:\n\n{{error_message}}\n\nHere's my code:\n\n{{code}}\n\nEnvironment: {{environment}}\n\nExplain the root cause and provide a fix with explanation.",
            tags: ['debug', 'error'], isFavorite: false, usageCount: 0, createdAt: now, updatedAt: now,
          },
          {
            id: 'starter-005', title: 'Blog Post Writer', category: 'Writing',
            body: 'Write a comprehensive blog post about {{topic}}.\n\nTarget audience: {{audience}}\nTone: {{tone}}\nLength: approximately {{word_count}} words\n\nInclude an engaging introduction, clear subheadings, practical examples, and a conclusion with a call to action.',
            tags: ['blog', 'content'], isFavorite: false, usageCount: 0, createdAt: now, updatedAt: now,
          },
          {
            id: 'starter-006', title: 'Professional Email', category: 'Writing',
            body: 'Draft a professional email:\n\nTo: {{recipient_role}}\nSubject: {{subject}}\nTone: {{tone}}\nKey points to cover:\n{{key_points}}\n\nKeep it concise and actionable.',
            tags: ['email', 'business'], isFavorite: false, usageCount: 0, createdAt: now, updatedAt: now,
          },
          {
            id: 'starter-007', title: 'Marketing Copy', category: 'Marketing',
            body: 'Write {{content_type}} for {{product_name}}.\n\nTarget audience: {{target_audience}}\nKey benefit: {{key_benefit}}\nTone: {{tone}}\nCall to action: {{cta}}\n\nMake it compelling and conversion-focused.',
            tags: ['copy', 'conversion'], isFavorite: false, usageCount: 0, createdAt: now, updatedAt: now,
          },
          {
            id: 'starter-008', title: 'SQL Query Builder', category: 'Data',
            body: 'Write an optimized SQL query to {{task}}.\n\nTable name: {{table_name}}\nRelevant columns: {{columns}}\nDatabase: {{database_type}}\n\nInclude comments explaining the query logic and any performance considerations.',
            tags: ['sql', 'database'], isFavorite: false, usageCount: 0, createdAt: now, updatedAt: now,
          },
          {
            id: 'starter-009', title: 'API Design', category: 'Coding',
            body: 'Design a RESTful API endpoint for {{resource_name}}.\n\nOperations needed: {{operations}}\nFramework: {{framework}}\n\nInclude: endpoint URLs, HTTP methods, request/response JSON schemas, error handling, authentication considerations, and implementation code.',
            tags: ['api', 'rest', 'design'], isFavorite: false, usageCount: 0, createdAt: now, updatedAt: now,
          },
          {
            id: 'starter-010', title: 'Image Gen Prompt', category: 'Image Gen',
            body: 'Create a detailed image generation prompt for: {{description}}\n\nStyle: {{art_style}}\nMood/Atmosphere: {{mood}}\nColor palette: {{colors}}\nCamera angle/perspective: {{perspective}}\n\nWrite it as a single detailed paragraph optimized for {{ai_tool}}.',
            tags: ['image', 'midjourney', 'dalle', 'creative'], isFavorite: false, usageCount: 0, createdAt: now, updatedAt: now,
          },
        ];

        const defaultCategories = ['Coding', 'Writing', 'Marketing', 'Data', 'Image Gen', 'Custom'];

        await chrome.storage.local.set({
          prompts: starterPrompts,
          categories: defaultCategories,
        });
      }
    } catch (err) {
      console.error('[PromptVault] Failed to seed starter prompts:', err);
    }
  }
});

// ============================================================
// MESSAGE ROUTER
// ============================================================
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'INSERT_PROMPT') {
    // Forward from popup to the active tab's content script
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs || tabs.length === 0) {
        sendResponse({ success: false, error: 'No active tab found' });
        return;
      }
      const tab = tabs[0];
      chrome.tabs.sendMessage(tab.id, message, (response) => {
        if (chrome.runtime.lastError) {
          sendResponse({
            success: false,
            error: chrome.runtime.lastError.message || 'Content script not reachable',
          });
        } else {
          sendResponse(response || { success: false, error: 'No response from content script' });
        }
      });
    });
    return true; // Keep the message channel open for async response
  }
});
