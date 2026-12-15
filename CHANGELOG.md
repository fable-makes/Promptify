# Changelog

## 0.4.1 — 2026-12-15

### Refined
- Simplified toolbar grouping with hairline separators and no nested history container.
- Improved disabled history icon contrast.
- Softened the active editor treatment to a single 1px outline.
- Increased toolbar/panel surface separation with a translucent border, top-edge highlight, and deeper shadow.
- Added settings header separation, micro-label typography, recessed form controls, and a custom select chevron.
- Added an API-key show/hide control.
- Added a subtle processing-state accent pulse and refined footer buttons.


## 0.4.0 — 2026-12-15

### Added
- Dedicated Undo and Redo toolbar buttons with accessible labels and disabled states.
- A two-stack history model supporting multiple undo and redo steps per editor.
- Optional redo shortcuts alongside the visible history controls.

### Improved
- Redesigned the toolbar and settings panel with a restrained Polydex-inspired charcoal/periwinkle visual language.
- Added short entrance, hover, and press transitions with reduced-motion support.
- Refined typography, spacing, surface separation, and local accent feedback.

### Preserved
- Existing provider configuration and OpenRouter support.
- Active editor detection, visible-area positioning, and prompt rewriting.
- History safeguards that avoid overwriting user edits or jumping across manual changes.
- No new runtime dependencies.
