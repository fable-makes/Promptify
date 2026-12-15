# Promptify — functional test plan

Run these checks after installing the userscript in Tampermonkey. Record browser, website, and result when a check fails.

## 1. Detection and focus

- [ ] A standard `textarea` receives the active outline and toolbar.
- [ ] A standard `contenteditable="true"` element receives the active outline and toolbar.
- [ ] An ARIA `role="textbox"` editor is detected.
- [ ] Clicking a different prompt field moves the highlight and toolbar to that field.
- [ ] Clicking elsewhere removes the highlight and hides the toolbar.
- [ ] The toolbar remains positioned correctly while the page scrolls or resizes.
- [ ] Settings can be opened with the toolbar and with `Alt/Ctrl + Shift + P`.

## 2. Rewrite flow

- [ ] Empty prompt produces a helpful message and does not call the provider.
- [ ] Missing API key opens settings.
- [ ] A valid provider configuration saves and persists after a page reload.
- [ ] A successful rewrite replaces the active field and leaves the field focused.
- [ ] The six rewrite styles produce visibly different instruction emphasis.
- [ ] Provider authentication, model, rate-limit, and network errors are shown without clearing the original prompt.
- [ ] If the prompt is edited while a rewrite is in flight, Promptify does not replace the newer text.

## 3. Website compatibility

Test each current target website in the browser you plan to use:

- [ ] ChatGPT
- [ ] Claude
- [ ] Gemini
- [ ] At least one additional site with a standard textarea or contenteditable editor

Website editor markup changes over time. A failure on one site should lead to a targeted adapter rather than increasingly broad selectors that accidentally capture unrelated fields.

## 4. Privacy and safety

- [ ] No request is sent simply by focusing an editor.
- [ ] Only the active prompt text is sent after the user clicks **Supercharge prompt**.
- [ ] A failed request leaves the original text intact.
- [ ] The API key is not placed in page DOM or browser console output.
- [ ] No conversation history or surrounding page content is sent.
