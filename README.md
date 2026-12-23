# Browser scripts

Independent browser userscripts, each with its own installation guide, source, tests and performance notes.

| Script | Site | Purpose | Links |
|---|---|---|---|
| Leon Cinema | YouTube | Focus lighting, player framing, playback controls and named profiles | [Guide](scripts/leon-cinema/) · [Install](https://raw.githubusercontent.com/Leonai-do/browser-scripts/main/scripts/leon-cinema/leon-cinema.user.js) · [Benchmarks](scripts/leon-cinema/results/) |

## Repository organization

Each tool lives in its own directory under `scripts/<name>/`. Keep the installable `.user.js` file, usage guidance and script-specific test assets together. Add a row above when introducing another script. Benchmarks belong to the script they measure. Exclude private browser profiles, credentials, browsing history and downloaded media.

Review a userscript's source and host permissions before installation. Changes are reviewed through pull requests.
