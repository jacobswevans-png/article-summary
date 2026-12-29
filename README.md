# Article Summary

A shared article summarisation service with a web app, embeddable widget, Chrome extension, Safari Web Extension source, WordPress plugin and ChatGPT Actions OpenAPI spec.

## Deploy the API
1. Deploy this repository to a Node.js host (Vercel is supported).
2. Set `OPENAI_API_KEY` to your own API key in the host's environment settings.
3. Optionally set `OPENAI_BASE_URL` and `SUMMARY_MODEL` (defaults to `gpt-4.1-mini`).
4. Deploy. The API endpoint is `POST /api/summarize`.

The API extracts readable article text using Mozilla Readability and asks the configured OpenAI-compatible model to summarise it. Do not expose the API key in browser code.

## Website
Open `/` after deployment. Embed with `<div id="article-summary-widget"></div>` and `<script src="https://YOUR-DOMAIN/widget.js" defer></script>`.

## Chrome
Load `extensions/chrome` using `chrome://extensions` → Developer mode → Load unpacked. Set the deployed API URL in `popup.js`.

## Safari
`extensions/safari` contains source for conversion using Apple's Safari Web Extension Converter / Xcode. Safari distribution requires macOS/Xcode and Apple signing; iOS Safari requires an app wrapper and distribution.

## WordPress
Upload `wordpress/article-summary` as a plugin and set the API URL in Settings → Article Summary.

## ChatGPT
`chatgpt/openapi.yaml` is an Actions schema. Replace the server URL after hosting the API, then import it into a custom GPT Action.

## Important
A valid model-provider API key is required and may incur usage charges. No key is included. Browser store publication, Safari signing, and ChatGPT GPT publication require separate account-side steps.
