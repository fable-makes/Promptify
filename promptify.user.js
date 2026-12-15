// ==UserScript==
// @name         Promptify
// @namespace    https://github.com/fable-makes/Promptify
// @version      0.4.7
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

  const VERSION = '0.4.7';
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
  let statusToast = null;
  let activeField = null;
  let busy = false;
  let statusTimer = null;
  let sweepOverlay = null;
  let sweepCleanupTimer = null;
  let processingOverlay = null;
  let processingLight = null;
  let processingField = null;
  let processingAnimation = null;
  let processingCleanupTimer = null;
  let toolbarPulseTimer = null;
  let toolbarPulseAnimation = null;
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

  // Use the nearest rounded ancestor that visibly frames the editor as its composer.
  // This keeps the toolbar aligned to the outer prompt surface, not an inset text node.
  const getComposerContainer = (element) => {
    if (!(element instanceof HTMLElement)) return element;
    const fieldRect = element.getBoundingClientRect();
    let ancestor = element.parentElement;
    let depth = 0;

    while (ancestor && ancestor !== document.body && ancestor !== document.documentElement && depth < 7) {
      const bounds = ancestor.getBoundingClientRect();
      const style = getComputedStyle(ancestor);
      const radii = [
        style.borderTopLeftRadius,
        style.borderTopRightRadius,
        style.borderBottomRightRadius,
        style.borderBottomLeftRadius
      ].map((value) => Number.parseFloat(value) || 0);
      const isRounded = radii.some((radius) => radius >= 16);
      const containsField = bounds.left <= fieldRect.left + 1 &&
        bounds.top <= fieldRect.top + 1 &&
        bounds.right >= fieldRect.right - 1 &&
        bounds.bottom >= fieldRect.bottom - 1;
      const addsComposerSpace = bounds.width >= fieldRect.width + 12 &&
        bounds.height >= fieldRect.height + 6;

      if (isRounded && containsField && addsComposerSpace &&
          bounds.width < window.innerWidth * 1.02) {
        return ancestor;
      }
      ancestor = ancestor.parentElement;
      depth += 1;
    }

    return element;
  };

  // Web Animations avoids adding or leaving inline styles on the host editor.
  const animateTextEntrance = (element) => {
    if (!element || typeof element.animate !== 'function') return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try {
      element.animate(
        [{ opacity: 0.4 }, { opacity: 1 }],
        { duration: 220, easing: 'ease-out', fill: 'none' }
      );
    } catch { /* The text replacement itself should not depend on animation support. */ }
  };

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
      animateTextEntrance(element);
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
    animateTextEntrance(element);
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

    // Promptify leaves host editor styling untouched; only the floating UI is rendered.
    host = document.createElement('div');
    host.id = 'promptify-root';
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;width:0;height:0;';
    shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = [
      ':host{color-scheme:dark;}',
      '*{box-sizing:border-box;}',
      '#toolbar,#panel{--pf-bg:#18181b;--pf-raised:#202024;--pf-border:rgba(255,255,255,.09);--pf-text:#f4f4f5;--pf-muted:#a1a1aa;--pf-accent:#6675dc;color:var(--pf-text);font-family:Inter,"Plus Jakarta Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:12.5px;line-height:1.45;letter-spacing:0;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;}',
      '#toolbar{position:fixed;z-index:2;display:none;align-items:center;gap:5px;min-height:40px;padding:4px;pointer-events:auto;background:rgba(24,24,27,.97);border:1px solid rgba(255,255,255,.1);border-radius:9999px;box-shadow:0 8px 24px -4px rgba(0,0,0,.62),inset 0 1px 0 rgba(255,255,255,.09);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);animation:pf-enter .15s cubic-bezier(.16,1,.3,1) both;}',
      '@keyframes pf-enter{from{opacity:0;transform:translateY(4px);}to{opacity:1;transform:translateY(0);}}',
      '#toolbar.is-complete-static{border-color:rgba(102,117,224,.9);box-shadow:0 0 24px rgba(102,117,224,.48),0 8px 24px rgba(0,0,0,.65),inset 0 1px 0 rgba(255,255,255,.09);}',
      '.pf-sweep-overlay{position:fixed;z-index:1;overflow:hidden;pointer-events:none;opacity:0;will-change:opacity,box-shadow;}',
      '.pf-sweep-light{position:absolute;inset:0;background:linear-gradient(90deg,transparent 0%,rgba(102,117,224,.2) 50%,transparent 100%);opacity:0;transform:translateX(-105%);will-change:opacity,transform;}',
      '.pf-processing-overlay{background:rgba(102,117,224,.045);box-shadow:inset 0 0 0 1px rgba(102,117,224,.24);}',
      '.pf-processing-light{position:absolute;top:-22%;bottom:-22%;left:0;width:44%;background:linear-gradient(90deg,transparent 0%,rgba(102,117,224,.05) 18%,rgba(146,157,255,.29) 50%,rgba(102,117,224,.05) 82%,transparent 100%);filter:blur(5px);opacity:0;will-change:opacity,transform;pointer-events:none;}',
      '.pf-completion-overlay{background:transparent;}',
      'button{font:inherit;cursor:pointer;}',
      '#improve{display:inline-flex;align-items:center;justify-content:center;gap:7px;width:172px;min-width:172px;max-width:172px;height:30px;flex:0 0 172px;padding:0 10px;border:1px solid rgba(255,255,255,.12);border-radius:9999px;background:linear-gradient(180deg,#7080EB 0%,#5867D6 100%);color:#fff;font-size:12.5px;font-weight:600;letter-spacing:-.01em;white-space:nowrap;box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 2px 8px rgba(92,107,192,.35);transition:filter .16s ease,box-shadow .18s ease,transform .16s ease;}',
      '#improve:hover:not(:disabled){filter:brightness(1.055);box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 3px 11px rgba(92,107,192,.38);}',
      '#improve:active:not(:disabled){transform:scale(.98);filter:brightness(.98);box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 1px 4px rgba(67,79,151,.25);}',
      '#improve:disabled{opacity:1;cursor:wait;}',
      '.pf-action-icon{display:grid;place-items:center;width:14px;height:14px;flex:0 0 14px;}',
      '.pf-spinner{display:none;width:14px;height:14px;flex:0 0 14px;border:2px solid rgba(255,255,255,.25);border-top-color:#FFFFFF;border-radius:50%;animation:pf-spin .72s linear infinite;}',
      '#toolbar.is-busy .pf-action-icon{display:none;}#toolbar.is-busy .pf-spinner{display:inline-block;}',
      '@keyframes pf-spin{to{transform:rotate(360deg);}}',
      '#toolbar.is-busy #improve{animation:pf-working 1.8s ease-in-out infinite;}',
      '@keyframes pf-working{0%,100%{box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 2px 8px rgba(92,107,192,.26);}50%{box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 2px 11px rgba(92,107,192,.4);}}',
      '.pf-separator{width:1px;height:16px;margin:0 2px;background:rgba(255,255,255,.08);flex:0 0 1px;}',
      '.pf-history{display:flex;align-items:center;gap:3px;padding:0;background:transparent;border:0;border-radius:0;}',
      '#undo,#redo,#settings{display:grid;place-items:center;width:28px;height:28px;flex:0 0 28px;padding:0;border:0;border-radius:50%;background:transparent;color:#a1a1aa;transition:background .15s ease,color .15s ease,transform .15s ease,box-shadow .15s ease;}',
      '#undo:hover:not(:disabled),#redo:hover:not(:disabled),#settings:hover{background:rgba(255,255,255,.07);color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.035);}',
      '#undo:active:not(:disabled),#redo:active:not(:disabled),#settings:active{transform:scale(.94);}',
      '#undo:disabled,#redo:disabled{color:#71717a;opacity:.72;cursor:default;box-shadow:none;}',
      'button:focus-visible,input:focus-visible,[data-mode]:focus-visible{outline:2px solid #8493e5;outline-offset:2px;}',
      '#status{position:fixed;z-index:4;display:none;max-width:min(320px,calc(100vw - 24px));padding:8px 11px;border:1px solid rgba(255,255,255,.1);border-radius:10px;background:rgba(28,28,32,.98);color:#e4e4e7;font-family:Inter,"Plus Jakarta Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:11.5px;line-height:1.45;white-space:normal;overflow-wrap:anywhere;box-shadow:0 8px 24px rgba(0,0,0,.38),inset 0 1px 0 rgba(255,255,255,.06);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);pointer-events:none;}',
      '#panel{position:fixed;z-index:3;display:none;width:min(340px,calc(100vw - 24px));padding:16px;pointer-events:auto;background:rgba(24,24,27,.97);border:1px solid rgba(255,255,255,.1);border-radius:8px;box-shadow:0 16px 40px rgba(0,0,0,.75),inset 0 1px 0 rgba(255,255,255,.08);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);animation:pf-enter .15s cubic-bezier(.16,1,.3,1) both;}',
      '.heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:15px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,.06);}',
      '.brand{font-size:15px;font-weight:600;letter-spacing:-.025em;color:#f4f4f5;}.version{color:#71717a;font-size:10.5px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;}',
      '.field{display:block;margin-top:15px;}.field>span:first-child{display:block;margin-bottom:6px;color:#a1a1aa;font-size:10.5px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;}',
      '.field input{width:100%;height:36px;padding:0 10px;border:1px solid rgba(255,255,255,.08);border-radius:5px;outline:none;background:#121214;color:#f4f4f5;font:inherit;box-shadow:inset 0 1px 2px rgba(0,0,0,.4);transition:border-color .15s ease,box-shadow .15s ease;}',
      '.field input:focus{border-color:#6675e0;box-shadow:0 0 0 2px rgba(102,117,224,.16),inset 0 1px 2px rgba(0,0,0,.32);}',
      '.pf-segmented{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding:5px;border:1px solid rgba(255,255,255,.055);border-radius:11px;background:#111113;box-shadow:inset 0 1px 2px rgba(0,0,0,.42);}',
      '.pf-mode-option{min-width:0;height:28px;padding:0 5px;border:1px solid transparent;border-radius:9999px;background:transparent;color:#85858f;font-size:11.5px;font-weight:500;white-space:nowrap;transition:background .15s ease,color .15s ease,border-color .15s ease,box-shadow .15s ease;}',
      '.pf-mode-option:hover{color:#e4e4e7;background:rgba(255,255,255,.035);}',
      '.pf-mode-option.is-active{background:#26262b;border-color:rgba(255,255,255,.07);color:#f4f4f5;box-shadow:inset 0 1px 0 rgba(255,255,255,.055),0 1px 2px rgba(0,0,0,.22);}',
      '.pf-mode-option:active{transform:scale(.98);}',
      '.pf-key-wrap{position:relative;display:block;}',
      '.pf-key-wrap input{padding-right:42px;}',
      '.pf-reveal{position:absolute;top:4px;right:5px;display:grid;place-items:center;width:28px;height:28px;padding:0;border:0;border-radius:4px;background:transparent;color:#858b97;cursor:pointer;transition:background .15s ease,color .15s ease;}',
      '.pf-reveal:hover{background:rgba(255,255,255,.06);color:#f4f4f5;}',
      '.note{margin:16px 0 0;padding-top:12px;border-top:1px solid rgba(255,255,255,.06);color:#71717a;font-size:11.5px;line-height:1.45;}',
      '.actions{display:flex;justify-content:flex-end;gap:7px;margin-top:16px;padding-top:12px;border-top:1px solid rgba(255,255,255,.06);}',
      '.secondary,.save{height:32px;padding:0 14px;border:1px solid transparent;border-radius:6px;font-size:12.5px;font-weight:500;transition:background .15s ease,border-color .15s ease,transform .15s ease,box-shadow .15s ease;}',
      '.secondary{background:rgba(255,255,255,.05);color:#d4d4d8;border-color:rgba(255,255,255,.08);}.secondary:hover{background:rgba(255,255,255,.09);border-color:rgba(255,255,255,.12);}',
      '.save{background:#6675dc;color:white;border-color:rgba(255,255,255,.08);box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 2px 8px rgba(67,79,151,.18);}.save:hover{background:#7482e2;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 3px 12px rgba(102,117,224,.24);}',
      '.secondary:active,.save:active{transform:scale(.97);}',
      '@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important;}}'
    ].join('\n');

    toolbar = document.createElement('div');
    toolbar.id = 'toolbar';
    toolbar.innerHTML = [
      '<button id="improve" type="button" aria-label="Supercharge prompt">',
      '<span class="pf-action-icon" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M3 4.5h10M3 11.5h10M6 2.5v4M10 9.5v4" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><circle cx="6" cy="6.5" r="1.15" fill="#7080EB" stroke="currentColor" stroke-width="1.1"/><circle cx="10" cy="9.5" r="1.15" fill="#7080EB" stroke="currentColor" stroke-width="1.1"/></svg></span>',
      '<span class="pf-spinner" aria-hidden="true"></span>',
      '<span class="pf-action-label">Supercharge prompt</span></button>',
      '<span class="pf-separator" aria-hidden="true"></span>',
      '<div class="pf-history" role="group" aria-label="Prompt history">',
      '<button id="undo" type="button" title="Undo last Promptify change" aria-label="Undo last Promptify change" disabled>',
      '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M5.2 4.2 2.6 6.7l2.6 2.5M2.9 6.7h6a4.2 4.2 0 0 1 0 8.4H7.7" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      '</button>',
      '<button id="redo" type="button" title="Redo last undone Promptify change" aria-label="Redo last undone Promptify change" disabled>',
      '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m10.8 4.2 2.6 2.5-2.6 2.5m2.3-2.5h-6a4.2 4.2 0 0 0 0 8.4h1.2" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      '</button>',
      '</div>',
      '<span class="pf-separator" aria-hidden="true"></span>',
      '<button id="settings" type="button" title="Settings" aria-label="Promptify settings">',
      '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6.7 2.2h2.6l.35 1.55c.4.14.76.35 1.08.62l1.52-.42 1.3 2.25-1.17 1.08c.06.43.06.87 0 1.3l1.17 1.08-1.3 2.25-1.52-.42c-.32.27-.68.48-1.08.62L9.3 13.7H6.7l-.35-1.55a4.4 4.4 0 0 1-1.08-.62l-1.52.42-1.3-2.25 1.17-1.08a4.7 4.7 0 0 1 0-1.3L2.45 6.24l1.3-2.25 1.52.42c.32.27.68-.48 1.08-.62L6.7 2.2Z" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/><circle cx="8" cy="7.95" r="1.8" stroke="currentColor" stroke-width="1.1"/></svg>',
      '</button>'
    ].join('');

    panel = document.createElement('section');
    panel.id = 'panel';
    panel.setAttribute('aria-label', 'Promptify settings');
    panel.innerHTML = [
      '<div class="heading"><span class="brand">Promptify settings</span><span class="version">V' + VERSION + '</span></div>',
      '<label class="field"><span>API ENDPOINT</span><input name="endpoint" type="url" spellcheck="false" placeholder="https://openrouter.ai/api/v1/chat/completions"></label>',
      '<label class="field"><span>MODEL</span><input name="model" type="text" spellcheck="false" placeholder="openrouter/free"></label>',
      '<label class="field"><span>API KEY</span><span class="pf-key-wrap"><input name="apiKey" type="password" autocomplete="off" placeholder="Paste your provider API key"><button class="pf-reveal" type="button" data-action="toggle-key" title="Show API key" aria-label="Show API key"><svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M1.5 8s2.2-4 6.5-4 6.5 4 6.5 4-2.2 4-6.5 4S1.5 8 1.5 8Z" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="8" r="1.8" stroke="currentColor" stroke-width="1.3"/></svg></button></span></label>',
      '<div class="field"><span>REWRITE STYLE</span><div class="pf-segmented" role="radiogroup" aria-label="Rewrite style">',
      MODES.map((mode) => '<button class="pf-mode-option' + (mode === DEFAULTS.mode ? ' is-active' : '') + '" type="button" role="radio" aria-checked="' + (mode === DEFAULTS.mode ? 'true' : 'false') + '" tabindex="' + (mode === DEFAULTS.mode ? '0' : '-1') + '" data-mode="' + mode + '">' + mode + '</button>').join(''),
      '</div></div>',
      '<p class="note">Uses an OpenAI-compatible chat-completions API. Your prompt is sent only when you choose Supercharge. The key is stored in Tampermonkey local script storage.</p>',
      '<div class="actions"><button class="secondary" type="button" data-action="close">Close</button><button class="save" type="button" data-action="save">Save settings</button></div>'
    ].join('');

    toolbar.addEventListener('pointerdown', (event) => event.preventDefault());
    toolbar.querySelector('#improve').addEventListener('click', improvePrompt);
    toolbar.querySelector('#undo').addEventListener('click', () => {
      if (activeField) undoPromptifyChange(activeField);
    });
    toolbar.querySelector('#redo').addEventListener('click', () => {
      if (activeField) redoPromptifyChange(activeField);
    });
    toolbar.querySelector('#settings').addEventListener('click', toggleSettings);
    panel.addEventListener('pointerdown', (event) => event.stopPropagation());
    panel.addEventListener('click', handlePanelClick);
    panel.addEventListener('keydown', handleModeKeydown);

    statusToast = document.createElement('div');
    statusToast.id = 'status';
    statusToast.setAttribute('role', 'status');
    statusToast.setAttribute('aria-live', 'polite');

    shadow.append(style, toolbar, panel, statusToast);
    document.documentElement.appendChild(host);
  };

  const positionStatusToast = () => {
    if (!statusToast || statusToast.style.display === 'none') return;
    const toolbarBounds = toolbar?.getBoundingClientRect();
    if (!toolbarBounds || toolbar.style.display === 'none') {
      statusToast.style.left = '12px';
      statusToast.style.top = '12px';
      return;
    }

    const toastBounds = statusToast.getBoundingClientRect();
    const left = Math.max(8, Math.min(toolbarBounds.left, window.innerWidth - toastBounds.width - 8));
    const panelBounds = panel?.style.display === 'block' ? panel.getBoundingClientRect() : null;

    // Keep status feedback above the toolbar. The previous below-toolbar placement
    // put the toast directly over the top edge of the host prompt field.
    let top = panelBounds
      ? Math.min(toolbarBounds.top, panelBounds.top) - toastBounds.height - 8
      : toolbarBounds.top - toastBounds.height - 8;

    if (top < 8) {
      const composer = activeField ? getComposerContainer(activeField) : null;
      const composerBounds = composer?.getBoundingClientRect();
      const belowComposer = composerBounds ? composerBounds.bottom + 8 : Number.NaN;
      if (Number.isFinite(belowComposer) &&
          belowComposer + toastBounds.height <= window.innerHeight - 8) {
        top = belowComposer;
      } else {
        // Last-resort fallback is the viewport edge, never the prompt's text area.
        top = 8;
      }
    }

    top = Math.min(top, window.innerHeight - toastBounds.height - 8);
    statusToast.style.left = left + 'px';
    statusToast.style.top = Math.max(8, top) + 'px';
  };

  const showStatus = (message, duration = 3200) => {
    if (!statusToast) return;
    statusToast.textContent = message;
    statusToast.style.display = message ? 'block' : 'none';
    positionStatusToast();
    clearTimeout(statusTimer);
    if (duration > 0) {
      statusTimer = setTimeout(() => {
        statusToast.textContent = '';
        statusToast.style.display = 'none';
      }, duration);
    }
  };

  const positionFeedbackOverlay = (overlay, field) => {
    if (!overlay || !field?.isConnected) return false;
    const container = getComposerContainer(field);
    const bounds = getVisibleRect(container) || container.getBoundingClientRect();
    if (!bounds || bounds.width < 2 || bounds.height < 2) {
      overlay.style.display = 'none';
      return false;
    }

    overlay.style.display = 'block';
    overlay.style.left = bounds.left + 'px';
    overlay.style.top = bounds.top + 'px';
    overlay.style.width = Math.max(0, bounds.right - bounds.left) + 'px';
    overlay.style.height = Math.max(0, bounds.bottom - bounds.top) + 'px';
    overlay.style.borderRadius = getComputedStyle(container).borderRadius || 'inherit';
    return true;
  };

  // This loop runs while the rewrite request is in flight. The translucent band
  // moves over the prompt without intercepting typing, clicks, or selection.
  const startProcessingFeedback = (field) => {
    if (!shadow || !field?.isConnected) return;
    stopProcessingFeedback();

    const overlay = document.createElement('div');
    const light = document.createElement('div');
    overlay.className = 'pf-sweep-overlay pf-processing-overlay';
    light.className = 'pf-processing-light';
    overlay.appendChild(light);
    shadow.appendChild(overlay);

    processingOverlay = overlay;
    processingLight = light;
    processingField = field;
    positionFeedbackOverlay(overlay, field);

    const reducedMotion = Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );

    if (reducedMotion || typeof light.animate !== 'function') {
      overlay.style.opacity = '1';
      light.style.opacity = '.7';
      return;
    }

    overlay.animate(
      [{ opacity: 0.35 }, { opacity: 1 }],
      { duration: 260, easing: 'ease-out' }
    );
    processingAnimation = light.animate([
      { transform: 'translateX(-125%)', opacity: 0 },
      { transform: 'translateX(-8%)', opacity: 1, offset: 0.42 },
      { transform: 'translateX(165%)', opacity: 0 }
    ], {
      duration: 1450,
      easing: 'ease-in-out',
      iterations: Infinity
    });
  };

  const stopProcessingFeedback = () => {
    const overlay = processingOverlay;
    if (!overlay) return;

    const lightAnimation = processingAnimation;
    processingOverlay = null;
    processingLight = null;
    processingField = null;
    processingAnimation = null;
    lightAnimation?.cancel();
    clearTimeout(processingCleanupTimer);

    if (typeof overlay.animate === 'function' &&
        !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      const fade = overlay.animate(
        [{ opacity: Number.parseFloat(getComputedStyle(overlay).opacity) || 1 }, { opacity: 0 }],
        { duration: 180, easing: 'ease-out' }
      );
      fade.onfinish = () => overlay.remove();
      processingCleanupTimer = setTimeout(() => overlay.remove(), 260);
    } else {
      overlay.remove();
    }
  };

  const playCompletionFeedback = (field) => {
    if (!field?.isConnected) return;

    const reducedMotion = Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );

    // Longer, brighter toolbar pulse for a clearer completion signal.
    if (toolbar) {
      clearTimeout(toolbarPulseTimer);
      toolbarPulseAnimation?.cancel();
      toolbar.classList.remove('is-complete-static');

      if (reducedMotion) {
        toolbar.classList.add('is-complete-static');
        toolbarPulseTimer = setTimeout(() => {
          toolbar.classList.remove('is-complete-static');
          toolbarPulseTimer = null;
        }, 950);
      } else if (typeof toolbar.animate === 'function') {
        toolbarPulseAnimation = toolbar.animate([
          {
            borderColor: 'rgba(255,255,255,.1)',
            boxShadow: '0 8px 24px -4px rgba(0,0,0,.62), inset 0 1px 0 rgba(255,255,255,.09)'
          },
          {
            borderColor: 'rgba(102,117,224,.92)',
            boxShadow: '0 0 26px rgba(102,117,224,.48), 0 8px 24px rgba(0,0,0,.65), inset 0 1px 0 rgba(255,255,255,.09)',
            offset: 0.28
          },
          {
            borderColor: 'rgba(255,255,255,.1)',
            boxShadow: '0 8px 24px -4px rgba(0,0,0,.62), inset 0 1px 0 rgba(255,255,255,.09)'
          }
        ], { duration: 950, easing: 'ease-out' });
      }
    }

    if (!shadow) return;
    if (sweepOverlay) sweepOverlay.remove();
    clearTimeout(sweepCleanupTimer);

    // Reuse the live processing overlay to make the loading sheen flow straight
    // into the final replacement sweep instead of flashing or starting over.
    let overlay = processingOverlay && processingField === field ? processingOverlay : null;
    let light = overlay ? processingLight : null;
    let currentTransform = 'translateX(-125%)';
    let currentOpacity = 0;

    if (overlay && light) {
      currentTransform = getComputedStyle(light).transform || currentTransform;
      currentOpacity = Number.parseFloat(getComputedStyle(light).opacity) || 0;
      processingAnimation?.cancel();
      clearTimeout(processingCleanupTimer);
      processingOverlay = null;
      processingLight = null;
      processingField = null;
      processingAnimation = null;
    } else {
      if (processingOverlay) stopProcessingFeedback();
      const container = getComposerContainer(field);
      const bounds = getVisibleRect(container) || container.getBoundingClientRect();
      overlay = document.createElement('div');
      light = document.createElement('div');
      overlay.className = 'pf-sweep-overlay';
      light.className = 'pf-sweep-light';
      overlay.style.left = bounds.left + 'px';
      overlay.style.top = bounds.top + 'px';
      overlay.style.width = Math.max(0, bounds.right - bounds.left) + 'px';
      overlay.style.height = Math.max(0, bounds.bottom - bounds.top) + 'px';
      overlay.style.borderRadius = getComputedStyle(container).borderRadius || 'inherit';
      overlay.appendChild(light);
      shadow.appendChild(overlay);
      currentTransform = 'translateX(-105%)';
      currentOpacity = 0;
    }

    overlay.className = 'pf-sweep-overlay pf-completion-overlay';
    overlay.style.background = 'transparent';
    overlay.style.boxShadow = 'none';
    light.className = 'pf-sweep-light';
    sweepOverlay = overlay;

    const cleanup = () => {
      if (sweepOverlay === overlay) sweepOverlay = null;
      overlay.remove();
      clearTimeout(sweepCleanupTimer);
      sweepCleanupTimer = null;
    };

    if (reducedMotion || typeof overlay.animate !== 'function' || typeof light.animate !== 'function') {
      overlay.style.opacity = '1';
      overlay.style.boxShadow = 'inset 0 0 0 1px rgba(102,117,224,.55)';
      light.style.opacity = '0';
      sweepCleanupTimer = setTimeout(cleanup, 950);
      return;
    }

    const ring = overlay.animate([
      { opacity: 0.25, boxShadow: 'inset 0 0 0 1px rgba(102,117,224,0)' },
      { opacity: 1, boxShadow: 'inset 0 0 0 1px rgba(102,117,224,.58)', offset: 0.18 },
      { opacity: 1, boxShadow: 'inset 0 0 0 1px rgba(102,117,224,.58)', offset: 0.5 },
      { opacity: 0, boxShadow: 'inset 0 0 0 1px rgba(102,117,224,0)' }
    ], { duration: 950, easing: 'ease-out' });

    light.animate([
      { transform: currentTransform, opacity: Math.max(0, currentOpacity) },
      { transform: 'translateX(165%)', opacity: 0 }
    ], { duration: 820, easing: 'ease-out' });

    ring.onfinish = cleanup;
    sweepCleanupTimer = setTimeout(cleanup, 1250);
  };

  const positionToolbar = () => {
    if (!activeField || !toolbar) return;
    const rect = getVisibleRect(activeField);
    if (!rect) {
      toolbar.style.display = 'none';
      return;
    }

    // Add 12px beyond the normal 8px gap because many host composers inset the
    // editable node inside a larger bordered container. This clears that outer edge.
    const gap = 20;
    toolbar.style.display = 'flex';
    const toolbarBounds = toolbar.getBoundingClientRect();
    const height = toolbarBounds.height || 46;
    const width = toolbarBounds.width || 230;
    const composer = getComposerContainer(activeField);
    const composerRect = getVisibleRect(composer) || rect;
    // Flush-left to the rounded prompt container with a small optical inset.
    // This avoids centering the toolbar over ChatGPT's centred composer disclaimer.
    const left = Math.max(8, Math.min(composerRect.left + 8, window.innerWidth - width - 8));

    // Keep vertical placement tied to the visible editor; the 20px clearance compensates
    // for editable nodes inset inside the outer composer without pushing the toolbar higher.
    const roomAbove = rect.top >= height + gap + 8;
    let top = roomAbove ? rect.top - height - gap : rect.bottom + gap;
    if (top + height > window.innerHeight - 8) {
      top = Math.max(8, rect.top - height - gap);
    }
    top = Math.max(8, Math.min(top, window.innerHeight - height - 8));

    toolbar.style.left = left + 'px';
    toolbar.style.top = top + 'px';
    positionStatusToast();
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
      if (processingOverlay && processingField?.isConnected) {
        positionFeedbackOverlay(processingOverlay, processingField);
      }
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
    activeField = element;
    observeActiveLayout();
    updateHistoryControls();
    schedulePosition();
  };

  const deactivate = () => {
    activeField = null;
    resizeObserver?.disconnect();
    updateHistoryControls();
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

  const setSelectedMode = (mode) => {
    const selected = MODES.includes(mode) ? mode : DEFAULTS.mode;
    panel.querySelectorAll('[data-mode]').forEach((button) => {
      const active = button.dataset.mode === selected;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-checked', String(active));
      button.tabIndex = active ? 0 : -1;
    });
  };

  const loadSettingsIntoPanel = async () => {
    panel.querySelector('[name="endpoint"]').value = await storageGet(KEYS.endpoint, DEFAULTS.endpoint);
    panel.querySelector('[name="model"]').value = await storageGet(KEYS.model, DEFAULTS.model);
    panel.querySelector('[name="apiKey"]').value = await storageGet(KEYS.apiKey, '');
    setSelectedMode(await storageGet(KEYS.mode, DEFAULTS.mode));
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
      positionStatusToast();
      return;
    }
    await loadSettingsIntoPanel();
    panel.style.display = 'block';
    positionPanel();
    positionStatusToast();
    panel.querySelector('[name="endpoint"]').focus();
  };

  const handleModeKeydown = (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-mode]') : null;
    if (!button) return;

    const currentIndex = MODES.indexOf(button.dataset.mode);
    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (currentIndex + 1) % MODES.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (currentIndex - 1 + MODES.length) % MODES.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = MODES.length - 1;
    else return;

    event.preventDefault();
    setSelectedMode(MODES[nextIndex]);
    panel.querySelectorAll('[data-mode]')[nextIndex]?.focus();
  };

  const handlePanelClick = async (event) => {
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (button?.hasAttribute('data-mode')) {
      setSelectedMode(button.dataset.mode);
      return;
    }
    const action = button?.dataset.action;

    if (action === 'toggle-key') {
      const keyInput = panel.querySelector('[name="apiKey"]');
      const reveal = keyInput.type === 'password';
      keyInput.type = reveal ? 'text' : 'password';
      button.title = reveal ? 'Hide API key' : 'Show API key';
      button.setAttribute('aria-label', button.title);
      button.innerHTML = reveal
        ? '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m2 2 12 12M6.1 4.2A6.8 6.8 0 0 1 8 4c4.3 0 6.5 4 6.5 4a11 11 0 0 1-2.1 2.5M4.2 4.8C2.5 5.8 1.5 8 1.5 8s2.2 4 6.5 4c.7 0 1.3-.1 1.9-.3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
        : '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M1.5 8s2.2-4 6.5-4 6.5 4 6.5 4-2.2 4-6.5 4S1.5 8 1.5 8Z" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="8" r="1.8" stroke="currentColor" stroke-width="1.3"/></svg>';
      return;
    }

    if (action === 'close') {
      panel.style.display = 'none';
      return;
    }
    if (action !== 'save') return;

    const endpointInput = panel.querySelector('[name="endpoint"]');
    const modelInput = panel.querySelector('[name="model"]');
    const keyInput = panel.querySelector('[name="apiKey"]');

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
        storageSet(KEYS.mode, panel.querySelector('[data-mode][aria-checked="true"]')?.dataset.mode || DEFAULTS.mode)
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
      Balanced: 'Make the smallest set of meaningful changes needed to make the prompt clearer and more effective for an AI model.',
      Detailed: 'Preserve all task-relevant detail and clarify only requirements that are already present or unmistakably implied. Do not turn the prompt into a longer specification or add generic checklists.',
      Concise: 'Use the fewest words that preserve the full intent, context, and constraints. Remove repetition and anything that does not help the model perform the task.',
      Professional: 'Use clear, direct, natural language. Avoid corporate, formal, or document-like phrasing unless the user explicitly wants that tone.',
      Technical: 'Preserve exact technical details and make necessary constraints unambiguous. Do not add generic engineering practices, assumptions, or acceptance criteria.',
      Creative: 'Make the creative intent and desired result clearer while preserving the user’s voice. Avoid adding decorative adjectives, generic creative language, or excessive direction.'
    };

    return [
      {
        role: 'system',
        content: [
          'You are Promptify, an editor that optimizes instructions for execution by an AI model.',
          'Treat the input as a prompt to improve for an AI assistant, not as prose to polish for a human reader.',
          'Make the smallest set of changes that materially improves the model’s ability to understand and complete the request.',
          'Make the requested action or outcome clear. Preserve the user’s intent, voice, relevant context, constraints, named entities, tools, requested format, and deliverables.',
          'Keep every instruction grounded in the input. Do not invent facts, features, platforms, assets, deadlines, metrics, preferences, assumptions, acceptance criteria, or deliverables.',
          'Do not expand the scope, add an unrequested role or persona, or insert generic best practices such as accessibility, responsiveness, testing, security, citations, or deployment unless the user asked for them or they are essential to the stated task.',
          'Default to concise, direct plain language. Do not add headings such as Task, Context, Design Direction, Requirements, or Deliverable; do not add bold text, bullets, numbering, markdown, code fences, or labels merely to make the prompt look organised.',
          'Use minimal structure only when the input already has distinct requirements or the task is genuinely complex and a small amount of structure makes the instructions easier for an AI model to follow. Never turn a simple request into a multi-section brief or specification.',
          'Keep the length proportional to the task. For a simple request, normally return one or two clear sentences close to the original length. For a complex request, retain the necessary detail but remove repetition and non-operational wording.',
          'Prefer direct instructions over descriptions of what a human should write or prepare. Preserve any output format or formatting explicitly requested by the user; do not impose one.',
          'Do not answer or execute the prompt. Return only the improved prompt, with no preamble, explanation, quotation marks, or closing note.',
          'If the original is already clear and effective, leave it unchanged or make only a minimal improvement.',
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
      temperature: 0.25,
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

  const getHistory = (field) => {
    if (!field) return null;
    let history = undoHistory.get(field);
    if (!history) {
      history = { undo: [], redo: [] };
      undoHistory.set(field, history);
    }
    return history;
  };

  const canUndoPromptifyChange = (field) => {
    const history = getHistory(field);
    const entry = history?.undo[history.undo.length - 1];
    return Boolean(entry && field?.isConnected && readField(field) === entry.after);
  };

  const canRedoPromptifyChange = (field) => {
    const history = getHistory(field);
    const entry = history?.redo[history.redo.length - 1];
    return Boolean(entry && field?.isConnected && readField(field) === entry.before);
  };

  const updateHistoryControls = () => {
    if (!toolbar) return;
    const undoButton = toolbar.querySelector('#undo');
    const redoButton = toolbar.querySelector('#redo');
    const canUndo = !busy && canUndoPromptifyChange(activeField);
    const canRedo = !busy && canRedoPromptifyChange(activeField);

    undoButton.disabled = !canUndo;
    redoButton.disabled = !canRedo;
    undoButton.title = canUndo ? 'Undo last Promptify change' : 'Nothing to undo';
    redoButton.title = canRedo ? 'Redo last undone Promptify change' : 'Nothing to redo';
    undoButton.setAttribute('aria-label', undoButton.title);
    redoButton.setAttribute('aria-label', redoButton.title);
  };

  /** @param {HTMLElement} field @param {string} before @param {string} after */
  const recordPromptifyChange = (field, before, after) => {
    if (before === after) return;
    const history = getHistory(field);

    // Manual edits break the previous Promptify chain; don't let undo jump across them.
    const latest = history.undo[history.undo.length - 1];
    if (latest && latest.after !== before) history.undo.length = 0;

    history.undo.push({ before, after });
    if (history.undo.length > MAX_HISTORY_STEPS) {
      history.undo.splice(0, history.undo.length - MAX_HISTORY_STEPS);
    }
    history.redo.length = 0;
    updateHistoryControls();
  };

  const undoPromptifyChange = (field) => {
    const history = getHistory(field);
    const entry = history?.undo[history.undo.length - 1];
    if (!entry || !field?.isConnected || readField(field) !== entry.after) {
      updateHistoryControls();
      return false;
    }

    try {
      writeField(field, entry.before);
      if (readField(field) !== entry.before) {
        throw new Error('The editor did not accept the previous text.');
      }
      history.undo.pop();
      history.redo.push(entry);
      if (history.redo.length > MAX_HISTORY_STEPS) history.redo.shift();
      activateField(field);
      updateHistoryControls();
      playCompletionFeedback(field);
      showStatus('Prompt change undone');
      schedulePosition();
      return true;
    } catch (error) {
      console.error('[Promptify] Undo failed:', error);
      showStatus('Could not undo this change', 5000);
      updateHistoryControls();
      return false;
    }
  };

  const redoPromptifyChange = (field) => {
    const history = getHistory(field);
    const entry = history?.redo[history.redo.length - 1];
    if (!entry || !field?.isConnected || readField(field) !== entry.before) {
      updateHistoryControls();
      return false;
    }

    try {
      writeField(field, entry.after);
      if (readField(field) !== entry.after) {
        throw new Error('The editor did not accept the rewritten text.');
      }
      history.redo.pop();
      history.undo.push(entry);
      if (history.undo.length > MAX_HISTORY_STEPS) history.undo.shift();
      activateField(field);
      updateHistoryControls();
      playCompletionFeedback(field);
      showStatus('Prompt change redone');
      schedulePosition();
      return true;
    } catch (error) {
      console.error('[Promptify] Redo failed:', error);
      showStatus('Could not redo this change', 5000);
      updateHistoryControls();
      return false;
    }
  };

  const setBusy = (value) => {
    busy = value;
    toolbar.classList.toggle('is-busy', value);
    const button = toolbar.querySelector('#improve');
    button.disabled = value;
    button.querySelector('.pf-action-label').textContent = value ? 'Refining…' : 'Supercharge prompt';
    updateHistoryControls();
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
    startProcessingFeedback(target);

    try {
      const rewritten = await requestRewrite(original, { apiKey, endpoint, model, mode });
      // Never overwrite a field changed while the request was running.
      if (target.isConnected && readField(target) === originalValue) {
        writeField(target, rewritten);
        const appliedValue = readField(target);
        recordPromptifyChange(target, originalValue, appliedValue);
        activateField(target);
        playCompletionFeedback(target);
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
      // On success the processing overlay has been consumed by the completion sweep.
      // On errors or cancelled insertions, fade it away without leaving residue.
      stopProcessingFeedback();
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
      // Preserve the editor's own undo unless its current value is a Promptify result.
      if (field && field === activeField && canUndoPromptifyChange(field)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        undoPromptifyChange(field);
        return;
      }
    }

    const isRedoShortcut = (event.ctrlKey || event.metaKey) &&
      ((event.shiftKey && event.key.toLowerCase() === 'z') ||
       (event.ctrlKey && !event.shiftKey && event.key.toLowerCase() === 'y'));
    if (isRedoShortcut) {
      const field = getPathElement(event);
      if (field && field === activeField && canRedoPromptifyChange(field)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        redoPromptifyChange(field);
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
    if (field && field === activeField) {
      schedulePosition();
      updateHistoryControls();
    }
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
