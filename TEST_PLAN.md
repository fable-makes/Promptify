# Promptify — functional test plan

Run these checks after installing the userscript in Tampermonkey. Record browser, website, and result when a check fails.

## 1. Detection and focus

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
- [ ] Settings can be opened with the toolbar and with `Alt/Ctrl/Cmd + Shift + P`.

## 2. Rewrite and undo

- [ ] Empty prompt produces a helpful message and does not call the provider.
- [ ] Prompt exceeding 100,000 characters is rejected before a request is sent.
- [ ] Missing API key opens settings.
- [ ] A valid provider configuration saves and persists after a page reload.
- [ ] A successful rewrite replaces the active field and leaves the field focused.
- [ ] Consecutive Promptify rewrites can be undone one at a time with Ctrl+Z / Cmd+Z.
- [ ] Undo restores the exact previous text, including whitespace.
- [ ] If the user edits after a rewrite, Ctrl+Z performs the editor's normal undo instead of skipping their edits.
- [ ] Undo on a different field does not affect another field's history.
- [ ] The six rewrite styles produce visibly different instruction emphasis.
- [ ] Provider authentication, model, rate-limit, and network errors are shown without clearing the original prompt.
- [ ] If the prompt is edited while a rewrite is in flight, Promptify does not replace the newer text.

## 3. Provider validation and security

- [ ] OpenRouter endpoint and a valid OpenRouter model ID are accepted.
- [ ] Known provider hosts are accepted; unknown remote hosts are rejected.
- [ ] Remote HTTP endpoints, embedded URL credentials, and URL fragments are rejected.
- [ ] Invalid model IDs and API keys containing control characters are rejected.
- [ ] Oversized API responses and rewritten outputs are rejected gracefully.
- [ ] No request is sent simply by focusing an editor.
- [ ] Only the active prompt text is sent after the user clicks **Supercharge prompt**.
- [ ] The API key is not placed in page DOM or browser console output.
- [ ] No conversation history or surrounding page content is sent.

## 4. Website compatibility

Test each current target website in the browser you plan to use:

- [ ] ChatGPT
- [ ] Claude
- [ ] Gemini
- [ ] At least one additional site with a standard textarea or contenteditable editor

Website editor markup changes over time. A failure on one site should lead to a targeted adapter rather than increasingly broad selectors that accidentally capture unrelated fields.
