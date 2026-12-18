import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { createDefaultWorkspaceState } from './core/presets';
import type { NimiShellElement, RequireRuntimeFn } from './nimi/runtime';

const MOCK_COMPILED_LEVEL_JSON = JSON.stringify({
  mapName: 'Whispering River Camp',
  description: '20x14 riverside RPG camp with wooden bridge, watchtower, chest, and 3 NPCs.',
  tileset: 'overworld',
  width: 20,
  height: 14,
  baseTile: 'grass',
  features: [
    { kind: 'river', axis: 'vertical', position: 10, width: 2, meander: 0, bridgeAt: 7 },
    { kind: 'road', from: [0, 7], to: [19, 7] },
    { kind: 'watchtower', x: 14, y: 2, w: 3, h: 3, hasDoor: true },
    { kind: 'tile', x: 16, y: 10, tile: 'chest', layer: 'props' },
  ],
  objects: [
    { name: 'Hero Spawn', type: 'player_spawn', x: 1, y: 7 },
    { name: 'Camp Ranger', type: 'npc', x: 5, y: 6 },
    { name: 'Tower Guard', type: 'npc', x: 15, y: 6 },
  ],
});

function createMockShellElement(): NimiShellElement {
  const el = document.createElement('div') as unknown as NimiShellElement;
  Object.defineProperty(el, 'scope', {
    value: null,
    writable: true,
    configurable: true,
  });
  return el;
}

