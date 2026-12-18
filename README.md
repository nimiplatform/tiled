# Tiled (Nimi Adaptation)

Local-first 2D tilemap and RPG level editor adapted from upstream [Tiled](https://github.com/mapeditor/tiled) for the Nimi v2 app platform (`managed-web` + `web`).

- **Upstream source**: `https://github.com/mapeditor/tiled`
- **Upstream baseline commit**: `e165dd4`
- **License**: GPL-2.0 (see `COPYING` and `LICENSE.GPL`; preserved upstream notices in `AUTHORS`, `LICENSE.BSD`, `LICENSE.APACHE`)
- **Nimi App ID**: `io.github.nimiplatform.tiled`
- **Dev server**: `http://127.0.0.1:4512`
- **AI Slot**: `level_architect` (`text.generate`, on-demand AI Level & Map Architect)
- **Cross-App Integration**: `io.github.nimiplatform.tiled.maps.v1` (`maps.list`, `maps.export_tmj`)

## Developer commands

```bash
pnpm install
pnpm exec nimi-app sync
pnpm exec tsc --noEmit
pnpm test
pnpm run build
pnpm run build:web
pnpm exec nimi-app check --json
pnpm exec nimi-app pack --target desktop-universal --json
```
