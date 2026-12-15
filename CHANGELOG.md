# Changelog

## 0.3.0 — 2026-12-15

### Added
- Multi-step Promptify undo using Ctrl+Z / Cmd+Z.
- Visible-area intersection logic so the toolbar anchors to the portion of an editor that is actually on screen.

### Improved
- Toolbar position is coalesced through requestAnimationFrame and updated on editor input, keyup, composition, selection, scroll, resize, and visual viewport changes.
- ResizeObserver monitors only the active editor and a small number of nearby layout containers.
- Removed the whole-document MutationObserver to reduce background work.
- Endpoint, model, API key, prompt size, and provider response validation.
- Restricted outbound request permissions to known provider hosts.

### Preserved
- Existing toolbar and settings appearance.
- OpenAI-compatible provider configuration, including OpenRouter.
- Original text remains untouched when a rewrite fails or the user edits the field while a request is in flight.
