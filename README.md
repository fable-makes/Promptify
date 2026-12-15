# Promptify

**A tool to supercharge your prompts.**

Promptify is a lightweight Tampermonkey userscript that works alongside AI chat websites. It detects the prompt field you're using, gives it a restrained active outline, and adds a **Supercharge prompt** action to improve the text in place.

The current milestone prioritises reliable editor behaviour and prompt rewriting. The interface is deliberately minimal until the functional foundation is well tested.

## Current features

- Detects common prompt fields: textareas, text inputs, contenteditable editors, and ARIA textboxes.
- Highlights the active field and keeps the contextual toolbar anchored as the editor moves or resizes.
- Positions the toolbar against the editor's **visible clipped area**, rather than an oversized off-screen portion.
- Adds a contextual **Supercharge prompt** action.
- Rewrites the current prompt using six styles: Balanced, Detailed, Concise, Professional, Technical, and Creative.
- Supports configurable OpenAI-compatible chat-completions APIs, including OpenRouter.
- Stores provider settings in Tampermonkey script storage.
- Avoids overwriting the prompt if its text changes while the rewrite request is running.
- Supports multiple levels of undo for Promptify changes with **Ctrl+Z** (Windows/Linux) or **Cmd+Z** (macOS). The website's normal undo remains untouched unless the active text exactly matches the latest Promptify result.

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net/) in your browser.
2. Open the [Promptify userscript](https://raw.githubusercontent.com/fable-makes/Promptify/main/promptify.user.js).
3. Tampermonkey should offer to install it. Review the script and select **Install**.
4. Open an AI chat website and focus its prompt field. The outline and Promptify toolbar should appear.

To update an existing installation, open the Tampermonkey dashboard and use **Check for userscript updates**, or open the raw userscript URL and choose the update option when prompted.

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
| `Ctrl + Z` / `Cmd + Z` | Undo the most recent Promptify rewrite. Repeat for earlier Promptify rewrites. |
| `Alt/Ctrl/Cmd + Shift + P` | Open Promptify settings while an editor is active. |
| `Escape` | Close the settings panel. |

Promptify only intercepts undo when the active field still exactly matches the last text Promptify inserted. If the user has typed since then, the website's native editor undo is allowed to run normally.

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
- `DESIGN_DIRECTION.md` — visual direction for the later interface phase.
- `TEST_PLAN.md` — manual smoke-test checklist for editor, undo, positioning, and provider compatibility.
- `CHANGELOG.md` — notable version changes.

## Roadmap

1. Validate editor detection, visible-area positioning, and safe replacement across common AI chat editors.
2. Add provider-specific adapters only where real-world testing demonstrates a need.
3. Refine prompt-improvement behaviour and introduce optional rewrite controls.
4. Design the interface in the Polydex-inspired direction captured in `DESIGN_DIRECTION.md`.

## License

No license has been added yet. All rights reserved by default until a license is selected.
