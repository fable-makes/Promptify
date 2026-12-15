# Changelog

## 0.4.7 — 2026-12-16

### Improved
- Added a continuous, low-opacity periwinkle shimmer over the prompt composer while a rewrite request is processing.
- Reuses the in-progress shimmer and transitions it into the completion sweep when the replacement is inserted, avoiding a visual gap.
- Increased the completion pulse to 950ms with a brighter but restrained periwinkle highlight; extended the composer ring to 950ms and the sweep to 820ms.
- Keeps processing and completion overlays pointer-events-none, tracks the composer during scrolling, and removes them after completion or on request failure.

## 0.4.6 — 2026-12-16

### Improved
- Reworked the rewrite system prompt to optimize for AI execution rather than human-facing presentation.
- Made concise, direct plain language the default; headings, Markdown, bullets, labels, and multi-section formatting are used only when they materially help an AI follow a genuinely complex request or were explicitly requested.
- Added stronger proportionality and anti-invention rules to prevent simple prompts becoming lengthy specifications or gaining unrequested features, assumptions, roles, or generic requirements.
- Refined all six rewrite styles around the same AI-first output principles.
- Lowered rewrite temperature from 0.45 to 0.25 for more consistent prompt edits.

## 0.4.5 — 2026-12-15

### Fixed and polished
- Moved status toasts above the toolbar (or below the outer composer when there is insufficient room), preventing the “Prompt improved” message from covering the prompt text.
- Reworked completion feedback to use direct Web Animations API effects for a more reliable 650ms toolbar pulse and 550ms composer sweep.
- Added a still periwinkle completion cue when reduced-motion is enabled, rather than suppressing all visual confirmation.
- Kept temporary overlay cleanup and the 220ms replacement text entrance.

## 0.4.4 — 2026-12-15

### Polished
- Anchored the toolbar flush-left to the nearest rounded composer container with an 8px inset, reducing collision with centred ChatGPT disclaimer text while preserving the existing vertical clearance.
- Added a 650ms periwinkle toolbar pulse and a temporary left-to-right sheen with a fading inset ring over the rounded prompt container after rewrites, Undo, and Redo.
- Added a 220ms text opacity entrance on replacement; it uses the Web Animations API and leaves no inline style behind.
- Respects reduced-motion preferences and removes the temporary overlay after the animation.

## 0.4.3 — 2026-12-15

### Polished
- Increased toolbar clearance by 12px (20px from the detected editable element) to account for host composer chrome and prevent overlap with the outer input border.
- Added balanced 5px inner padding and 6px row/column gutters to the six-style segmented selector.
- Sharpened the 14px refining spinner with a 2px white-tinted ring and a pure-white leading arc.

## 0.4.2 — 2026-12-15

### Refined
- Removed all Promptify styling from host editors; the floating toolbar now provides active-field context without an outline clash.
- Rebuilt the toolbar with a pill-shaped surface, pill primary action, and circular 28px icon controls.
- Replaced the generic arrow with a tuning/sliders icon and added a fixed-width **Refining…** state with a 14px CSS spinner.
- Moved status messages into a separate toast so toolbar dimensions remain stable.
- Replaced the rewrite-style dropdown with a keyboard-accessible six-style segmented selector.
- Added a subtle separator above the settings footer.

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
