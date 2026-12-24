> **Independent Nimi adaptation** of [mapeditor/tiled](https://github.com/mapeditor/tiled)
>
> Nimi maintains this unofficial fork. No upstream endorsement is implied. [Report issues with this version to Nimi](https://github.com/nimiplatform/nimi/issues).
>
> Upstream maintainers are welcome to take over the integration. We honor requests to remove it even when the license allows continued use. [Adaptation policy](https://github.com/nimiplatform/nimi/blob/main/OPEN_SOURCE_ADAPTATIONS.md) · [ecosystem@nimi.ai](mailto:ecosystem@nimi.ai)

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
