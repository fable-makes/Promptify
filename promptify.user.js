// ==UserScript==
// @name         Promptify
// @namespace    https://github.com/fable-makes/Promptify
// @version      0.3.0
// @description  Improve prompts directly inside AI chat inputs.
// @author       fable-makes
// @match        http://*/*
// @match        https://*/*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @grant        GM_registerMenuCommand
// @connect      openrouter.ai
// @connect      api.openai.com
// @connect      generativelanguage.googleapis.com
// @connect      api.groq.com
// @connect      api.deepseek.com
// @connect      api.together.xyz
// @connect      api.mistral.ai
// @connect      api.fireworks.ai
// @connect      api.anthropic.com
// @connect      api.cerebras.ai
// @connect      localhost
// @connect      127.0.0.1
// @updateURL    https://raw.githubusercontent.com/fable-makes/Promptify/main/promptify.user.js
// @downloadURL  https://raw.githubusercontent.com/fable-makes/Promptify/main/promptify.user.js
// @supportURL   https://github.com/fable-makes/Promptify/issues
// ==/UserScript==

(() => {
  'use strict';

  const VERSION = '0.3.0';
  const MAX_PROMPT_LENGTH = 100000;
  const MAX_RESPONSE_LENGTH = 100000;
  const MAX_HISTORY_STEPS = 25;
  const ALLOWED_API_HOSTS = new Set([
    'openrouter.ai',
    'api.openai.com',
    'generativelanguage.googleapis.com',
    'api.groq.com',
    'api.deepseek.com',
    'api.together.xyz',
    'api.mistral.ai',
    'api.fireworks.ai',
    'api.anthropic.com',
    'api.cerebras.ai',
    'localhost',
    '127.0.0.1',
  ]);
  const KEYS = {
    endpoint: 'promptify.endpoint',
    model: 'promptify.model',
    apiKey: 'promptify.apiKey',
    mode: 'promptify.mode'
  };
  const DEFAULTS = {
    endpoint: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-mini',
    mode: 'Balanced'
  };
  const MODES = ['Balanced', 'Detailed', 'Concise', 'Professional', 'Technical', 'Creative'];

  /**
   * @typedef {{before: string, after: string}} UndoEntry
   * @typedef {{endpoint: string, model: string, apiKey: string, mode: string}} ProviderSettings
   */
  const EDITABLE_SELECTOR = [
    'textarea',
    'input[type="text"]',
    '[contenteditable="true"]',
    '[contenteditable="plaintext-only"]',
    '[role="textbox"]',
    '[data-lexical-editor="true"]'
  ].join(',');

  let host = null;
  let shadow = null;
  let toolbar = null;
  let panel = null;
  let activeField = null;
  let busy = false;
  let statusTimer = null;
  let positionFrame = 0;
  let resizeObserver = null;
  const undoHistory = new WeakMap();

  const storageGet = async (key, fallback = '') => {
    try {
      const value = await GM_getValue(key, fallback);
      return value == null ? fallback : value;
    } catch (error) {
      console.warn('[Promptify] Could not read a setting.', error);
      return fallback;
    }
  };

  const storageSet = async (key, value) => {
    try {
      await GM_setValue(key, value);
    } catch (error) {
      console.error('[Promptify] Could not save a setting.', error);
      throw new Error('Could not save settings in Tampermonkey.');
    }
  };

  const isTextControl = (element) =>
    element instanceof HTMLTextAreaElement || element instanceof HTMLInputElement;

  const isEditable = (element) => {
    if (!(element instanceof HTMLElement) || !element.matches(EDITABLE_SELECTOR)) return false;
    if (element.closest('[contenteditable="false"]')) return false;
    if (element instanceof HTMLInputElement) {
      return element.type === 'text' && !element.disabled && !element.readOnly;
    }
    if (element instanceof HTMLTextAreaElement) return !element.disabled && !element.readOnly;
    if (element.getAttribute('aria-disabled') === 'true') return false;
    return element.isContentEditable || element.getAttribute('role') === 'textbox' ||
      element.hasAttribute('data-lexical-editor');
  };

  // Intersect the editor bounds with every clipping ancestor and the viewport.
  // This prevents the toolbar attaching to an off-screen part of an oversized editor.
  /** @param {HTMLElement} element @returns {{left:number, top:number, right:number, bottom:number}|null} */
  const getVisibleRect = (element) => {
    if (!(element instanceof HTMLElement) || !element.isConnected) return null;

    const elementStyle = getComputedStyle(element);
    if (elementStyle.display === 'none' || elementStyle.visibility === 'hidden' ||
        Number(elementStyle.opacity) === 0) return null;

    const bounds = element.getBoundingClientRect();
    const visible = {
      left: bounds.left,
      top: bounds.top,
      right: bounds.right,
      bottom: bounds.bottom
    };

    for (let ancestor = element.parentElement; ancestor; ancestor = ancestor.parentElement) {
      const style = getComputedStyle(ancestor);
      if (style.display === 'none' || style.visibility === 'hidden' ||
          Number(style.opacity) === 0) return null;

      if (ancestor === document.documentElement) continue;

      const clipsX = style.overflowX !== 'visible';
      const clipsY = style.overflowY !== 'visible';
      if (!clipsX && !clipsY) continue;

      // client* excludes the ancestor border and gives a closer approximation
      // of the area available to descendants than its outer bounding box.
      const rect = ancestor.getBoundingClientRect();
      const clipLeft = rect.left + ancestor.clientLeft;
      const clipTop = rect.top + ancestor.clientTop;
      const clipRight = clipLeft + ancestor.clientWidth;
      const clipBottom = clipTop + ancestor.clientHeight;

      if (clipsX) {
        visible.left = Math.max(visible.left, clipLeft);
        visible.right = Math.min(visible.right, clipRight);
      }
      if (clipsY) {
        visible.top = Math.max(visible.top, clipTop);
        visible.bottom = Math.min(visible.bottom, clipBottom);
      }

      if (visible.right <= visible.left || visible.bottom <= visible.top) return null;
    }

    visible.left = Math.max(0, visible.left);
    visible.top = Math.max(0, visible.top);
    visible.right = Math.min(window.innerWidth, visible.right);
    visible.bottom = Math.min(window.innerHeight, visible.bottom);

    if (visible.right - visible.left < 60 || visible.bottom - visible.top < 18) return null;
    return visible;
  };

  const isVisible = (element) => Boolean(getVisibleRect(element));

  /** @param {HTMLElement} element @returns {string} */
  const readField = (element) => {
    if (!element) return '';
    if (isTextControl(element)) return element.value;
    return element.innerText || element.textContent || '';
  };

  const dispatchInput = (element, value) => {
    try {
      element.dispatchEvent(new InputEvent('input', {
        bubbles: true, composed: true, inputType: 'insertText', data: value
      }));
    } catch {
      element.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    }
    element.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
  };

  // Native setters support React-controlled fields; contenteditable uses the browser edit command.
  /** @param {HTMLElement} element @param {string} value */
  const writeField = (element, value) => {
    if (!element || !element.isConnected) throw new Error('The prompt field is no longer available.');
    element.focus();

    if (isTextControl(element)) {
      const prototype = element instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
      if (setter) setter.call(element, value);
      else element.value = value;
      try { element.setSelectionRange(value.length, value.length); } catch { /* unsupported input type */ }
      dispatchInput(element, value);
      return;
    }

    const selection = element.ownerDocument.getSelection();
    const range = element.ownerDocument.createRange();
    range.selectNodeContents(element);
    selection?.removeAllRanges();
    selection?.addRange(range);

    let inserted = false;
    try { inserted = element.ownerDocument.execCommand('insertText', false, value); }
    catch { inserted = false; }

    if (!inserted) {
      element.replaceChildren(element.ownerDocument.createTextNode(value));
      dispatchInput(element, value);
    }
  };

  const getPathElement = (event) => {
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [event.target];
    for (const item of path) {
      if (item instanceof HTMLElement && isEditable(item)) return item;
    }
    return null;
  };

  const isPromptifyEvent = (event) => {
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [event.target];
    return path.includes(host) || path.includes(shadow);
  };

  const addStyles = () => {
    if (host) return;

    // This small page-level rule is the only styling applied to host-page elements.
    const pageStyle = document.createElement('style');
    pageStyle.id = 'promptify-page-style';
    pageStyle.textContent = '.promptify-active{outline:2px solid #7185df!important;outline-offset:2px!important;box-shadow:0 0 0 3px rgba(113,133,223,.12)!important;}';
    document.documentElement.appendChild(pageStyle);

    host = document.createElement('div');
    host.id = 'promptify-root';
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;width:0;height:0;';
    shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = [
      ':host{color-scheme:dark;}',
      '*{box-sizing:border-box;}',
      '#toolbar,#panel{color:#f3f4f7;font:13px/1.45 Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:0;}',
      '#toolbar{position:fixed;z-index:2;display:none;align-items:center;gap:6px;min-height:40px;padding:4px;pointer-events:auto;background:#18191d;border:1px solid #343740;border-radius:7px;box-shadow:0 8px 28px rgba(0,0,0,.26);}',
      'button{font:inherit;cursor:pointer;}',
      '#improve{display:inline-flex;align-items:center;gap:8px;height:30px;padding:0 11px;border:0;border-radius:4px;background:#7185df;color:#fff;font-weight:650;white-space:nowrap;transition:background .14s ease;}',
      '#improve:hover{background:#8194eb;}#improve:disabled{opacity:.62;cursor:wait;}',
      '#settings{display:grid;place-items:center;width:30px;height:30px;padding:0;border:0;border-radius:4px;background:transparent;color:#b6bbc5;}',
      '#settings:hover{background:#2b2e35;color:#fff;}',
      '#status{display:none;max-width:190px;padding:0 4px;color:#bdc7e9;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '#panel{position:fixed;z-index:3;display:none;width:min(340px,calc(100vw - 24px));padding:15px;pointer-events:auto;background:#18191d;border:1px solid #343740;border-radius:8px;box-shadow:0 16px 46px rgba(0,0,0,.38);}',
      '.heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:13px;}',
      '.brand{font-size:14px;font-weight:700;letter-spacing:-.02em;}.version{color:#7f8591;font-size:10px;letter-spacing:.08em;}',
      '.field{display:block;margin-top:11px;}.field span{display:block;margin-bottom:5px;color:#b8bdc7;font-size:11px;font-weight:600;}',
      '.field input,.field select{width:100%;height:35px;padding:0 9px;border:1px solid #3a3d46;border-radius:4px;outline:none;background:#111216;color:#f2f3f6;font:inherit;}',
      '.field input:focus,.field select:focus{border-color:#8292e8;}',
      '.note{margin:11px 0 0;color:#898f9b;font-size:11px;line-height:1.5;}',
      '.actions{display:flex;justify-content:flex-end;gap:7px;margin-top:14px;}',
      '.secondary,.save{height:30px;padding:0 10px;border:0;border-radius:4px;font-weight:600;}',
      '.secondary{background:#2c2f36;color:#d3d6dd;}.secondary:hover{background:#383c45;}',
      '.save{background:#7185df;color:white;}.save:hover{background:#8194eb;}',
      '@media(prefers-reduced-motion:reduce){*{transition:none!important;}}'
    ].join('\n');

    toolbar = document.createElement('div');
    toolbar.id = 'toolbar';
    toolbar.innerHTML = [
      '<button id="improve" type="button">',
      '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2.5 8h10M8 3.5 12.5 8 8 12.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      '<span>Supercharge prompt</span></button>',
      '<span id="status" role="status" aria-live="polite"></span>',
      '<button id="settings" type="button" title="Settings" aria-label="Promptify settings">',
      '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6.7 2.2h2.6l.35 1.55c.4.14.76.35 1.08.62l1.52-.42 1.3 2.25-1.17 1.08c.06.43.06.87 0 1.3l1.17 1.08-1.3 2.25-1.52-.42c-.32.27-.68.48-1.08.62L9.3 13.7H6.7l-.35-1.55a4.4 4.4 0 0 1-1.08-.62l-1.52.42-1.3-2.25 1.17-1.08a4.7 4.7 0 0 1 0-1.3L2.45 6.24l1.3-2.25 1.52.42c.32-.27.68-.48 1.08-.62L6.7 2.2Z" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/><circle cx="8" cy="7.95" r="1.8" stroke="currentColor" stroke-width="1.1"/></svg>',
      '</button>'
    ].join('');

    panel = document.createElement('section');
    panel.id = 'panel';
    panel.setAttribute('aria-label', 'Promptify settings');
    panel.innerHTML = [
      '<div class="heading"><span class="brand">Promptify settings</span><span class="version">V' + VERSION + '</span></div>',
      '<label class="field"><span>API endpoint</span><input name="endpoint" type="url" spellcheck="false" placeholder="https://api.openai.com/v1/chat/completions"></label>',
      '<label class="field"><span>Model</span><input name="model" type="text" spellcheck="false" placeholder="gpt-4o-mini"></label>',
      '<label class="field"><span>API key</span><input name="apiKey" type="password" autocomplete="off" placeholder="Paste your provider API key"></label>',
      '<label class="field"><span>Rewrite style</span><select name="mode">',
      MODES.map((mode) => '<option value="' + mode + '">' + mode + '</option>').join(''),
      '</select></label>',
      '<p class="note">Uses an OpenAI-compatible chat-completions API. Your prompt is sent only when you choose Supercharge. The key is stored in Tampermonkey local script storage.</p>',
      '<div class="actions"><button class="secondary" type="button" data-action="close">Close</button><button class="save" type="button" data-action="save">Save settings</button></div>'
    ].join('');

    toolbar.addEventListener('pointerdown', (event) => event.preventDefault());
    toolbar.querySelector('#improve').addEventListener('click', improvePrompt);
    toolbar.querySelector('#settings').addEventListener('click', toggleSettings);
    panel.addEventListener('pointerdown', (event) => event.stopPropagation());
    panel.addEventListener('click', handlePanelClick);

    shadow.append(style, toolbar, panel);
    document.documentElement.appendChild(host);
  };

  const showStatus = (message, duration = 3200) => {
    const status = toolbar?.querySelector('#status');
    if (!status) return;
    status.textContent = message;
    status.style.display = message ? 'block' : 'none';
    clearTimeout(statusTimer);
    if (duration > 0) {
      statusTimer = setTimeout(() => {
        status.textContent = '';
        status.style.display = 'none';
      }, duration);
    }
  };

  const positionToolbar = () => {
    if (!activeField || !toolbar) return;
    const rect = getVisibleRect(activeField);
    if (!rect) {
      toolbar.style.display = 'none';
      return;
    }

    const height = 40;
    const gap = 8;
    toolbar.style.display = 'flex';
    const width = toolbar.getBoundingClientRect().width || 230;
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));

    // Anchor to the visible intersection, not the editor's potentially clipped full bounds.
    const roomAbove = rect.top >= height + gap + 8;
    let top = roomAbove ? rect.top - height - gap : rect.bottom + gap;
    if (top + height > window.innerHeight - 8) {
      top = Math.max(8, rect.top - height - gap);
    }
    top = Math.max(8, Math.min(top, window.innerHeight - height - 8));

    toolbar.style.left = left + 'px';
    toolbar.style.top = top + 'px';
  };

  // Coalesce multiple input/scroll/resize notifications into one layout read per frame.
  const schedulePosition = () => {
    if (positionFrame || !activeField) return;
    positionFrame = window.requestAnimationFrame(() => {
      positionFrame = 0;
      if (!activeField || !activeField.isConnected) {
        deactivate();
        return;
      }
      positionToolbar();
      if (panel?.style.display === 'block' && toolbar?.style.display !== 'none') {
        positionPanel();
      }
    });
  };

  const observeActiveLayout = () => {
    if (!resizeObserver || !activeField) return;
    resizeObserver.disconnect();

    // Watch the editor and a few nearby layout containers, not the whole document.
    let node = activeField;
    let depth = 0;
    while (node && node !== document.body && node !== document.documentElement && depth < 4) {
      resizeObserver.observe(node);
      node = node.parentElement;
      depth += 1;
    }
  };

  const activateField = (element) => {
    if (!isEditable(element) || !isVisible(element)) return;
    if (activeField && activeField !== element) activeField.classList.remove('promptify-active');
    activeField = element;
    element.classList.add('promptify-active');
    observeActiveLayout();
    schedulePosition();
  };

  const deactivate = () => {
    activeField?.classList.remove('promptify-active');
    activeField = null;
    resizeObserver?.disconnect();
    if (toolbar) toolbar.style.display = 'none';
    if (panel) panel.style.display = 'none';
  };

  const validateEndpoint = (value) => {
    if (typeof value !== 'string' || value.length > 2048) {
      throw new Error('Enter a valid API endpoint URL.');
    }

    let url;
    try { url = new URL(value); }
    catch { throw new Error('Enter a valid API endpoint URL.'); }

    const local = ['localhost', '127.0.0.1'].includes(url.hostname);
    if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) {
      throw new Error('Use HTTPS (HTTP is permitted only for localhost).');
    }
    if (url.username || url.password || url.hash) {
      throw new Error('Endpoint URLs cannot contain credentials or a fragment.');
    }
    if (!ALLOWED_API_HOSTS.has(url.hostname)) {
      throw new Error('This API host is not enabled. See README.md for supported hosts and custom-provider setup.');
    }
    return url.toString();
  };

  const validateModel = (value) => {
    if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(value)) {
      throw new Error('Enter a valid model ID (letters, numbers, dots, slashes, colons, underscores or hyphens).');
    }
    return value;
  };

  const validateApiKey = (value) => {
    if (typeof value !== 'string' || value.length < 8 || value.length > 2048 ||
        /[\u0000-\u001f\u007f]/.test(value)) {
      throw new Error('Enter a valid API key.');
    }
    return value;
  };

  const loadSettingsIntoPanel = async () => {
    panel.querySelector('[name="endpoint"]').value = await storageGet(KEYS.endpoint, DEFAULTS.endpoint);
    panel.querySelector('[name="model"]').value = await storageGet(KEYS.model, DEFAULTS.model);
    panel.querySelector('[name="apiKey"]').value = await storageGet(KEYS.apiKey, '');
    panel.querySelector('[name="mode"]').value = await storageGet(KEYS.mode, DEFAULTS.mode);
  };

  const positionPanel = () => {
    const width = Math.min(340, window.innerWidth - 24);
    const height = panel.getBoundingClientRect().height || 360;
    const anchor = toolbar.getBoundingClientRect();
    const left = Math.max(12, Math.min(anchor.left, window.innerWidth - width - 12));
    let top = anchor.bottom + 8;
    if (top + height > window.innerHeight - 12) top = anchor.top - height - 8;
    top = Math.max(12, Math.min(top, window.innerHeight - height - 12));
    panel.style.left = left + 'px';
    panel.style.top = top + 'px';
  };

  const toggleSettings = async () => {
    if (panel.style.display === 'block') {
      panel.style.display = 'none';
      return;
    }
    await loadSettingsIntoPanel();
    panel.style.display = 'block';
    positionPanel();
    panel.querySelector('[name="endpoint"]').focus();
  };

  const handlePanelClick = async (event) => {
    const action = event.target.closest('button')?.dataset.action;
    if (action === 'close') {
      panel.style.display = 'none';
      return;
    }
    if (action !== 'save') return;

    const endpointInput = panel.querySelector('[name="endpoint"]');
    const modelInput = panel.querySelector('[name="model"]');
    const keyInput = panel.querySelector('[name="apiKey"]');
    const modeInput = panel.querySelector('[name="mode"]');

    let endpoint;
    try { endpoint = validateEndpoint(endpointInput.value.trim()); }
    catch (error) {
      showStatus(error.message, 5000);
      endpointInput.focus();
      return;
    }

    let model;
    let apiKey;
    try {
      model = validateModel(modelInput.value.trim());
      apiKey = validateApiKey(keyInput.value.trim());
    } catch (error) {
      showStatus(error.message, 5000);
      if (!modelInput.value.trim()) modelInput.focus();
      else keyInput.focus();
      return;
    }

    try {
      await Promise.all([
        storageSet(KEYS.endpoint, endpoint),
        storageSet(KEYS.model, model),
        storageSet(KEYS.apiKey, apiKey),
        storageSet(KEYS.mode, MODES.includes(modeInput.value) ? modeInput.value : DEFAULTS.mode)
      ]);
      panel.style.display = 'none';
      showStatus('Settings saved');
    } catch (error) {
      showStatus(error.message || 'Could not save settings', 5000);
    }
  };

  const extractAssistantText = (payload) => {
    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content === 'string') return content.trim();
    if (Array.isArray(content)) {
      return content.map((part) => {
        if (typeof part === 'string') return part;
        return typeof part?.text === 'string' ? part.text : '';
      }).join('').trim();
    }
    return '';
  };

  const buildMessages = (prompt, mode) => {
    const instructions = {
      Balanced: 'Make the prompt clear, structured, specific, and easy to act on without making it unnecessarily long.',
      Detailed: 'Add useful structure, clarify expected depth and deliverables, and make implicit requirements explicit only when strongly implied.',
      Concise: 'Make the prompt as concise as possible while preserving all meaningful context, requirements, and constraints.',
      Professional: 'Use a polished, precise, professional tone while preserving the user’s natural intent.',
      Technical: 'Use precise technical language, and clarify inputs, outputs, assumptions, constraints, and acceptance criteria where relevant.',
      Creative: 'Strengthen the creative direction, tone, and useful descriptive detail without making the prompt generic or over-prescriptive.'
    };

    return [
      {
        role: 'system',
        content: [
          'You are Promptify, a precise prompt editor.',
          'Rewrite the user’s prompt so another AI assistant can understand and fulfil it more effectively.',
          'Preserve the original intent, point of view, voice, requirements, constraints, named entities, and important details.',
          'Improve clarity, structure, specificity, and actionability. Resolve ambiguity only when the original provides enough information.',
          'Do not invent facts, context, preferences, requirements, citations, or personal details.',
          'Do not answer, execute, or comment on the prompt. Return only the rewritten prompt, with no preamble or explanation.',
          'If the prompt is already effective, make only small worthwhile improvements.',
          'Style guidance: ' + (instructions[mode] || instructions.Balanced)
        ].join(' ')
      },
      { role: 'user', content: prompt }
    ];
  };

  /** @param {string} prompt @param {ProviderSettings} settings */
  const requestRewrite = (prompt, settings) => new Promise((resolve, reject) => {
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > MAX_PROMPT_LENGTH) {
      reject(new Error('The prompt is empty or exceeds the 100,000 character limit.'));
      return;
    }

    let endpoint;
    let model;
    let apiKey;
    try {
      endpoint = validateEndpoint(settings.endpoint);
      model = validateModel(settings.model);
      apiKey = validateApiKey(settings.apiKey);
    } catch (error) {
      reject(error);
      return;
    }

    const payload = {
      model,
      temperature: 0.45,
      messages: buildMessages(prompt, settings.mode)
    };

    GM_xmlhttpRequest({
      method: 'POST',
      url: endpoint,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + apiKey,
        ...(new URL(endpoint).hostname === 'openrouter.ai'
          ? { 'HTTP-Referer': 'https://github.com/fable-makes/Promptify', 'X-Title': 'Promptify' }
          : {})
      },
      data: JSON.stringify(payload),
      timeout: 60000,
      onload: (response) => {
        if (typeof response.responseText !== 'string' || response.responseText.length > 2000000) {
          reject(new Error('The provider response was too large to process.'));
          return;
        }
        let data;
        try { data = JSON.parse(response.responseText || '{}'); }
        catch {
          reject(new Error('The provider returned an unreadable response.'));
          return;
        }

        if (response.status < 200 || response.status >= 300) {
          const providerMessage = data?.error?.message || data?.message ||
            ('The provider returned HTTP ' + response.status + '.');
          reject(new Error(String(providerMessage).slice(0, 300)));
          return;
        }

        const result = extractAssistantText(data);
        if (!result) {
          reject(new Error('The provider returned an empty rewrite. Check the model and endpoint.'));
          return;
        }
        if (result.length > MAX_RESPONSE_LENGTH) {
          reject(new Error('The rewrite was too long to insert safely.'));
          return;
        }
        resolve(result);
      },
      onerror: () => reject(new Error('Could not connect to the provider. Check the endpoint and try again.')),
      ontimeout: () => reject(new Error('The request timed out. Please try again.'))
    });
  });

  const getUndoStack = (field) => undoHistory.get(field) || [];

  const canUndoPromptifyChange = (field) => {
    const stack = getUndoStack(field);
    if (!stack.length || !field?.isConnected) return false;
    return readField(field) === stack[stack.length - 1].after;
  };

  /** @param {HTMLElement} field @param {string} before @param {string} after */
  const recordPromptifyChange = (field, before, after) => {
    if (before === after) return;
    const stack = getUndoStack(field);
    stack.push({ before, after });
    if (stack.length > MAX_HISTORY_STEPS) stack.splice(0, stack.length - MAX_HISTORY_STEPS);
    undoHistory.set(field, stack);
  };

  const undoPromptifyChange = (field) => {
    const stack = getUndoStack(field);
    const entry = stack[stack.length - 1];
    if (!entry || !field?.isConnected || readField(field) !== entry.after) return false;

    // Pop only after the replacement succeeds, so a failed editor update remains undoable.
    try {
      writeField(field, entry.before);
      stack.pop();
      undoHistory.set(field, stack);
      activateField(field);
      showStatus('Promptify change undone');
      schedulePosition();
      return true;
    } catch (error) {
      console.error('[Promptify] Undo failed:', error);
      showStatus('Could not undo this change', 5000);
      return false;
    }
  };

  const setBusy = (value) => {
    busy = value;
    const button = toolbar.querySelector('#improve');
    button.disabled = value;
    button.querySelector('span').textContent = value ? 'Improving…' : 'Supercharge prompt';
  };

  const improvePrompt = async () => {
    if (busy) return;
    const target = activeField;
    if (!target || !target.isConnected) {
      showStatus('Select a prompt field first');
      return;
    }

    const originalValue = readField(target);
    const original = originalValue.trim();
    if (!original) {
      showStatus('Write a prompt first');
      return;
    }
    if (original.length > MAX_PROMPT_LENGTH) {
      showStatus('Prompt exceeds the 100,000 character limit', 5000);
      return;
    }

    const [apiKey, endpoint, model, mode] = await Promise.all([
      storageGet(KEYS.apiKey, ''),
      storageGet(KEYS.endpoint, DEFAULTS.endpoint),
      storageGet(KEYS.model, DEFAULTS.model),
      storageGet(KEYS.mode, DEFAULTS.mode)
    ]);

    if (!apiKey) {
      showStatus('Configure an API key in settings');
      await toggleSettings();
      return;
    }

    setBusy(true);
    showStatus('Improving your prompt…', 0);

    try {
      const rewritten = await requestRewrite(original, { apiKey, endpoint, model, mode });
      // Never overwrite a field changed while the request was running.
      if (target.isConnected && readField(target) === originalValue) {
        writeField(target, rewritten);
        const appliedValue = readField(target);
        recordPromptifyChange(target, originalValue, appliedValue);
        activateField(target);
        showStatus('Prompt improved');
      } else {
        showStatus('Your text changed; rewrite not inserted');
        window.prompt('Your original text changed while Promptify was working. Copy the rewrite from here:', rewritten);
      }
    } catch (error) {
      console.error('[Promptify] Rewrite failed:', error);
      showStatus(error.message || 'Could not improve prompt', 6500);
    } finally {
      setBusy(false);
    }
  };

  const onFocusIn = (event) => {
    const field = getPathElement(event);
    if (field) activateField(field);
  };

  const onPointerDown = (event) => {
    if (isPromptifyEvent(event)) return;
    const field = getPathElement(event);
    if (field) activateField(field);
    else deactivate();
  };

  const onKeyDown = (event) => {
    if (isPromptifyEvent(event)) {
      if (event.key === 'Escape' && panel.style.display === 'block') {
        panel.style.display = 'none';
      }
      return;
    }

    const isUndoShortcut = (event.ctrlKey || event.metaKey) &&
      !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'z';

    if (isUndoShortcut) {
      const field = getPathElement(event);
      // Only claim the shortcut when the current value is exactly the last
      // Promptify result. Otherwise the website's normal editor undo is untouched.
      if (field && field === activeField && canUndoPromptifyChange(field)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        undoPromptifyChange(field);
        return;
      }
    }

    if ((event.altKey || event.ctrlKey || event.metaKey) &&
        event.shiftKey && event.key.toLowerCase() === 'p') {
      event.preventDefault();
      toggleSettings();
    }
    if (event.key === 'Escape' && panel.style.display === 'block') panel.style.display = 'none';
  };

  const onEditorChange = (event) => {
    const field = getPathElement(event);
    if (field && field === activeField) schedulePosition();
  };

  const onSelectionChange = () => {
    if (!activeField || !document.activeElement) return;
    const selection = document.getSelection();
    if (selection?.anchorNode && activeField.contains(selection.anchorNode)) schedulePosition();
  };

  const startObservers = () => {
    document.addEventListener('focusin', onFocusIn, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);

    // Text growth, editor internal scrolling and framework-driven layout changes
    // can move the field without a window scroll or resize.
    document.addEventListener('input', onEditorChange, true);
    document.addEventListener('keyup', onEditorChange, true);
    document.addEventListener('compositionend', onEditorChange, true);
    document.addEventListener('selectionchange', onSelectionChange, true);

    window.addEventListener('scroll', schedulePosition, true);
    window.addEventListener('resize', schedulePosition);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('scroll', schedulePosition);
      window.visualViewport.addEventListener('resize', schedulePosition);
    }

    if (typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(schedulePosition);
    }
  };

  const init = () => {
    addStyles();
    startObservers();
    GM_registerMenuCommand('Promptify settings', toggleSettings);
    console.info('[Promptify] Ready. Focus a prompt field to get started.');
  };

  init();
})();
