# Promptify — functional test plan

Run these checks after installing the userscript in Tampermonkey. Record browser, website, and result when a check fails.

## 1. Detection, focus and positioning

- [ ] A standard `textarea` receives the floating toolbar without any Promptify outline or class added to the host page.
- [ ] A standard `contenteditable="true"` element receives the toolbar without changing its native focus styling.
- [ ] An ARIA `role="textbox"` editor is detected.
- [ ] Clicking a different prompt field moves the toolbar to that field without applying a host-page highlight.
- [ ] Clicking elsewhere hides the toolbar.
- [ ] The toolbar remains correctly anchored while typing causes the editor or surrounding layout to move.
- [ ] The toolbar tracks nested scroll containers and window/visual-viewport scrolling.
- [ ] If an editor is taller than its visible scroll container, the toolbar anchors to the visible intersection rather than an off-screen edge.
- [ ] The toolbar hides when the editor is fully clipped or outside the viewport, then returns when it becomes visible again.

## 2. Toolbar and history controls

- [ ] The primary action, Undo, Redo, Settings and status remain aligned at common viewport widths.
- [ ] The toolbar uses a pill-shaped outer surface, pill primary action, and circular 28px history/settings controls.
- [ ] The toolbar aligns 8px inside the nearest rounded outer composer edge and does not cover ChatGPT's centred disclaimer text.
- [ ] The toolbar keeps the existing vertical clearance above the editable field without touching the composer border.
- [ ] The primary action uses a tuning/sliders SVG icon rather than a directional arrow.
- [ ] During a rewrite, the primary action shows a 14px spinner with a 2px ring (`rgba(255,255,255,.25)`) and white leading arc beside **Refining…**, without changing the toolbar's width.
- [ ] While the request is pending, a soft periwinkle shimmer visibly travels across the prompt composer without blocking typing, clicks, or selection.
- [ ] The processing shimmer transitions into the completion sweep without disappearing or restarting abruptly when the rewritten text is inserted.
- [ ] If the rewrite fails or is not inserted, the processing shimmer fades away and leaves no overlay behind.
- [ ] The status toast appears above the toolbar, or below the outer composer when there is insufficient room, and never covers the prompt text.
- [ ] Enabled Undo/Redo controls are legible; disabled controls remain visible and muted.
- [ ] Undo and Redo buttons have accessible labels and meaningful titles.
- [ ] Undo and Redo work by pointer interaction without keyboard shortcuts.
- [ ] A successful Promptify rewrite enables Undo.
- [ ] Undo restores previous text and enables Redo.
- [ ] Redo reapplies the rewrite and enables Undo.
- [ ] A successful rewrite, Undo, and Redo each trigger a 950ms periwinkle toolbar pulse and an 820ms left-to-right sheen over the rounded composer.
- [ ] The temporary sheen overlay is pointer-events-none and is removed after the animation, leaving no host-editor styles behind.
- [ ] Replaced text enters with a 220ms opacity animation.
- [ ] Completion feedback uses Web Animations API effects: a 650ms toolbar pulse and 550ms composer sheen.
- [ ] Reduced-motion preferences show a still periwinkle cue without the moving sweep.
- [ ] Multiple rewrite steps can be undone and redone one at a time.
- [ ] Applying a new rewrite after undo clears the redo branch.
- [ ] Manual editing prevents an unsafe history jump.
- [ ] Controls become disabled while a rewrite request is in progress.
- [ ] Hover, press, focus-visible and reduced-motion states behave correctly.

## 3. Settings panel

- [ ] Settings title/version row is visually separated from the form.
- [ ] Labels, fields, and helper text have clear spacing and hierarchy.
- [ ] Inputs appear recessed relative to the panel.
- [ ] Six rewrite styles appear in a compact segmented selector with 5px inner padding and 6px gaps in both directions.
- [ ] The segmented selector responds to pointer selection and arrow/Home/End keyboard navigation.
- [ ] The active rewrite style persists after saving and reopening settings.
- [ ] The settings footer has a subtle top divider.
- [ ] API key is masked by default.
- [ ] Show/hide API key toggles visibility without modifying the saved value.
- [ ] Close and Save settings buttons have consistent dimensions.
- [ ] The settings panel maintains an 8px gap from the toolbar whether positioned above or below it.

## 4. Rewrite and provider validation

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

## 5. AI-first rewrite quality

- [ ] A simple one-sentence request remains a concise, direct instruction, normally one or two sentences.
- [ ] A simple request is not expanded into a multi-section brief or specification.
- [ ] Plain text is the default; headings, bold text, bullets, numbering, labels, and Markdown are omitted unless explicitly requested or materially useful for a genuinely complex task.
- [ ] Complex requests retain all meaningful requirements while using only the minimum structure needed for reliable interpretation.
- [ ] No unrequested roles, personas, features, platforms, assets, deadlines, metrics, assumptions, acceptance criteria, or generic best practices are introduced.
- [ ] The rewrite preserves the requested output format when the user explicitly specifies one.
- [ ] All six rewrite styles follow the shared AI-first rules and differ only in the kind of improvement they emphasize.
- [ ] If the original prompt is already clear and effective, the rewrite makes only minimal changes.

## 6. Privacy and website compatibility

- [ ] No request is sent simply by focusing an editor.
- [ ] Only the active prompt text is sent after the user clicks **Supercharge prompt**.
- [ ] The API key is not placed in page DOM or browser console output.
- [ ] No conversation history or surrounding page content is sent.
- [ ] Test ChatGPT, Claude, Gemini, and at least one additional site with a standard prompt editor.
- [ ] Check keyboard navigation and screen-reader labels for the toolbar.

Website editor markup changes over time. A failure on one site should lead to a targeted adapter rather than increasingly broad selectors that accidentally capture unrelated fields.
