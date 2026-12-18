import {
  clampMapDimension,
  DEFAULT_TILE_SIZE,
  makeMapId,
  normalizeObjectKind,
  OBJECT_KIND_META,
  type MapLayer,
  type MapObject,
  type ObjectLayer,
  type TiledMap,
  type TileLayer,
  type TileLayerRole,
} from './tilemap';
import {
  drawCollisionCell,
  drawTileToContext,
  getTileset,
  isTilesetId,
  type TilesetId,
} from './tilesets';

export interface TmjProperty {
  readonly name: string;
  readonly type: 'string' | 'bool' | 'int' | 'float';
  readonly value: string | boolean | number;
}

export interface TmjTileLayer {
  readonly id: number;
  readonly name: string;
  readonly type: 'tilelayer';
  readonly width: number;
  readonly height: number;
  readonly x: 0;
  readonly y: 0;
  readonly visible: boolean;
  readonly locked: boolean;
  readonly opacity: number;
  readonly data: readonly number[];
  readonly properties?: readonly TmjProperty[];
}

export interface TmjObject {
  readonly id: number;
  readonly name: string;
  readonly type: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly rotation: 0;
  readonly visible: true;
  readonly properties?: readonly TmjProperty[];
}

export interface TmjObjectLayer {
  readonly id: number;
  readonly name: string;
  readonly type: 'objectgroup';
  readonly draworder: 'topdown';
  readonly x: 0;
  readonly y: 0;
  readonly visible: boolean;
  readonly locked: boolean;
  readonly opacity: number;
  readonly objects: readonly TmjObject[];
}

export interface TmjTileset {
  readonly firstgid: 1;
  readonly name: string;
  readonly tilewidth: number;
  readonly tileheight: number;
  readonly tilecount: number;
  readonly columns: number;
  readonly tiles: readonly {
    readonly id: number;
    readonly type: string;
    readonly properties: readonly TmjProperty[];
  }[];
}

export interface TiledTmjDocument {
  readonly compressionlevel: -1;
  readonly height: number;
  readonly width: number;
  readonly infinite: false;
  readonly orientation: 'orthogonal';
  readonly renderorder: 'right-down';
  readonly tiledversion: '1.11.0';
  readonly tileheight: number;
  readonly tilewidth: number;
  readonly type: 'map';
  readonly version: '1.10';
  readonly nextlayerid: number;
  readonly nextobjectid: number;
  readonly properties: readonly TmjProperty[];
  readonly tilesets: readonly TmjTileset[];
  readonly layers: readonly (TmjTileLayer | TmjObjectLayer)[];
}

function normalizeRole(value: unknown, layerName: string): TileLayerRole {
  if (value === 'ground' || value === 'props' || value === 'collision' || value === 'custom') {
    return value;
  }
  const low = layerName.toLowerCase();
  if (low.includes('collision') || low.includes('solid') || low.includes('block')) {
    return 'collision';
  }
  if (low.includes('prop') || low.includes('decor') || low.includes('detail')) {
    return 'props';
  }
  if (low.includes('ground') || low.includes('terrain') || low.includes('base')) {
    return 'ground';
  }
  return 'custom';
}

function inferTilesetId(rawId: unknown, rawName?: string): TilesetId {
  if (isTilesetId(rawId)) return rawId;
  const hay = `${String(rawId ?? '')} ${String(rawName ?? '')}`.toLowerCase();
  if (hay.includes('dungeon') || hay.includes('crypt') || hay.includes('cavern')) {
    return 'dungeon';
  }
  return 'overworld';
}

