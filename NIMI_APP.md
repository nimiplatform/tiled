# Tiled

Design multi-layer 2D RPG levels, paint crisp pixel-art terrain, place entity spawn markers, and export standard Tiled `.tmj` JSON and `.tmx` XML maps—local-first and ready immediately with no account required.

## What you can do today

- **Edit playable 2D tilemaps immediately**: Open one of three handcrafted starter maps (*Emerald Village Outskirts*, *Sunken Crypt Floor 1*, and *Harbor Watchtower*) or create a custom-sized map right in the workspace.
- **Paint with built-in pixel-art tilesets**: Switch between **Overworld RPG Terrain** (grass, dirt path, water, wooden bridge, stone wall, tree, house roof, door, treasure chest, lit torch, wildflowers, rocky cliff) and **Dungeon Cavern** (slate floor, brick wall, spikes, molten lava, iron gate, golden key, arcane altar, stone pillars, wall torch, chest, causeway, stairs) on an interactive HTML5 canvas with zoom, optional grid lines, and live `(x, y)` tile coordinate readouts.
- **Use full level-editor tools and 30-step Undo/Redo**: Paint with **Tile Stamp** (`B`), fill zones with **Rectangle Fill** (`R`) and **Flood Fill Bucket** (`G`), clear tiles with **Eraser** (`E`), sample tiles with **Eyedropper** (`I`), and place or edit RPG **Object Spawn Markers** (`O`) with custom properties.
- **Organize independent map layers**: Manage `Ground`, `Props & Decor`, `Collision`, and `Objects/Entities` layers—plus add, delete, reorder, lock, toggle visibility, and adjust per-layer opacity.
- **Export and import standard game-engine formats**: Save maps as authentic Tiled **`.tmj` (Tiled JSON 1.10)** or **`.tmx` (Tiled XML 1.10)** files compatible with Godot, Phaser, Unity, and desktop Tiled, re-import `.tmj` / `.tmx` files back into the editor, and download crisp **PNG minimap snapshots**.
- **Design levels on demand with AI (`level_architect`)**: Open the **AI Level Architect** drawer from the toolbar to turn a level design brief into a compiled multi-layer RPG map with terrain, bridges, structures, collision masks, and NPC/spawn objects, then load it directly onto the canvas in one click.
- **Share maps with authorized local Nimi apps (`io.github.nimiplatform.tiled.maps.v1`)**: When granted in Nimi Home Integrations, connected local Nimi apps can list your local maps (`maps.list`) and export authentic `.tmj` JSON (`maps.export_tmj`).

## Setup and sign-in

- No sign-in or Nimi PC connection is required to paint tiles, edit layers and objects, undo/redo, switch tilesets, or export and import `.tmj`, `.tmx`, and PNG minimap files.
- Connecting to Nimi PC is requested only on demand when you invoke the **AI Level & Map Architect** (`level_architect` text slot). Model selection is managed inside Nimi Center, and cross-app integration permissions are managed under Nimi Home Integrations.

## Data and storage

- All tilemaps, layers, collision masks, entity objects, and active workspace settings are stored locally in your browser's `localStorage` and remain private on your device.
- This app sends no telemetry, usage analytics, or map files to external publisher servers.
- When you ask the **AI Level & Map Architect** to design a level, only your entered design brief and minimal workspace context (active tileset and map names) are sent to your configured Nimi Runtime model.

## Limits and help

- This local-first web adaptation focuses on orthogonal tilemaps (`16×16` built-in procedural tilesets) with standard `.tmj` JSON and `.tmx` XML import/export. Desktop-only Tiled C++/Qt features such as hexagonal/isometric projections, external `.tsx` sprite sheet files, Automapping rules, and terrain Wang sets are not bundled in the web carrier.
- AI-generated level layouts are drafted by your selected Nimi model and compiled onto tile layers—review pathing, collision tiles, and object placements before shipping in your game engine.
- Adapted under the GNU General Public License v2.0 (GPL-2.0) from [Tiled](https://github.com/mapeditor/tiled) by Thorbjørn Lindeijer and the Tiled contributors. Report Nimi adaptation issues on the [Nimi issue tracker](https://github.com/nimiplatform/nimi/issues).
