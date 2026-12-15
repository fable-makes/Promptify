# Changelog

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