export function buildTmjObject(map: TiledMap): TiledTmjDocument {
  const tileset = getTileset(map.tilesetId);

  const layers: (TmjTileLayer | TmjObjectLayer)[] = map.layers.map((layer) => {
    if (layer.kind === 'tilelayer') {
      return {
        id: layer.id,
        name: layer.name,
        type: 'tilelayer',
        width: map.width,
        height: map.height,
        x: 0,
        y: 0,
        visible: layer.visible,
        locked: layer.locked,
        opacity: Number(layer.opacity.toFixed(3)),
        data: [...layer.data],
        properties: [{ name: 'role', type: 'string', value: layer.role }],
      };
    }

    return {
      id: layer.id,
      name: layer.name,
      type: 'objectgroup',
      draworder: 'topdown',
      x: 0,
      y: 0,
      visible: layer.visible,
      locked: layer.locked,
      opacity: Number(layer.opacity.toFixed(3)),
      objects: layer.objects.map((obj) => {
        const props: TmjProperty[] = Object.entries(obj.properties).map(([k, v]) => ({
          name: k,
          type: 'string',
          value: v,
        }));
        return {
          id: obj.id,
          name: obj.name,
          type: obj.type,
          x: obj.x * map.tileSize,
          y: obj.y * map.tileSize,
          width: map.tileSize,
          height: map.tileSize,
          rotation: 0,
          visible: true,
          ...(props.length > 0 ? { properties: props } : {}),
        };
      }),
    };
  });

  return {
    compressionlevel: -1,
    height: map.height,
    width: map.width,
    infinite: false,
    orientation: 'orthogonal',
    renderorder: 'right-down',
    tiledversion: '1.11.0',
    tileheight: map.tileSize,
    tilewidth: map.tileSize,
    type: 'map',
    version: '1.10',
    nextlayerid: map.nextLayerId,
    nextobjectid: map.nextObjectId,
    properties: [
      { name: 'mapName', type: 'string', value: map.name },
      { name: 'tilesetId', type: 'string', value: map.tilesetId },
      ...(map.description
        ? [{ name: 'description', type: 'string' as const, value: map.description }]
        : []),
    ],
    tilesets: [
      {
        firstgid: 1,
        name: tileset.name,
        tilewidth: tileset.tileSize,
        tileheight: tileset.tileSize,
        tilecount: tileset.tiles.length,
        columns: tileset.columns,
        tiles: tileset.tiles.map((t) => ({
          id: t.gid - 1,
          type: t.category,
          properties: [
            { name: 'key', type: 'string', value: t.key },
            { name: 'label', type: 'string', value: t.name },
            { name: 'solid', type: 'bool', value: t.solid },
          ],
        })),
      },
    ],
    layers,
  };
}

