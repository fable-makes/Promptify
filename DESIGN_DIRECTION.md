# Promptify — interface design direction

Promptify's interface takes a restrained, Polydex-inspired approach: a compact creative utility with precise surfaces, quiet hierarchy, and tactile interaction.

## Overall feel

Modern, clean, utility-first creative software. The interface should feel like a considered desktop tool: precise, dependable, and human rather than futuristic or overly corporate.

## Palette

- Toolbar and settings surfaces: charcoal around `#18181B`.
- Recessed form controls: darker near-black around `#121214`.
- Subtle raised surfaces: around `#202024`.
- Hairline borders: translucent white around 8–10% opacity.
- Primary text: near-white `#F4F4F5`.
- Secondary text: cool muted gray around `#A1A1AA` to `#71717A`.
- Accent: periwinkle / indigo-blue around `#6675DC` to `#7482E2`.

Use the accent sparingly for the primary action and meaningful interaction states. Avoid large glowing areas or gradient backgrounds.

## Toolbar composition

- Keep the primary **Supercharge prompt** action visually dominant.
- Group Undo and Redo as simple icon buttons, without a nested bordered container.
- Separate the primary action, history controls, and settings with fine vertical hairlines.
- Use a pill-shaped outer surface with 4px padding; keep the primary action pill-shaped and the history/settings controls circular at 28px.
- Enabled history icons should remain clear; disabled icons should be muted but still legible.
- Use SVG icons with a consistent stroke weight, optical alignment, and accessible labels/tooltips. The primary action uses a tuning/sliders motif rather than a generic directional arrow.
- Lock the primary action to a fixed width; during a rewrite, show a 14px CSS spinner and the concise label **Refining…**. Keep status feedback outside the toolbar's layout so its width never changes.
- Align the toolbar 8px inside the nearest rounded composer edge so it sits flush-left rather than centred over nearby disclaimer copy.
- Preserve the 20px vertical offset from the detected editable node to account for inset editor nodes; visually verify the outer composer clearance on each supported site.

## Active editor treatment

Do not apply an outline, class, shadow, or other visual treatment to the host editor. The host website's own focus styling should remain untouched. Promptify's external toolbar is the active-field indicator.

## Settings panel

- Use the same charcoal material, fine translucent border, soft deep shadow, and subtle top-edge highlight as the toolbar.
- Separate the title/version row from the form with a hairline divider and deliberate bottom padding.
- Keep field labels compact, uppercase, and tracked, around 10.5–11px.
- Keep a clear 6px label-to-control gap and 14–16px between field groups.
- Recess text inputs against the panel surface, with a very subtle inner shadow.
- Present all six rewrite styles in a compact, keyboard-accessible segmented selector on a near-black track, with 5px inner padding, 6px row/column gutters, and a clearly raised active pill.
- Separate the footer actions with a faint top border.
- Keep the API key masked by default, with an optional accessible reveal control.
- Keep Close and Save buttons the same height and proportion; Save shares the toolbar's periwinkle material and top-edge highlight.
- Maintain at least an 8px gap between the panel and toolbar.

## Typography

Use Inter, Plus Jakarta Sans, and system sans-serif fallbacks. Keep action text around 12.5–13px at medium or semibold weights. Use optical alignment and modest negative tracking rather than heavy bolding.

## Surfaces and depth

Prefer a matte background with a translucent 1px white border, a subtle inset top highlight, and a deep but local drop shadow. The primary button can have a slightly brighter top-edge highlight. Avoid chalky gray borders, nested card-on-card treatments, and heavy blur.

## Motion and feedback

- Toolbar and settings panel enter with a 150ms fade and 4px vertical settle.
- Hover feedback should brighten controls and add a small local surface lift.
- Press feedback should feel tactile but brief (a small scale or vertical settle).
- During prompt rewriting, keep the primary action width stable and use a crisp 14px spinner with a 2px ring and white leading arc beside **Refining…**; do not add a second loading message beside the settings control.
- Show success and error feedback in a separate toast so the toolbar never expands or shifts.
- While rewriting, show a soft, continuous periwinkle shimmer over the active composer without intercepting input. Reuse that overlay for a seamless transition into the replacement confirmation.
- After a rewrite, Undo, or Redo, use a 950ms periwinkle toolbar pulse and an 820ms left-to-right sheen over the rounded composer; remove the overlay when finished.
- Fade replacement text from 0.4 to 1 opacity over 220ms, without leaving inline styles on the host editor.
- Respect `prefers-reduced-motion` and remove non-essential animation for users who request it, including the replacement sweep and text entrance.

## Avoid

- Sci-fi HUD styling, neon, scanlines, circuit motifs, and animated grids.
- Purple-blue gradients, sparkles, or generic "AI magic" decoration.
- Large bloom/glow effects, excessive rounded cards, and oversized panels.
- Thick focus rectangles that compete with the AI site's own editor styling.

## Design principle

**Precise utility, with a human touch.** Promptify should feel like a helpful tool sitting beside the user's workflow—not a second application demanding attention.
