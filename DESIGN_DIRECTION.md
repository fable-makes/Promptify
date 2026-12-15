# Promptify — interface design direction

The current interface is a first visual implementation of the Polydex-inspired direction. Keep future refinements consistent with these principles.

## Overall feel

Modern, clean, utility-first creative software. The interface should feel like a considered desktop tool: precise, tactile, dependable, and human rather than futuristic or overly corporate.

## Palette

- Main surface: deep matte charcoal around `#17181C`.
- Raised surfaces: slightly lighter charcoal around `#202127`.
- Borders: quiet neutral gray around `#363943`.
- Primary text: near-white `#F2F3F6`.
- Secondary text: cool muted gray around `#A0A5B0`.
- Accent: periwinkle / indigo-blue around `#697BD0` to `#7889DC`.

Use the accent sparingly for the primary action, active focus, and meaningful interaction states. Avoid broad blue fills, large glowing areas, or gradient backgrounds.

## Typography

Use Inter or the system sans-serif stack as the dependable baseline. Keep headings confident and compact, supporting copy quiet, and controls readable at small sizes. Use weight and spacing—not all-caps labels everywhere—to create hierarchy.

## Surfaces and depth

Prefer matte charcoal surfaces with fine borders and restrained translucency. A small amount of backdrop blur can separate the floating toolbar from the page without turning it into a glass panel. Shadows should be soft and local. The subtle periwinkle glow belongs on the primary action's hover/focus state, not as a constant ambient effect.

## Shape and spacing

Use crisp alignment, compact controls, and moderate corner radii. The toolbar should feel like a single coherent utility surface. Group related history controls together and separate them gently from the primary action. Avoid oversized dashboard elements.

## Motion and feedback

- Toolbar and settings panel enter with a short, slight vertical movement and fade.
- Hover feedback should brighten the control and add a small, local lift.
- Press feedback should settle the control back into the surface.
- Disabled Undo/Redo controls should remain visible but clearly unavailable.
- Respect `prefers-reduced-motion` and remove non-essential animation for users who request it.

Motion should communicate state, never distract from writing.

## Avoid

- Sci-fi HUD styling, neon, scanlines, circuit motifs, and animated grids.
- Purple-blue gradients, sparkles, or generic "AI magic" decoration.
- Large bloom/glow effects, excessive rounded cards, and oversized panels.
- Visual treatments that compete with the prompt editor itself.

## Design principle

**Precise utility, with a human touch.** Promptify should feel like a helpful tool sitting beside the user's workflow—not a second application demanding attention.