export function exportMapToTmj(map: TiledMap): string {
  return JSON.stringify(buildTmjObject(map), null, 2);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/gu, '&amp;')
    .replace(/</gu, '&lt;')
    .replace(/>/gu, '&gt;')
    .replace(/"/gu, '&quot;')
    .replace(/'/gu, '&apos;');
}

function unescapeXml(value: string): string {
  return value
    .replace(/&apos;/gu, "'")
    .replace(/&quot;/gu, '"')
    .replace(/&gt;/gu, '>')
    .replace(/&lt;/gu, '<')
    .replace(/&amp;/gu, '&');
}

function formatXmlProperties(props: readonly TmjProperty[], indent: string): string {
  if (props.length === 0) return '';
  const lines = [`${indent}<properties>`];
  for (const prop of props) {
    const typeAttr = prop.type === 'string' ? '' : ` type="${prop.type}"`;
    lines.push(
      `${indent} <property name="${escapeXml(prop.name)}"${typeAttr} value="${escapeXml(String(prop.value))}"/>`,
    );
  }
  lines.push(`${indent}</properties>`);
  return lines.join('\n');
}

/**
 * Exports a TiledMap to standard Tiled XML (.tmx) format (version 1.10, CSV tile encoding).
 */
export function exportMapToTmx(map: TiledMap): string {
  const tmj = buildTmjObject(map);
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<map version="${tmj.version}" tiledversion="${tmj.tiledversion}" orientation="${tmj.orientation}" renderorder="${tmj.renderorder}" width="${tmj.width}" height="${tmj.height}" tilewidth="${tmj.tilewidth}" tileheight="${tmj.tileheight}" infinite="0" nextlayerid="${tmj.nextlayerid}" nextobjectid="${tmj.nextobjectid}">`,
  ];

  const mapProps = formatXmlProperties(tmj.properties, ' ');
  if (mapProps) lines.push(mapProps);

  for (const ts of tmj.tilesets) {
    lines.push(
      ` <tileset firstgid="${ts.firstgid}" name="${escapeXml(ts.name)}" tilewidth="${ts.tilewidth}" tileheight="${ts.tileheight}" tilecount="${ts.tilecount}" columns="${ts.columns}">`,
    );
    for (const tile of ts.tiles) {
      lines.push(`  <tile id="${tile.id}" type="${escapeXml(tile.type)}">`);
      const tileProps = formatXmlProperties(tile.properties, '   ');
      if (tileProps) lines.push(tileProps);
      lines.push('  </tile>');
    }
    lines.push(' </tileset>');
  }

  for (const layer of tmj.layers) {
    const visibleAttr = layer.visible ? '' : ' visible="0"';
    const lockedAttr = layer.locked ? ' locked="1"' : '';
    const opacityAttr = layer.opacity < 1 ? ` opacity="${layer.opacity}"` : '';

    if (layer.type === 'tilelayer') {
      lines.push(
        ` <layer id="${layer.id}" name="${escapeXml(layer.name)}" width="${layer.width}" height="${layer.height}"${visibleAttr}${lockedAttr}${opacityAttr}>`,
      );
      if (layer.properties && layer.properties.length > 0) {
        lines.push(formatXmlProperties(layer.properties, '  '));
      }
      lines.push('  <data encoding="csv">');
      for (let row = 0; row < layer.height; row += 1) {
        const start = row * layer.width;
        const slice = layer.data.slice(start, start + layer.width);
        const suffix = row < layer.height - 1 ? ',' : '';
        lines.push(`${slice.join(',')}${suffix}`);
      }
      lines.push('  </data>');
      lines.push(' </layer>');
    } else {
      lines.push(
        ` <objectgroup id="${layer.id}" name="${escapeXml(layer.name)}" draworder="topdown"${visibleAttr}${lockedAttr}${opacityAttr}>`,
      );
      for (const obj of layer.objects) {
        const hasProps = obj.properties && obj.properties.length > 0;
        const openTag = `  <object id="${obj.id}" name="${escapeXml(obj.name)}" type="${escapeXml(obj.type)}" x="${obj.x}" y="${obj.y}" width="${obj.width}" height="${obj.height}"${hasProps ? '>' : '/>'}`;
        lines.push(openTag);
        if (hasProps && obj.properties) {
          lines.push(formatXmlProperties(obj.properties, '   '));
          lines.push('  </object>');
        }
      }
      lines.push(' </objectgroup>');
    }
  }

  lines.push('</map>');
  return lines.join('\n');
}

function readTmjPropertiesMap(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!Array.isArray(raw)) return out;
  for (const item of raw) {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      const rec = item as Record<string, unknown>;
      if (typeof rec.name === 'string' && rec.name.trim()) {
        out[rec.name.trim()] = rec.value !== undefined && rec.value !== null ? String(rec.value) : '';
      }
    }
  }
  return out;
}

/**
 * Imports a standard Tiled JSON (.tmj) map into an editable TiledMap.
 */
export function importMapFromTmj(jsonText: string, fallbackName = 'Imported Map'): TiledMap {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Invalid .tmj JSON syntax.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Expected a Tiled .tmj JSON object.');
  }

  const obj = parsed as Record<string, unknown>;
  const width = clampMapDimension(Number(obj.width ?? 20), 6, 48);
  const height = clampMapDimension(Number(obj.height ?? 14), 6, 40);
  const tileWidth = Math.max(1, Number(obj.tilewidth ?? DEFAULT_TILE_SIZE));
  const tileHeight = Math.max(1, Number(obj.tileheight ?? DEFAULT_TILE_SIZE));

  const mapProps = readTmjPropertiesMap(obj.properties);
  const firstTileset = Array.isArray(obj.tilesets) && obj.tilesets[0] && typeof obj.tilesets[0] === 'object'
    ? (obj.tilesets[0] as Record<string, unknown>)
    : null;
  const tilesetId = inferTilesetId(
    mapProps.tilesetId,
    typeof firstTileset?.name === 'string' ? firstTileset.name : undefined,
  );
  const name = mapProps.mapName?.trim() || fallbackName;
  const description = mapProps.description?.trim() || '';

  const rawLayers = Array.isArray(obj.layers) ? obj.layers : [];
  if (rawLayers.length === 0) {
    throw new Error('The .tmj file does not contain any layers.');
  }

  let maxLayerId = 0;
  let maxObjectId = 0;
  const layers: MapLayer[] = [];

  for (const entry of rawLayers) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const rec = entry as Record<string, unknown>;
    const id = Math.max(1, Math.floor(Number(rec.id ?? layers.length + 1)));
    maxLayerId = Math.max(maxLayerId, id);
    const layerName = typeof rec.name === 'string' && rec.name.trim() ? rec.name.trim() : `Layer ${id}`;
    const visible = rec.visible !== false;
    const locked = rec.locked === true;
    const opacity =
      typeof rec.opacity === 'number' && Number.isFinite(rec.opacity)
        ? Math.max(0, Math.min(1, rec.opacity))
        : 1;

    if (rec.type === 'objectgroup') {
      const rawObjects = Array.isArray(rec.objects) ? rec.objects : [];
      const objects: MapObject[] = [];
      for (const rawObj of rawObjects) {
        if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) continue;
        const o = rawObj as Record<string, unknown>;
        const oid = Math.max(1, Math.floor(Number(o.id ?? maxObjectId + 1)));
        maxObjectId = Math.max(maxObjectId, oid);
        const type = normalizeObjectKind(o.type ?? o.class);
        const tx = Math.max(0, Math.min(width - 1, Math.round(Number(o.x ?? 0) / tileWidth)));
        const ty = Math.max(0, Math.min(height - 1, Math.round(Number(o.y ?? 0) / tileHeight)));
        const props = readTmjPropertiesMap(o.properties);
        objects.push({
          id: oid,
          name: typeof o.name === 'string' && o.name.trim() ? o.name.trim() : OBJECT_KIND_META[type].defaultName,
          type,
          x: tx,
          y: ty,
          properties: props,
        });
      }
      layers.push({
        id,
        name: layerName,
        kind: 'objectgroup',
        visible,
        locked,
        opacity,
        objects,
      });
    } else if (rec.type === 'tilelayer' || Array.isArray(rec.data)) {
      const layerProps = readTmjPropertiesMap(rec.properties);
      const role = normalizeRole(layerProps.role, layerName);
      const expectedLen = width * height;
      const rawData = Array.isArray(rec.data) ? rec.data : [];
      const data = new Array<number>(expectedLen).fill(0);
      for (let i = 0; i < Math.min(expectedLen, rawData.length); i += 1) {
        const val = Number(rawData[i]);
        // Mask Tiled flip flag bits (top 3 bits of 32-bit GID) so GID stays valid
        const cleanGid = Number.isFinite(val) ? (val & 0x1fffffff) >>> 0 : 0;
        data[i] = role === 'collision' ? (cleanGid > 0 ? 1 : 0) : cleanGid;
      }
      layers.push({
        id,
        name: layerName,
        kind: 'tilelayer',
        role,
        visible,
        locked,
        opacity,
        data,
      });
    }
  }

  if (layers.length === 0) {
    throw new Error('No supported tilelayer or objectgroup found in .tmj file.');
  }

  const nextLayerId = Math.max(maxLayerId + 1, Math.floor(Number(obj.nextlayerid ?? maxLayerId + 1)));
  const nextObjectId = Math.max(maxObjectId + 1, Math.floor(Number(obj.nextobjectid ?? maxObjectId + 1)));

  return {
    id: makeMapId('tmj'),
    name,
    description,
    tilesetId,
    width,
    height,
    tileSize: DEFAULT_TILE_SIZE,
    layers,
    nextLayerId,
    nextObjectId,
    updatedAt: new Date().toISOString(),
  };
}

function parseXmlAttributes(attrSource: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/gu;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(attrSource)) !== null) {
    const key = match[1];
    const value = match[2] ?? match[3] ?? '';
    if (key) {
      attrs[key] = unescapeXml(value);
    }
  }
  return attrs;
}

function parseXmlPropertiesBlock(block: string): Record<string, string> {
  const props: Record<string, string> = {};
  const propsMatch = /<properties>([\s\S]*?)<\/properties>/iu.exec(block);
  if (!propsMatch) return props;
  const inner = propsMatch[1] ?? '';
  const propRegex = /<property\s+([^>]*?)\/>/giu;
  let match: RegExpExecArray | null;
  while ((match = propRegex.exec(inner)) !== null) {
    const attrs = parseXmlAttributes(match[1] ?? '');
    if (attrs.name) {
      props[attrs.name] = attrs.value ?? '';
    }
  }
  return props;
}

/**
 * Imports a standard Tiled XML (.tmx) map (CSV tile data encoding) into an editable TiledMap.
 */
export function importMapFromTmx(xmlText: string, fallbackName = 'Imported TMX Map'): TiledMap {
  const mapOpenMatch = /<map\s+([^>]+)>/iu.exec(xmlText);
  if (!mapOpenMatch) {
    throw new Error('Invalid .tmx XML: missing <map> root element.');
  }

  const mapAttrs = parseXmlAttributes(mapOpenMatch[1] ?? '');
  const width = clampMapDimension(Number(mapAttrs.width ?? 20), 6, 48);
  const height = clampMapDimension(Number(mapAttrs.height ?? 14), 6, 40);
  const tileWidth = Math.max(1, Number(mapAttrs.tilewidth ?? DEFAULT_TILE_SIZE));
  const tileHeight = Math.max(1, Number(mapAttrs.tileheight ?? DEFAULT_TILE_SIZE));

  // Extract map-level <properties> only before first <tileset>, <layer>, or <objectgroup>
  const firstChildIdx = xmlText.search(/<(?:tileset|layer|objectgroup)\b/iu);
  const headerSlice = firstChildIdx >= 0 ? xmlText.slice(0, firstChildIdx) : xmlText;
  const mapProps = parseXmlPropertiesBlock(headerSlice);

  const tilesetOpenMatch = /<tileset\s+([^>]+)>/iu.exec(xmlText);
  const tilesetAttrs = tilesetOpenMatch ? parseXmlAttributes(tilesetOpenMatch[1] ?? '') : {};
  const tilesetId = inferTilesetId(mapProps.tilesetId, tilesetAttrs.name);
  const name = mapProps.mapName?.trim() || fallbackName;
  const description = mapProps.description?.trim() || '';

  const layers: MapLayer[] = [];
  let maxLayerId = 0;
  let maxObjectId = 0;

  // Match <layer ...>...</layer> and <objectgroup ...>...</objectgroup> in document order
  const layerBlockRegex =
    /<(layer|objectgroup)\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/giu;
  let match: RegExpExecArray | null;

  while ((match = layerBlockRegex.exec(xmlText)) !== null) {
    const tag = match[1]?.toLowerCase();
    const attrs = parseXmlAttributes(match[2] ?? '');
    const body = match[3] ?? '';

    const id = Math.max(1, Math.floor(Number(attrs.id ?? layers.length + 1)));
    maxLayerId = Math.max(maxLayerId, id);
    const layerName = attrs.name?.trim() || `Layer ${id}`;
    const visible = attrs.visible !== '0';
    const locked = attrs.locked === '1';
    const opacity =
      attrs.opacity !== undefined && Number.isFinite(Number(attrs.opacity))
        ? Math.max(0, Math.min(1, Number(attrs.opacity)))
        : 1;

    if (tag === 'layer') {
      const layerProps = parseXmlPropertiesBlock(body);
      const role = normalizeRole(layerProps.role, layerName);
      const dataMatch = /<data\b[^>]*>([\s\S]*?)<\/data>/iu.exec(body);
      const csvText = dataMatch?.[1] ?? '';
      const rawNumbers = csvText
        .split(/[\s,]+/u)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => Number(s));

      const expectedLen = width * height;
      const data = new Array<number>(expectedLen).fill(0);
      for (let i = 0; i < Math.min(expectedLen, rawNumbers.length); i += 1) {
        const val = rawNumbers[i] ?? 0;
        const cleanGid = Number.isFinite(val) ? (val & 0x1fffffff) >>> 0 : 0;
        data[i] = role === 'collision' ? (cleanGid > 0 ? 1 : 0) : cleanGid;
      }

      const tileLayer: TileLayer = {
        id,
        name: layerName,
        kind: 'tilelayer',
        role,
        visible,
        locked,
        opacity,
        data,
      };
      layers.push(tileLayer);
    } else if (tag === 'objectgroup') {
      const objects: MapObject[] = [];
      const objRegex = /<object\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/object>)/giu;
      let objMatch: RegExpExecArray | null;
      while ((objMatch = objRegex.exec(body)) !== null) {
        const oAttrs = parseXmlAttributes(objMatch[1] ?? '');
        const oBody = objMatch[2] ?? '';
        const oid = Math.max(1, Math.floor(Number(oAttrs.id ?? maxObjectId + 1)));
        maxObjectId = Math.max(maxObjectId, oid);
        const type = normalizeObjectKind(oAttrs.type ?? oAttrs.class);
        const tx = Math.max(0, Math.min(width - 1, Math.round(Number(oAttrs.x ?? 0) / tileWidth)));
        const ty = Math.max(0, Math.min(height - 1, Math.round(Number(oAttrs.y ?? 0) / tileHeight)));
        const oProps = parseXmlPropertiesBlock(oBody);
        objects.push({
          id: oid,
          name: oAttrs.name?.trim() || OBJECT_KIND_META[type].defaultName,
          type,
          x: tx,
          y: ty,
          properties: oProps,
        });
      }

      const objLayer: ObjectLayer = {
        id,
        name: layerName,
        kind: 'objectgroup',
        visible,
        locked,
        opacity,
        objects,
      };
      layers.push(objLayer);
    }
  }

  if (layers.length === 0) {
    throw new Error('No <layer> or <objectgroup> elements found in .tmx file.');
  }

  const nextLayerId = Math.max(maxLayerId + 1, Math.floor(Number(mapAttrs.nextlayerid ?? maxLayerId + 1)));
  const nextObjectId = Math.max(maxObjectId + 1, Math.floor(Number(mapAttrs.nextobjectid ?? maxObjectId + 1)));

  return {
    id: makeMapId('tmx'),
    name,
    description,
    tilesetId,
    width,
    height,
    tileSize: DEFAULT_TILE_SIZE,
    layers,
    nextLayerId,
    nextObjectId,
    updatedAt: new Date().toISOString(),
  };
}

export function importMapFromText(text: string, filenameHint?: string): TiledMap {
  const trimmed = text.trim();
  const baseName = filenameHint
    ? filenameHint.replace(/\.(tmj|tmx|json|xml)$/iu, '').trim() || 'Imported Map'
    : 'Imported Map';

  if (trimmed.startsWith('<')) {
    return importMapFromTmx(trimmed, baseName);
  }
  return importMapFromTmj(trimmed, baseName);
}

export interface RenderMapOptions {
  readonly cellSize: number;
  readonly showGrid?: boolean;
  readonly forceShowCollision?: boolean;
  readonly selectedObjectId?: number | null;
  readonly hoverCell?: { readonly x: number; readonly y: number } | null;
  readonly rectPreview?: {
    readonly x0: number;
    readonly y0: number;
    readonly x1: number;
    readonly y1: number;
  } | null;
}

/**
 * Renders every visible layer of a TiledMap crisply onto a 2D canvas context.
 */
export function renderMapToCanvas(
  ctx: CanvasRenderingContext2D,
  map: TiledMap,
  options: RenderMapOptions,
): void {
  const { cellSize } = options;
  const totalW = map.width * cellSize;
  const totalH = map.height * cellSize;

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, totalW, totalH);

  // Checkerboard subtle backdrop for transparent cells
  ctx.fillStyle = '#181c26';
  ctx.fillRect(0, 0, totalW, totalH);

  for (const layer of map.layers) {
    const isVisible =
      layer.visible || (layer.kind === 'tilelayer' && layer.role === 'collision' && options.forceShowCollision);
    if (!isVisible) continue;

    ctx.save();
    ctx.globalAlpha = layer.opacity;

    if (layer.kind === 'tilelayer') {
      for (let y = 0; y < map.height; y += 1) {
        for (let x = 0; x < map.width; x += 1) {
          const gid = layer.data[y * map.width + x] ?? 0;
          if (gid <= 0) continue;
          const dx = x * cellSize;
          const dy = y * cellSize;
          if (layer.role === 'collision') {
            drawCollisionCell(ctx, dx, dy, cellSize);
          } else {
            drawTileToContext(ctx, map.tilesetId, gid, dx, dy, cellSize);
          }
        }
      }
    } else {
      for (const obj of layer.objects) {
        const meta = OBJECT_KIND_META[obj.type];
        const dx = obj.x * cellSize;
        const dy = obj.y * cellSize;
        const isSelected = options.selectedObjectId === obj.id;
        const pad = Math.max(2, Math.floor(cellSize * 0.14));
        const boxSize = Math.max(6, cellSize - pad * 2);

        // Pin shadow
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fillRect(dx + pad + 1, dy + pad + 2, boxSize, boxSize);

        // Pin body
        ctx.fillStyle = meta.color;
        ctx.fillRect(dx + pad, dy + pad, boxSize, boxSize);

        // Crisp border
        ctx.strokeStyle = isSelected ? '#ffffff' : '#0f172a';
        ctx.lineWidth = isSelected ? 2.5 : 1.5;
        ctx.strokeRect(dx + pad, dy + pad, boxSize, boxSize);

        // Badge letter
        if (cellSize >= 18 && typeof ctx.fillText === 'function') {
          ctx.fillStyle = '#0f172a';
          ctx.font = `700 ${Math.max(9, Math.floor(cellSize * 0.42))}px ui-monospace, monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(meta.badge, dx + cellSize / 2, dy + cellSize / 2 + 0.5);
        }

        // Floating name tag on larger zoom
        if (cellSize >= 26 && typeof ctx.fillText === 'function') {
          const label = obj.name.length > 14 ? `${obj.name.slice(0, 13)}…` : obj.name;
          ctx.font = '600 10px system-ui, sans-serif';
          const tagW = Math.min(cellSize * 3.4, label.length * 6 + 8);
          const tagX = Math.max(2, Math.min(totalW - tagW - 2, dx + cellSize / 2 - tagW / 2));
          const tagY = Math.max(2, dy - 15);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
          ctx.fillRect(tagX, tagY, tagW, 13);
          ctx.fillStyle = '#f8fafc';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, tagX + tagW / 2, tagY + 6.5);
        }
      }
    }

    ctx.restore();
  }

  if (options.showGrid) {
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= map.width; x += 1) {
      const px = x * cellSize + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, totalH);
    }
    for (let y = 0; y <= map.height; y += 1) {
      const py = y * cellSize + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(totalW, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  if (options.rectPreview) {
    const minX = Math.min(options.rectPreview.x0, options.rectPreview.x1);
    const maxX = Math.max(options.rectPreview.x0, options.rectPreview.x1);
    const minY = Math.min(options.rectPreview.y0, options.rectPreview.y1);
    const maxY = Math.max(options.rectPreview.y0, options.rectPreview.y1);
    ctx.save();
    ctx.fillStyle = 'rgba(91, 110, 225, 0.28)';
    ctx.fillRect(
      minX * cellSize,
      minY * cellSize,
      (maxX - minX + 1) * cellSize,
      (maxY - minY + 1) * cellSize,
    );
    ctx.strokeStyle = '#818cf8';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(
      minX * cellSize + 1,
      minY * cellSize + 1,
      (maxX - minX + 1) * cellSize - 2,
      (maxY - minY + 1) * cellSize - 2,
    );
    ctx.restore();
  }

  if (options.hoverCell) {
    const { x, y } = options.hoverCell;
    if (x >= 0 && y >= 0 && x < map.width && y < map.height) {
      ctx.save();
      ctx.strokeStyle = '#a5b4fc';
      ctx.lineWidth = 2;
      ctx.strokeRect(x * cellSize + 1, y * cellSize + 1, cellSize - 2, cellSize - 2);
      ctx.restore();
    }
  }
}

/**
 * Renders a crisp PNG minimap snapshot data URL of the composite map.
 */
export function exportMapToPngDataUrl(map: TiledMap, cellSize = 16): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = map.width * cellSize;
  canvas.height = map.height * cellSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  renderMapToCanvas(ctx, map, { cellSize, showGrid: false, forceShowCollision: false });
  return typeof canvas.toDataURL === 'function' ? canvas.toDataURL('image/png') : '';
}
