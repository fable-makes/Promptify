# Promptify — functional test plan

Run these checks after installing the userscript in Tampermonkey. Record browser, website, and result when a check fails.

## 1. Detection, focus and positioning

- [ ] A standard `textarea` receives the active outline and toolbar.
- [ ] A standard `contenteditable="true"` element receives the active outline and toolbar.
- [ ] An ARIA `role="textbox"` editor is detected.
- [ ] Clicking a different prompt field moves the highlight and toolbar to that field.
- [ ] Clicking elsewhere removes the highlight and hides the toolbar.
- [ ] The toolbar remains correctly anchored while typing causes the editor or surrounding layout to move.
- [ ] The toolbar tracks nested scroll containers and window/visual-viewport scrolling.
- [ ] If an editor is taller than its visible scroll container, the toolbar anchors to the visible intersection rather than an off-screen edge.
- [ ] The toolbar hides when the editor is fully clipped or outside the viewport, then returns when it becomes visible again.
- [ ] Editor resize, multiline expansion, and IME composition keep the toolbar positioned correctly.

## 2. Toolbar UI and history

- [ ] The redesigned toolbar remains visually isolated from the host website.
- [ ] The primary action, Undo, Redo, status and Settings remain visible and correctly aligned at common viewport widths.
- [ ] Undo and Redo buttons have accessible labels and meaningful tooltips.
- [ ] Both history buttons are disabled when there is no applicable history.
- [ ] A successful Promptify rewrite enables Undo.
- [ ] Undo restores the previous text exactly and enables Redo.
- [ ] Redo reapplies the rewritten text and enables Undo.
- [ ] Multiple rewrite steps can be undone and redone one at a time.
- [ ] Applying a new rewrite after undo clears the redo branch.
- [ ] Manual editing prevents an unsafe history jump.
- [ ] Controls become disabled while a rewrite request is in progress.
- [ ] Hover, press, focus-visible and reduced-motion states behave correctly.
- [ ] Toolbar buttons work with pointer interaction and do not require keyboard shortcuts.

## 3. Rewrite and provider validation

- [ ] Empty prompt produces a helpful message and does not call the provider.
- [ ] Prompt exceeding 100,000 characters is rejected before a request is sent.
- [ ] Missing API key opens settings.
- [ ] A valid provider configuration saves and persists after a page reload.
- [ ] A successful rewrite replaces the active field and leaves the field focused.
- [ ] The six rewrite styles produce visibly different instruction emphasis.
- [ ] Provider authentication, model, rate-limit, and network errors are shown without clearing the original prompt.
- [ ] If the prompt is edited while a rewrite is in flight, Promptify does not replace the newer text.
- [ ] OpenRouter endpoint and a valid OpenRouter model ID are accepted.
- [ ] Known provider hosts are accepted; unknown remote hosts are rejected.
- [ ] Remote HTTP endpoints, embedded URL credentials, and URL fragments are rejected.
- [ ] Oversized API responses and rewritten outputs are rejected gracefully.

## 4. Privacy and website compatibility

- [ ] No request is sent simply by focusing an editor.
- [ ] Only the active prompt text is sent after the user clicks **Supercharge prompt**.
- [ ] The API key is not placed in page DOM or browser console output.
- [ ] No conversation history or surrounding page content is sent.
- [ ] Test ChatGPT, Claude, Gemini, and at least one additional site with a standard prompt editor.
- [ ] Check keyboard navigation and screen-reader labels for the toolbar.

Website editor markup changes over time. A failure on one site should lead to a targeted adapter rather than increasingly broad selectors that accidentally capture unrelated fields.
