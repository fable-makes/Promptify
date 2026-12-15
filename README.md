# Promptify

**A tool to supercharge your prompts.**

Promptify is a lightweight Tampermonkey userscript that works alongside AI chat websites. It detects the prompt field you're using and adds a contextual **Supercharge prompt** toolbar without altering the host website's editor styling.

## Current features

- Detects common prompt fields: textareas, text inputs, contenteditable editors, and ARIA textboxes.
- Keeps its toolbar anchored to the visible portion of the active editor as it moves, resizes, or scrolls, without adding styles or outlines to the host page.
- Improves the current prompt using six styles: Balanced, Detailed, Concise, Professional, Technical, and Creative.
- Supports configurable OpenAI-compatible chat-completions APIs, including OpenRouter.
- Provides dedicated **Undo** and **Redo** buttons with up to 25 Promptify history steps per editor.
- Uses a pill-shaped floating toolbar, circular icon controls, a fixed-width refining action, and a separate status toast.
- Adds a restrained periwinkle completion sweep and text entrance after rewrites, Undo, and Redo.
- Places success/error status messages above the toolbar so they do not cover the prompt field.
- Offers six rewrite styles in a keyboard-accessible segmented selector.
- Keeps keyboard shortcuts as optional conveniences; the visible history buttons work independently.
- Stores provider settings in Tampermonkey script storage.

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net/) in your browser.
2. Open the [Promptify userscript](https://raw.githubusercontent.com/fable-makes/Promptify/main/promptify.user.js).
3. Tampermonkey should offer to install it. Review the script and select **Install**.
4. Open an AI chat website and focus its prompt field. The Promptify toolbar should appear.

To update an existing installation, open the Tampermonkey dashboard and use **Check for userscript updates**, or open the raw userscript URL and choose the update option when prompted.

## Using the toolbar

- **Supercharge prompt** sends the active prompt to your configured provider and replaces it with the improved version.
- **Undo** restores the previous Promptify-managed version of the prompt.
- **Redo** reapplies the last Promptify change you undid.
- **Settings** opens the provider configuration.

Undo and redo are explicit toolbar actions. They do not depend on keyboard shortcuts. Promptify also supports Ctrl+Z / Cmd+Z for undo and Ctrl+Shift+Z / Cmd+Shift+Z (or Ctrl+Y on Windows/Linux) for redo when the editor still exactly matches the corresponding Promptify-managed history state.

Promptify does not hijack normal editor undo/redo when the current text has diverged from its last recorded change. A new Promptify rewrite also clears the redo branch, as expected in an editing history.

## Configure a rewrite provider

Promptify needs an API key to improve prompts. It does **not** use your existing ChatGPT, Claude, or Gemini website login or subscription.

1. Focus a prompt field and select the settings icon beside **Supercharge prompt**. You can also use `Alt/Ctrl/Cmd + Shift + P`.
2. Enter an API endpoint, model name, and API key from an OpenAI-compatible chat-completions provider.
3. Choose a rewrite style and save.
4. Select **Supercharge prompt** whenever you want to improve the text in the active field.

For OpenRouter, use:

- Endpoint: `https://openrouter.ai/api/v1/chat/completions`
- Model: `openrouter/free` or another model ID available to your account.
- API key: your OpenRouter key.

The default endpoint remains OpenAI's chat-completions endpoint and the default model is `gpt-4o-mini`. The first version expects a bearer token in the `Authorization` header and the standard chat-completions request shape.

### Rewrite styles

| Style | Intended result |
| --- | --- |
| Balanced | Clear, structured, specific, and appropriately concise. |
| Detailed | Adds useful structure and clarifies expected depth and deliverables. |
| Concise | Removes unnecessary wording while preserving meaning and constraints. |
| Professional | Polishes tone without changing the user's intent. |
| Technical | Clarifies technical inputs, outputs, assumptions, and acceptance criteria. |
| Creative | Strengthens creative direction and descriptive detail without becoming generic. |

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl + Z` / `Cmd + Z` | Undo a Promptify change when the editor still matches that history state. |
| `Ctrl + Shift + Z` / `Cmd + Shift + Z` | Redo a Promptify change when available. |
| `Ctrl + Y` | Redo on Windows/Linux. |
| `Alt/Ctrl/Cmd + Shift + P` | Open Promptify settings while an editor is active. |
| `Escape` | Close the settings panel. |

The Undo and Redo toolbar buttons are the primary controls and work without shortcuts.

## Interface direction

The interface uses a restrained Polydex-inspired direction: matte charcoal surfaces, translucent hairline borders, crisp geometric typography, and a periwinkle accent reserved for the primary action. The floating toolbar uses pill geometry, circular history/settings controls, a tuning-sliders icon, and a fixed-width **Refining…** state with a compact CSS spinner. Status messages appear in a separate toast above the toolbar (or below the composer when space is limited) and never change the toolbar's width. The settings panel has a separated title bar, compact technical labels, recessed inputs, a segmented six-style selector, and an API-key reveal control. Motion is short and purposeful, with subtle surface highlights and responsive hover/press feedback. Reduced-motion preferences are respected.

The toolbar, status toast, settings panel, and temporary completion sheen live inside a Shadow DOM to isolate their styles from host websites. Promptify does not add outlines, classes, or persistent styling to the host editor. The short text entrance uses the Web Animations API and leaves no inline style behind.

## Privacy and permissions

- Prompt text is sent to the configured provider only after you click **Supercharge prompt**.
- Promptify does not read conversation history or submit prompts on your behalf.
- The API key is stored in Tampermonkey's local script storage. It is not encrypted by Promptify; protect your browser profile and only use keys you trust.
- The userscript currently matches all HTTP and HTTPS pages to preserve the ability to work with different AI tools and generic prompt fields. It only reads the active supported editor after focus/interaction; it does not scrape page text in the background.
- Outbound API permissions are restricted to a set of known provider hosts rather than using a wildcard. Supported hosts are listed in `ALLOWED_API_HOSTS` and the userscript metadata.
- Your provider may process or retain prompts according to its own privacy policy.

### Adding another API provider

The built-in outbound allowlist includes OpenRouter, OpenAI, Gemini API, Groq, DeepSeek, Together, Mistral, Fireworks, Anthropic, Cerebras, and local development endpoints.

For a different provider, add its API hostname as an `@connect` entry in the userscript metadata **and** add the exact hostname to `ALLOWED_API_HOSTS`. Use HTTPS for remote providers. Do not restore a wildcard `@connect *` permission unless you have a specific reason and understand the broader access it grants.

## Current limitations

- This is an early functional foundation, not a fully compatibility-tested release.
- The rewrite endpoint must be OpenAI-compatible and accept bearer-token authentication.
- Some custom editors may need a dedicated adapter. Cross-origin iframe editors are not detected from the parent page.
- The toolbar follows the visible intersection of the editor and its clipping ancestors. Unusual CSS clipping (for example, complex clip paths) may need a site-specific adjustment.

## Development

The project has no build step or third-party runtime dependencies.

- `promptify.user.js` — installable, self-contained userscript.
- `DESIGN_DIRECTION.md` — visual design principles.
- `TEST_PLAN.md` — manual smoke-test checklist for editor, positioning, history, and provider compatibility.
- `CHANGELOG.md` — notable version changes.

## Roadmap

1. Validate editor detection, visible-area positioning, history controls, and safe replacement across common AI chat editors.
2. Add provider-specific adapters only where real-world testing demonstrates a need.
3. Refine prompt-improvement behaviour and introduce optional rewrite controls.

## License

No license has been added yet. All rights reserved by default until a license is selected.
