# Promptify — design direction

This document captures the intended visual direction for the interface phase. The current userscript UI is intentionally functional and temporary; do not spend time polishing it before the core behaviour is proven.

## Reference

Aim for the clean, modern, utility-first creative-software feel described in the Polydex reference:

- Professional and technical, but not sterile or overly corporate.
- Designed for people who work with creative and technical tools.
- Dense enough to be useful, with clear hierarchy and plenty of breathing room.
- Subtle, deliberate use of colour rather than decorative effects.

## Palette

- Main background: `#121212` to `#18181A`.
- Raised surfaces: around `#1E1E22`.
- Primary text: crisp near-white.
- Secondary text: cool muted gray.
- Accent: periwinkle / indigo-blue around `#5C6BC0` or `#6675E0`.
- Reserve the accent for active focus, primary actions, and meaningful selection states.

## Typography

Use a clean geometric sans-serif, with Inter or Plus Jakarta Sans as initial candidates. Use tight, confident headings and quieter supporting copy. Technical metadata may use small uppercase labels with restrained tracking, but avoid turning the whole interface into a dashboard.

## Composition and motion

Prefer crisp alignment, simple geometry, compact controls, and considered spacing. Use dark surfaces with subtle separation rather than heavy outlines or excessive glass effects. Any motion should clarify state changes and feel quick and purposeful.

The main product interaction should remain obvious: identify the current prompt field, improve the prompt, review the result, and apply it.

## Avoid

- Sci-fi HUD styling, neon, glowing outlines, scanlines, or circuit motifs.
- Purple-blue gradients, sparkles, or generic "AI magic" decoration.
- Excessively rounded cards and oversized dashboard elements.
- Decorative grids or background elements that do not help users work.

## Design principle

**Function first; visual polish second.** Keep the current interface serviceable and unobtrusive while editor compatibility and rewrite quality are being tested. Revisit this document when the core workflow is dependable.
