# AI Handoff

A Figma plugin that turns any frame or whole file into a single markdown spec an AI coding agent can consume directly. Built with [Create Figma Plugin](https://yuanqing.github.io/create-figma-plugin/).

Free to use. Licensed under [GNU GPLv3](LICENSE).

## What it does

Two outputs, one button:

- **Selection scope** writes a `SCREEN.md` for what you have selected. Self-contained: only the tokens used on this screen, the node hierarchy, and an optional reference image.
- **Document scope** walks every page in the file and writes a `DESIGN.md`. Full token catalog and components.

Both export **spec-aligned YAML** (`handoff_schema: design-md/0.2`, top-level `colors` / `typography` / `spacing` / `rounded` / `components`) inspired by the [DESIGN.md format](https://design-md.dev), plus tables and checklists in the markdown body. Visual pack setup lives in the ZIP `README.md`.

## Pre-requisites

- [Node.js](https://nodejs.org) v20
- [Figma desktop app](https://figma.com/downloads/)

## Build

```bash
npm install
npm run build
```

Generates `manifest.json` and the `build/` bundle (gitignored; build before import or release). For live rebuilds:

```bash
npm run watch
```

## Install (development)

1. Open a Figma document.
2. Run `Import plugin from manifest…` via Quick Actions.
3. Pick `manifest.json` from this repo (after `npm run build`).

When published on Figma Community, install from the listing instead.

## Use

1. Open the plugin from the Figma menu.
2. Pick **Selection** or **Document** scope.
3. Click **Generate**. Copy the markdown.

In Dev Mode, the **AI Handoff (SCREEN.md)** codegen tab returns the same SCREEN.md without opening the panel.

## Limits

- Screen walk: up to ~1,200 nodes; document mode up to ~8,000 nodes across pages.
- Section previews: up to 12 blocks; visual pack budget ~3.5 MB.
- Very large exports may omit images in the panel (markdown still copies); reduce snapshots or frame size for a full ZIP.
- Generation timeouts: ~30s (screen), ~180s (document).

## Privacy

All processing runs locally in the plugin. No network access. Nothing is uploaded to the developer’s servers.

Privacy policy: [https://www.miroslav.me/privacy/ai-handoff](https://www.miroslav.me/privacy/ai-handoff)

Support: miroslav.gruevski@gmail.com

## License

Copyright (C) 2026 Miroslav Gruevski

This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.

See [LICENSE](LICENSE) for the full text.

**Source code:** This repository is the corresponding source for the plugin. If you received only the built `build/main.js` and `build/ui.js`, obtain the full source from the same place you got the plugin (for example the public Git repository).

## Contributing

Issues and pull requests are welcome. By contributing, you agree to license your contributions under GPLv3.

## Smoke check

```bash
npm run smoke
```

Runs the build, vitest suite, and `scripts/smoke.mjs`.

## Manual test matrix

Before a release, verify in Figma Desktop (light + dark UI):

| Case | Steps | Expected |
|------|--------|----------|
| Screen small | Select a frame → Generate → Copy | SCREEN.md copies; export step shows Copy |
| Screen large | Tall/wide frame with many children | Completes or warns; no plugin hang |
| Multi-select | 2+ valid nodes | Spec from primary root |
| Cancel | Generate → Cancel mid-run | Idle state; no stale result |
| Visual pack | Sections on → Download | ZIP with README, SCREEN.md, handoff.json, assets |
| Document | Document scope → Generate | DESIGN.md, no download pack |
| Dev Mode codegen | Frame selected → codegen tab | PLAINTEXT markdown or clear error |
| Error | Empty selection + Generate | Error message; Try again works |
| Relaunch | After generate → relaunch on node | Plugin opens |

## Debugging

Search for `Show/Hide Console` in Quick Actions to open the plugin developer console.

## See also

- [Create Figma Plugin docs](https://yuanqing.github.io/create-figma-plugin/)
- [Figma Plugin API](https://figma.com/plugin-docs/)
- [Publish plugins to Community](https://help.figma.com/hc/en-us/articles/360042293394)
