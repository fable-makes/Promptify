# Promptify

**A tool to supercharge your prompts.**

Promptify is a lightweight Tampermonkey userscript that works alongside AI chat websites. It detects the prompt field you're using, gives it a restrained active outline, and adds a **Supercharge prompt** action to improve the text in place.

The first milestone is deliberately focused on functionality. The interface is a small utility layer for now; its visual design will be refined after editor detection and rewriting are reliable.

## Current features

- Detects common prompt fields: textareas, text inputs, contenteditable editors, and ARIA textboxes.
- Highlights the active field so it is clear where Promptify is working.
- Adds a contextual **Supercharge prompt** action.
- Rewrites the current prompt using six styles: Balanced, Detailed, Concise, Professional, Technical, and Creative.
- Uses a configurable OpenAI-compatible chat-completions endpoint and model.
- Stores provider settings in Tampermonkey's script storage.
- Avoids overwriting the prompt if its text changes while the rewrite request is running.

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net/) in your browser.
2. Open the [Promptify userscript](https://raw.githubusercontent.com/fable-makes/Promptify/main/promptify.user.js).
3. Tampermonkey should offer to install it. Review the script and select **Install**.
4. Open an AI chat website and focus its prompt field. The blue outline and Promptify toolbar should appear.

You can also create a new Tampermonkey script manually and paste in the contents of `promptify.user.js`.

## Configure a rewrite provider

Promptify needs an API key to improve prompts. It does **not** use your existing ChatGPT, Claude, or Gemini website login or subscription.

1. Focus a prompt field and select the settings icon beside **Supercharge prompt**. You can also use `Alt + Shift + P` or `Ctrl + Shift + P`.
2. Enter an API endpoint, model name, and API key from an OpenAI-compatible chat-completions provider.
3. Choose a rewrite style and save.
4. Select **Supercharge prompt** whenever you want to improve the text in the active field.

The default endpoint is OpenAI's chat-completions endpoint and the default model is `gpt-4o-mini`. Both can be changed in settings. The first version expects the provider to accept a bearer token in the `Authorization` header and the standard `/chat/completions` request shape.

### Rewrite styles

| Style | Intended result |
| --- | --- |
| Balanced | Clear, structured, specific, and appropriately concise. |
| Detailed | Adds useful structure and clarifies expected depth and deliverables. |
| Concise | Removes unnecessary wording while preserving meaning and constraints. |
| Professional | Polishes tone without changing the user's intent. |
| Technical | Clarifies technical inputs, outputs, assumptions, and acceptance criteria. |
| Creative | Strengthens creative direction and descriptive detail without becoming generic. |

## Privacy and permissions

- Prompt text is sent to the configured provider only after you click **Supercharge prompt**.
- Promptify does not read conversation history or submit prompts on your behalf.
- The API key is stored in Tampermonkey's local script storage. It is not written into the page or logged by Promptify.
- The userscript requests access to all HTTP and HTTPS pages so it can work on different AI services. The API request permission is also broad because the endpoint is configurable. Review the code and use only a provider you trust.
- Your provider may process or retain prompts according to its own privacy policy.

## Current limitations

- This is an early functional foundation, not a fully compatibility-tested release.
- The rewrite endpoint must be OpenAI-compatible and accept bearer-token authentication. A normal ChatGPT, Claude, or Gemini website URL is not an API endpoint.
- Some custom editors may need a dedicated adapter. Cross-origin iframe editors are not detected from the parent page.
- The active-field outline and toolbar are intentionally minimal until the core behaviour is stable.

## Development

The project currently has no build step or third-party runtime dependencies.

- `promptify.user.js` — installable, self-contained userscript.
- `DESIGN_DIRECTION.md` — visual direction to use when the interface work begins.
- `TEST_PLAN.md` — manual smoke-test checklist for editor and provider compatibility.

## Roadmap

1. Validate editor detection and safe replacement across common AI chat editors.
2. Add provider adapters and improve error handling based on real-world testing.
3. Refine prompt-improvement behaviour and introduce optional rewrite controls.
4. Design the interface in the Polydex-inspired direction captured in `DESIGN_DIRECTION.md`.

## License

No license has been added yet. All rights reserved by default until a license is selected.