describe('Tiled workstation UI & Nimi v2 integration flows', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders cleanly with 3 starter maps and zero permanent Nimi model pills before opening drawer', () => {
    const shell = createMockShellElement();
    const { container } = render(
      <App initialWorkspace={createDefaultWorkspaceState()} shell={shell} />,
    );

    expect(screen.getByTestId('tld-map-canvas')).toBeInTheDocument();
    expect(screen.getByTestId('tld-map-count')).toHaveTextContent('3');
    expect(screen.queryByTestId('tld-ai-drawer')).not.toBeInTheDocument();
    // Non-intrusive: no <nimi-model-pill> mounted until AI drawer is opened
    expect(container.querySelector('nimi-model-pill')).toBeNull();
  });

  it('opens AI Level Architect drawer, generates a level, loads it onto canvas, and increments map count', async () => {
    const shell = createMockShellElement();
    const requireRuntimeFn: RequireRuntimeFn = vi.fn().mockResolvedValue({
      ok: true,
      scope: {
        signal: new AbortController().signal,
        client: {
          ai: {
            text: {
              streamTurn: vi.fn().mockResolvedValue({
                cancel: vi.fn().mockResolvedValue(undefined),
                async *[Symbol.asyncIterator]() {
                  yield { type: 'delta', text: '```json\n' + MOCK_COMPILED_LEVEL_JSON + '\n```' };
                  yield { type: 'completed' };
                },
              }),
            },
          },
        },
      },
    });

    const { container } = render(
      <App
        initialWorkspace={createDefaultWorkspaceState()}
        requireRuntimeFn={requireRuntimeFn}
        shell={shell}
      />,
    );

    // Open AI drawer on demand
    fireEvent.click(screen.getByTestId('tld-open-ai-btn'));
    const drawer = screen.getByTestId('tld-ai-drawer');
    expect(drawer).toBeInTheDocument();

    // Model pill exists strictly inside the drawer
    const pill = drawer.querySelector('nimi-model-pill');
    expect(pill).not.toBeNull();
    expect(pill?.getAttribute('slot-id')).toBe('level_architect');
    expect(container.querySelectorAll('nimi-model-pill').length).toBe(1);

    // Click sample brief & generate
    fireEvent.click(screen.getByTestId('tld-ai-sample-btn'));
    expect((screen.getByTestId('tld-ai-input') as HTMLTextAreaElement).value).toContain(
      'riverside RPG camp',
    );

    fireEvent.click(screen.getByTestId('tld-ai-generate-btn'));
    const applyBtn = await screen.findByTestId('tld-ai-apply-btn');
    expect(applyBtn).toBeInTheDocument();

    // Apply loads map onto canvas and increments map count 3 -> 4
    fireEvent.click(applyBtn);
    await waitFor(() => {
      expect(screen.getByTestId('tld-map-count')).toHaveTextContent('4');
    });
    expect(screen.getByLabelText('Active tilemap')).toHaveTextContent('Whispering River Camp');
  });

  it('shows tld-ai-error when AI response is invalid', async () => {
    const shell = createMockShellElement();
    const requireRuntimeFn: RequireRuntimeFn = vi.fn().mockResolvedValue({
      ok: true,
      scope: {
        signal: new AbortController().signal,
        client: {
          ai: {
            text: {
              streamTurn: vi.fn().mockResolvedValue({
                cancel: vi.fn().mockResolvedValue(undefined),
                async *[Symbol.asyncIterator]() {
                  yield { type: 'delta', text: 'Invalid non-json text' };
                  yield { type: 'completed' };
                },
              }),
            },
          },
        },
      },
    });

    render(
      <App
        initialWorkspace={createDefaultWorkspaceState()}
        requireRuntimeFn={requireRuntimeFn}
        shell={shell}
      />,
    );

    fireEvent.click(screen.getByTestId('tld-open-ai-btn'));
    fireEvent.click(screen.getByTestId('tld-ai-sample-btn'));
    fireEvent.click(screen.getByTestId('tld-ai-generate-btn'));

    const err = await screen.findByTestId('tld-ai-error');
    expect(err).toBeInTheDocument();
  });

  it('retains all local maps and active workspace state on transient disconnect', async () => {
    const shell = createMockShellElement();
    const requireRuntimeFn: RequireRuntimeFn = vi.fn().mockResolvedValue({
      ok: true,
      scope: {
        signal: new AbortController().signal,
        client: {
          ai: {
            text: {
              streamTurn: vi.fn().mockResolvedValue({
                cancel: vi.fn().mockResolvedValue(undefined),
                async *[Symbol.asyncIterator]() {
                  yield { type: 'delta', text: MOCK_COMPILED_LEVEL_JSON };
                  yield { type: 'completed' };
                },
              }),
            },
          },
        },
      },
    });

    render(
      <App
        initialWorkspace={createDefaultWorkspaceState()}
        requireRuntimeFn={requireRuntimeFn}
        shell={shell}
      />,
    );

    // Add a 4th map via AI Architect first
    fireEvent.click(screen.getByTestId('tld-open-ai-btn'));
    fireEvent.click(screen.getByTestId('tld-ai-sample-btn'));
    fireEvent.click(screen.getByTestId('tld-ai-generate-btn'));
    fireEvent.click(await screen.findByTestId('tld-ai-apply-btn'));
    expect(screen.getByTestId('tld-map-count')).toHaveTextContent('4');

    // Simulate transient Nimi disconnect: scope -> null, retained: true
    shell.dispatchEvent(
      new CustomEvent('nimi:scope-change', {
        detail: { scope: null, retained: true, reason: 'transient-disconnect' },
      }),
    );

    // Local maps and active map must remain completely intact!
    expect(screen.getByTestId('tld-map-count')).toHaveTextContent('4');
    expect(screen.getByTestId('tld-map-canvas')).toBeInTheDocument();
    expect(screen.getByLabelText('Active tilemap')).toHaveTextContent('Whispering River Camp');
  });

  it('switches starter maps and persists added layers in localStorage without Nimi login', () => {
    const shell = createMockShellElement();
    render(<App initialWorkspace={createDefaultWorkspaceState()} shell={shell} />);

    // Switch to Sunken Crypt Floor 1
    const mapSelect = screen.getByLabelText('Active tilemap') as HTMLSelectElement;
    fireEvent.change(mapSelect, { target: { value: 'starter-sunken-crypt' } });
    expect(mapSelect.value).toBe('starter-sunken-crypt');

    // Add a new tile layer and verify Undo restores layer count
    fireEvent.click(screen.getByLabelText('Add tile layer'));
    expect(screen.getByText('Layers (5)')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Undo'));
    expect(screen.getByText('Layers (4)')).toBeInTheDocument();

    const saved = window.localStorage.getItem('tiled.nimi.workspace.v1');
    expect(saved).not.toBeNull();
    expect(saved).toContain('starter-sunken-crypt');
  });
});
