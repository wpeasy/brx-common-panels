/**
 * BRX_Common — Bricks Builder shared iframe-panel dock registry
 * ----------------------------------------------------------------------------
 * Lets any Bricks add-on dock a UI panel ABOVE or BELOW the preview iframe in a
 * single, collision-free way. A plugin registers its panel element; this module
 * places it in a shared dock container (a sibling of #bricks-builder-iframe-wrapper)
 * and owns the layout so the canvas always fills the remaining space.
 *
 *     const handle = window.BRX_Common.panels.register(myEl, { position: 'bottom' });
 *     // ... later ...
 *     handle.unregister();
 *
 * Layout mechanism (no JS height math):
 *   #bricks-preview is made a flex column and #bricks-builder-iframe-wrapper is
 *   forced to `flex:1; height:auto` via an injected `!important` stylesheet. Per
 *   the CSS cascade, an `!important` author rule beats Bricks' non-important
 *   INLINE height, so Bricks can keep writing its inline height and the iframe
 *   still fills the space — no per-write observer arms-race. Dock containers take
 *   their own (drag-resizable) height; the iframe fills whatever remains.
 *
 * Ownership model — the DOCK is the chrome:
 *   - Each container has a slim CHROME BAR on the edge facing the iframe with a
 *     resize grip (drag to resize) and a collapse chevron (click to collapse to
 *     just the bar / expand). Panels simply FILL their container — they carry no
 *     resize or collapse UI of their own.
 *   - ONE authoritative owner of the iframe wrapper layout (no inline-style wars).
 *   - Layout (position, height, collapsed) persists in localStorage, keyed by the
 *     dock, and is restored on register().
 *   - Idempotent bootstrap: if a registry already exists this no-ops, so plugins
 *     can bundle this today and stand down the moment Bricks ships it natively.
 *
 * Builder-editor only. No front-end footprint. Zero dependencies.
 */

export type DockPosition = 'top' | 'bottom' | 'left' | 'right';

export interface RegisterOptions {
    /** Which dock to place the panel in. Default 'bottom'. A persisted position for this id wins. */
    position?: DockPosition;
    /**
     * Which dock positions this panel may live in / be dragged to. Use to constrain
     * a panel that only works in certain orientations (e.g. a wide-only panel →
     * ['top','bottom']). Default: all four. Intersected with the globally-enabled
     * positions; if the requested/persisted position isn't allowed, the panel falls
     * back to the first allowed+enabled position.
     */
    allowedPositions?: DockPosition[];
    /** Stable id used for layout persistence. Auto-generated if omitted (then not persisted). */
    id?: string;
    /** Initial container height in px when nothing is persisted yet. Default 300. */
    defaultHeight?: number;
    /** Resize clamp minimum in px. Default 80. */
    minHeight?: number;
    /** Resize clamp maximum in px. Default: 85% of the preview height at drag time. */
    maxHeight?: number;
    /** Whether the dock shows its resize/collapse chrome bar. Default true. */
    resizable?: boolean;
    /** Initial collapsed state when nothing is persisted yet. Default false. */
    defaultCollapsed?: boolean;
    /**
     * Initial PER-PANEL collapse when nothing is persisted for this id yet —
     * the panel shows only its header. Unrelated to `defaultCollapsed`, which
     * collapses the whole dock. Default false.
     */
    defaultPanelCollapsed?: boolean;
    /** Called whenever the dock's collapsed state changes (incl. the restored state on register). */
    onCollapseChange?: (collapsed: boolean) => void;
}

export interface PanelHandle {
    readonly id: string;
    readonly position: DockPosition;
    /** Remove the panel from the dock (leaves the element in the DOM for the caller to dispose). */
    unregister(): void;
    /** Set the container height in px (clamped). */
    setHeight(px: number): void;
    /** Collapse the dock to just its chrome bar (panel hidden) / expand it. */
    setCollapsed(collapsed: boolean): void;
    /** Whether the dock is currently collapsed. */
    isCollapsed(): boolean;
    /**
     * Collapse or expand THIS panel alone, leaving the rest of the dock as it
     * is. The panel shrinks along the axis its dock lays panels out on — width
     * in a top/bottom row, height in a side dock's column — down to just its
     * header, and its expanded size is remembered for when it reopens.
     *
     * Distinct from setCollapsed(), which collapses the whole DOCK.
     */
    setPanelCollapsed(collapsed: boolean): void;
    /** Whether THIS panel (not its dock) is collapsed. */
    isPanelCollapsed(): boolean;
    /**
     * Hide the container (the iframe reclaims the space) WITHOUT unregistering —
     * the panel element stays in the DOM so the caller's references survive. Use
     * for temporary hide / detach; use unregister() for permanent removal.
     */
    setHidden(hidden: boolean): void;
    /** Current container height in px. */
    getHeight(): number;
}

export interface PanelInfo {
    id: string;
    el: HTMLElement;
    position: DockPosition;
    height: number;
    collapsed: boolean;
    /** True when THIS panel is collapsed to its header — independent of the dock's own collapse. */
    panelCollapsed: boolean;
    /** True when the panel is hidden via setHidden (display:none) — independent of collapse. */
    hidden: boolean;
    /** Human label for the panel (the create() title, else header text, else id). */
    title: string;
}

/** Options for the templated panel factory (create()). Extends register opts. */
export interface PanelTemplateOptions extends RegisterOptions {
    /** Convenience: a plain title shown in the header (used when `header` is omitted). */
    title?: string;
    /** Header content — HTML string or a DOM node. Overrides `title`. */
    header?: string | Node;
    /** Body content — HTML string or a DOM node. */
    body?: string | Node;
    /**
     * Optional footer content — HTML string or a DOM node. When provided, a footer
     * (styled like the header, with a top border) is added below the body. Pass an
     * empty string for an empty footer you populate later via the returned element.
     */
    footer?: string | Node;
    /** Extra class(es) added to the panel root. */
    className?: string;
    /** Remove the body's default padding so content (e.g. an editor) fills edge-to-edge. */
    flushBody?: boolean;
    /**
     * Show a ✕ button in the top-right of the header. Defaults to true when
     * `onClose` is provided (back-compat), false otherwise. Set explicitly to add a
     * close button WITHOUT an onClose hook (the registry still handles the action).
     */
    closable?: boolean;
    /**
     * What the ✕ does — the REGISTRY owns this, not the consumer:
     *  - `'hide'` (default): `setHidden(true)` — the panel stays registered and its
     *    hidden state persists across reloads; re-show it from the host's panel
     *    manager. This is the point-of-truth model.
     *  - `'destroy'`: `unregister()` + remove the element from the DOM (the panel is
     *    gone until the consumer re-creates it). Use when the panel's existence is
     *    gated by the consumer's own state.
     */
    closeMode?: 'hide' | 'destroy';
    /**
     * Side-effect hook fired when the user clicks the ✕ — for cleanup / logging
     * ONLY. The registry performs the hide/destroy + persistence itself; this
     * callback does NOT need to (and should not) implement either. Runs before the
     * registry action. Providing it also defaults `closable` to true.
     */
    onClose?: () => void;
}

/** What create() returns: the registration handle plus the templated parts to populate. */
export interface TemplatedPanel {
    handle: PanelHandle | null;
    /** The panel root (the registered element). */
    el: HTMLElement;
    /** The header container — append buttons/labels here. */
    header: HTMLElement;
    /** The (scrollable) body container — append your panel content here. */
    body: HTMLElement;
    /** The footer container, or null when no `footer` option was given. */
    footer: HTMLElement | null;
}

type ChangeListener = (info: PanelInfo[]) => void;
type AddListener = (panel: PanelInfo) => void;
type RemoveListener = (info: { id: string }) => void;

/**
 * Readiness — load-order-safe.
 * You can't subscribe to `window.BRX_Common.panels.on(...)` before the registry
 * exists, so readiness is exposed two equivalent ways, both order-independent:
 *
 * 1. `onReady` command queue (recommended — no event wiring, gives you `panels`):
 *
 *      (window.BRX_Common = window.BRX_Common || {}).onReady ||= [];
 *      window.BRX_Common.onReady.push((panels) => {
 *          panels.on('add', (p) => {});
 *          panels.create({ ... });
 *      });
 *
 *    Push BEFORE or AFTER this script loads — the idempotent guard only checks
 *    `.panels`, so a pre-seeded queue doesn't block the real registry. On install
 *    the registry drains the queue, then rewrites its `push` so later callbacks
 *    fire immediately.
 *
 * 2. `brx-common:ready` DOM event on `window` (detail: { version }) + a sync check:
 *
 *      if (window.BRX_Common?.panels) init();                 // already loaded
 *      else window.addEventListener('brx-common:ready', init, { once: true });
 */
export const BRX_COMMON_READY_EVENT = 'brx-common:ready';

/** A callback queued on `window.BRX_Common.onReady`; invoked with the live registry. */
export type BrxReadyCallback = (panels: BrxCommonPanels) => void;

/** Which side of the handle the tooltip opens on. */
export type BrxTipSide = 'top' | 'bottom' | 'left' | 'right';

/** Text the dock handles show in their tooltips. Override with `panels.setLabels()` to translate. */
export interface BrxCommonLabels {
    /** A resizable dock bar: drag resizes, a click collapses. */
    dragResizeClickCollapse: string;
    /** A bar that cannot be resized (locked): a click collapses. */
    clickCollapse: string;
    /** A collapsed dock's bar: a click expands. */
    clickExpand: string;
    /** The divider between two panels in a dock. */
    dragResizePanels: string;
}

/**
 * A tooltip that lives in `document.body` and is positioned from the target's rectangle, so no ancestor's `overflow:hidden`
 * or stacking context can clip or hide it (the builder preview clips its children and paints the canvas over a dock).
 */
export interface BrxCommonTooltip {
    /**
     * Show `text` beside `el` on hover. `side` is where the tooltip opens (toward the content, away from the screen edge). It
     * follows the pointer along the handle and hides on press (while dragging). Returns a function that detaches it.
     */
    attach(el: HTMLElement, text: string | (() => string), side: BrxTipSide | (() => BrxTipSide)): () => void;
}

export interface BrxCommonPanels {
    register(el: HTMLElement, opts?: RegisterOptions): PanelHandle | null;
    /**
     * Build a consistent header+body panel (Bricks builder colours, tight
     * padding) and register it. Returns the handle plus the header/body
     * containers to populate. Keeps every plugin's panel visually uniform.
     */
    create(opts?: PanelTemplateOptions): TemplatedPanel;
    unregister(idOrEl: string | HTMLElement): void;
    /** Hide/show a registered panel by id or element (display only — it stays
     *  registered; independent of collapse). No-op for an unknown panel. */
    setHidden(idOrEl: string | HTMLElement, hidden: boolean): void;
    /** Collapse/expand one panel to its header, without touching its dock. */
    setPanelCollapsed(idOrEl: string | HTMLElement, collapsed: boolean): void;
    /** Whether one panel is collapsed to its header. */
    isPanelCollapsed(idOrEl: string | HTMLElement): boolean;
    /** Expanding a panel collapses the others in the same dock. Host-owned,
     *  not persisted here. Off by default. */
    setAccordionMode(enabled: boolean): void;
    /** Whether accordion mode is on. */
    isAccordionMode(): boolean;
    /** Collapse a dock once every panel in it is collapsed. Host-owned,
     *  not persisted here. Off by default. */
    setDockAutoCollapse(enabled: boolean): void;
    /** Whether dock auto-collapse is on. */
    isDockAutoCollapse(): boolean;
    /** Whether a registered panel is currently hidden (false for an unknown panel). */
    isHidden(idOrEl: string | HTMLElement): boolean;
    /**
     * Set which dock positions are globally enabled (host app preference). Panels
     * can't be registered into or dragged to a disabled position; existing panels in
     * a now-disabled dock are relocated to their first allowed+enabled position.
     * Defaults to all four enabled.
     */
    setEnabledPositions(positions: DockPosition[]): void;
    /** Override the handle tooltip text (for translation). Only the keys you pass change. */
    setLabels(labels: Partial<BrxCommonLabels>): void;
    /** Re-assert the layout stylesheet (rarely needed — flex handles reflow). */
    recalc(): void;
    list(): PanelInfo[];
    /** Subscribe to layout changes (register/unregister/move/resize/collapse). Returns an unsubscribe fn. */
    on(event: 'change', cb: ChangeListener): () => void;
    /** Subscribe to panel registration — fires with the new panel's info. Returns an unsubscribe fn. */
    on(event: 'add', cb: AddListener): () => void;
    /** Subscribe to panel removal (unregister / ✕ close) — fires with the removed id. Returns an unsubscribe fn. */
    on(event: 'remove', cb: RemoveListener): () => void;
    /** Engine version, for feature detection. */
    readonly version: string;
}

declare global {
    interface Window {
        BRX_Common?: {
            panels?: BrxCommonPanels;
            /** Load-order-safe ready queue — `push(cb)` before or after install. */
            onReady?: BrxReadyCallback[] | { push(cb: BrxReadyCallback): void };
            /** Body-ported tooltip for resize handles (v0.35.0+): never clipped by an ancestor. */
            tooltip?: BrxCommonTooltip;
        } & Record<string, unknown>;
    }
}

(function bootstrap(): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    // ── Idempotent guard ────────────────────────────────────────────────────
    // First registry to load wins; an official Bricks-provided one always wins
    // if present. Plugins bundling this copy cooperate until Bricks ships it.
    if (window.BRX_Common && window.BRX_Common.panels) return;

    /*
     * Injected at build time from package.json by scripts/build-brx-common.mjs.
     * The fallback is only for a consumer building this source directly without
     * that define; it is deliberately not a real version number, so a stale
     * value can never masquerade as one.
     */
    declare const __BRX_COMMON_VERSION__: string;
    const VERSION = typeof __BRX_COMMON_VERSION__ === 'string' ? __BRX_COMMON_VERSION__ : '0.0.0-dev';
    const PREVIEW_ID = 'bricks-preview';
    const WRAPPER_ID = 'bricks-builder-iframe-wrapper';
    const HOST_CLASS = 'brx-common-host';
    const DOCK_CLASS = 'brx-common-dock';
    const BAR_CLASS = 'brx-common-dock__bar';
    const CHEVRON_CLASS = 'brx-common-dock__chevron';
    const ROWS_CLASS = 'brx-common-dock__rows';
    const ROW_CLASS = 'brx-common-dock__row';
    const DIVIDER_CLASS = 'brx-common-dock__divider';
    const PANEL_CLASS = 'brx-common-panel';
    const PANEL_HEADER_CLASS = 'brx-common-panel__header';
    const PANEL_TITLE_CLASS = 'brx-common-panel__title';
    const PANEL_TAG_CLASS = 'brx-common-panel__tag';
    /** Movement (px) above which a press on a collapsed panel is a drag, not a click. */
    const COLLAPSED_CLICK_SLOP = 3;
    const PANEL_TOGGLE_CLASS = 'brx-common-panel__toggle';
    const PANEL_SELF_COLLAPSED_CLASS = 'brx-common-panel--collapsed';
    const PANEL_CLOSE_CLASS = 'brx-common-panel__close';
    const PANEL_BODY_CLASS = 'brx-common-panel__body';
    const PANEL_FOOTER_CLASS = 'brx-common-panel__footer';
    const GHOST_CLASS = 'brx-common-panel__ghost';
    const PLACEHOLDER_CLASS = 'brx-common-dock__placeholder';
    const DRAGGING_CLASS = 'brx-common-panel--dragging';
    const DOCK_DRAG_CLASS = 'brx-common-dock--drag';
    const DRAG_ACTIVE_CLASS = 'brx-common-drag-active'; // on <html> during a panel drag
    /** On <html> during a divider resize — kills the collapse transition so the
     *  panel edge tracks the pointer instead of easing behind it. */
    const RESIZE_ACTIVE_CLASS = 'brx-common-resize-active';
    const STYLE_ID = 'brx-common-panels-style';
    /**
     * Site-scoped layout key.
     *
     * Two WordPress installs can share one browser localStorage: a subdirectory
     * Multisite (`example.com/site-a`, `example.com/site-b`) or anything else
     * proxied under one origin. Without scoping, whichever install's dock was
     * last resized/collapsed silently overwrote the other's saved layout.
     *
     * PREFERRED: the host sets `window.BRX_COMMON_PANELS_SCOPE` to a stable
     * per-install string before this script runs. Hosts generally have a
     * server-computed site identifier already (a hash of the site URL and
     * table prefix, say) which is exactly right and costs nothing to pass.
     *
     * FALLBACK, when no host scope is set: derive one from `window.location`.
     * This is a heuristic and it has a known weakness — see below.
     */
    function siteScopeSuffix(): string {
        try {
            const hostScope = (window as unknown as Record<string, unknown>)
                .BRX_COMMON_PANELS_SCOPE;
            if (typeof hostScope === 'string' && hostScope) {
                return '_' + hostScope.replace(/[^A-Za-z0-9_-]/g, '');
            }

            /*
             * Location fallback: origin plus whatever precedes /wp-admin.
             *
             * This was written for the wp-admin URL shape, where everything
             * that varies per page (post id, query args) sits AFTER /wp-admin
             * and the prefix is therefore stable per install.
             *
             * It is wrong whenever the builder runs on the FRONT END —
             * '/my-page/?builder=run' has no /wp-admin at all, so the whole
             * page path gets hashed and every page gets its OWN layout. That
             * is not theoretical: Bricks' builder is a front-end builder, so
             * this was the normal case, and a user's docks were collapsed on
             * one page and expanded on another with no way to tell why.
             *
             * Origin-only would fix that but would abandon the subdirectory
             * separation this function exists for, so the fallback keeps the
             * old behaviour and hosts that care pass a scope instead.
             *
             * Not cryptographic: a collision means two installs briefly share
             * a dock layout, not a security issue — this key holds UI state.
             */
            const path = location.pathname;
            const idx = path.indexOf('/wp-admin');
            const base = location.origin + (idx >= 0 ? path.slice(0, idx) : path);
            let hash = 0;
            for (let i = 0; i < base.length; i++) {
                hash = (hash * 31 + base.charCodeAt(i)) | 0;
            }
            return '_' + (hash >>> 0).toString(36);
        } catch {
            return '';
        }
    }
    const LS_KEY = 'brx-common-panels' + siteScopeSuffix();
    /** Pre-scoping key name, for one-time adoption in loadLayout() below. */
    const LEGACY_LS_KEY = 'brx-common-panels';

    /**
     * Find a layout saved under the OLD location-derived key.
     *
     * A host adopting `BRX_COMMON_PANELS_SCOPE` changes LS_KEY, which would
     * otherwise reset every dock to defaults on the next load. Worse for the
     * front-end-builder case being fixed here: that user has a DIFFERENT saved
     * layout per page, and there is no single correct one to carry forward.
     *
     * Picking the current page's is the least surprising choice — it is the
     * layout in front of them at the moment of the upgrade. Read-only, and
     * only consulted when the new key holds nothing.
     */
    function legacyLocationKey(): string {
        try {
            const path = location.pathname;
            const idx = path.indexOf('/wp-admin');
            const base = location.origin + (idx >= 0 ? path.slice(0, idx) : path);
            let hash = 0;
            for (let i = 0; i < base.length; i++) {
                hash = (hash * 31 + base.charCodeAt(i)) | 0;
            }
            return 'brx-common-panels_' + (hash >>> 0).toString(36);
        } catch {
            return LEGACY_LS_KEY;
        }
    }
    /** Set on the wrapper while Bricks is actively scale-to-fitting the canvas
     *  (transform:scale(h), h!==1) — see correctBricksPreviewMeasurements(). */
    const SCALED_ATTR = 'data-brx-scaled';
    const DEFAULT_HEIGHT = 300;
    const DEFAULT_MIN = 80;
    /**
     * Panels per row before wrapping to a new one (top/bottom docks only).
     *
     * Raised from 3 once panels gained their own collapse: a row of five is
     * only cramped while all five are open, and a collapsed panel now costs a
     * 30px strip rather than its full share — so the reason the cap was low
     * (four panels made every one of them too narrow to use) is answered by
     * collapsing the ones you are not using instead of by a new row.
     *
     * Still a COUNT and not a width. Wrapping by available width is the better
     * model and is not a constant change: divider-resize and cross-dock drag
     * are both built around fixed rows, and a divider landing on a wrap
     * boundary has nothing to redistribute.
     */
    const MAX_PER_ROW = 5;
    const PANEL_MIN_WIDTH = 80; // px — horizontal-resize clamp
    const PANEL_MIN_HEIGHT = 60; // px — vertical-resize clamp (side docks)
    /** Extent a self-collapsed panel keeps: just the header strip, so its
     *  expand button stays reachable. Matches the header's own min-height
     *  (24px) plus its 3px padding either side. */
    const PANEL_COLLAPSED_EXTENT = 30;
    /** Collapse/expand duration, shared by the CSS rule and the restore timeout. */
    const ALL_POSITIONS: DockPosition[] = ['top', 'bottom', 'left', 'right'];

    /** Side docks (left/right) are vertical strips: a single column of panels that
     *  stack top-to-bottom and resize VERTICALLY; the dock itself resizes WIDTH. */
    const SIDE = (p: DockPosition): boolean => p === 'left' || p === 'right';

    interface DockState {
        el: HTMLElement;
        bar: HTMLElement | null;
        chevron: HTMLElement | null;
        rowsEl: HTMLElement;    // top/bottom: vertical stack of rows; side: single column of panels
        position: DockPosition;
        height: number;         // resizable extent: HEIGHT for top/bottom, WIDTH for left/right
        collapsed: boolean;
        /** Resize is pointless right now -- see syncBarResizeAffordance(). */
        resizeLocked?: boolean;
        min: number;
        max: number;
        resizable: boolean;
    }
    interface PanelEntry {
        el: HTMLElement;
        position: DockPosition;
        // Which dock positions this panel accepts (for DnD + relocation). Undefined = all.
        allowed?: DockPosition[];
        // Per-PANEL collapse callback: every panel in a dock is notified when the
        // dock collapses/expands, and the callback travels with the panel across
        // a DnD move (it lives on the entry, not the dock).
        onCollapse?: (collapsed: boolean) => void;
        // Human label for list()/UI — the create() title (or register opts.title).
        title?: string;
        // Per-PANEL collapse (distinct from the DOCK collapse above, which
        // hides every panel in the dock at once). A collapsed panel shrinks
        // along the axis its dock lays panels out on — width in a top/bottom
        // row, height in a side dock's column — leaving only its header.
        selfCollapsed?: boolean;
        // Runtime-only. Set when accordion's "never a dock of closed strips"
        // fallback opened this panel as a STAND-IN, not because anyone chose
        // it. Never persisted — see enforceAccordion for why that matters.
        autoOpened?: boolean;
        // The panel's own expand/collapse button, kept so its arrow can be
        // re-pointed when the panel is dragged to a dock on a different axis.
        toggleEl?: HTMLElement;
        // The rotated name shown only while collapsed — see attachPanelToggle.
        tagEl?: HTMLElement;
    }

    /** Host-owned: expanding a panel collapses the others in its dock. */
    let accordionMode = false;
    /** Host-owned: collapse the dock once every panel in it is collapsed. */
    let dockAutoCollapse = false;

    const registry = new Map<string, PanelEntry>();
    const docks = new Map<DockPosition, DockState>();
    const listeners = new Set<ChangeListener>();
    const addListeners = new Set<AddListener>();
    const removeListeners = new Set<RemoveListener>();
    let seq = 0;
    let enabledPositions: DockPosition[] = ALL_POSITIONS.slice();

    /** A panel's usable positions = its allowed list (or all) ∩ globally-enabled. */
    function permittedPositions(allowed?: DockPosition[]): DockPosition[] {
        const base = allowed && allowed.length ? allowed : ALL_POSITIONS;
        return base.filter((p) => enabledPositions.includes(p));
    }

    /** Choose a valid position: keep `want` if permitted, else first permitted, else `want`. */
    function resolvePosition(want: DockPosition, allowed?: DockPosition[]): DockPosition {
        const ok = permittedPositions(allowed);
        return ok.includes(want) ? want : (ok[0] ?? want);
    }

    // ── DOM helpers ─────────────────────────────────────────────────────────
    function getWrapper(): HTMLElement | null {
        return document.getElementById(WRAPPER_ID);
    }
    function getPreview(): HTMLElement | null {
        const w = getWrapper();
        return (w?.parentElement as HTMLElement | null) || document.getElementById(PREVIEW_ID);
    }

    /** Tag the iframe wrapper's actual parent as the flex host (id-independent). */
    function ensureHost(): void {
        const preview = getPreview();
        if (preview) preview.classList.add(HOST_CLASS);
    }

    // ── Bricks native scale-to-fit compensation ─────────────────────────────
    // Bricks computes #bricks-builder-iframe-wrapper's width/height/transform as
    // ONE self-consistent set, sized to fit $_state.previewWrapperWidth/Height —
    // but those two numbers are measured off #bricks-preview's OWN box, which
    // knows nothing about our dock rows/columns eating into it. We correct them
    // to the real (dock-aware) cell size so Bricks' own scale math — and the
    // width/height it pairs with `transform: scale()` — already fits our grid
    // cell with no gap, and mirror whether it's now scaling as a `data-brx-scaled`
    // attribute the stylesheet above uses to stand down our own override.
    function getBricksGlobalProps(): Record<string, unknown> | null {
        type VueHost = HTMLElement & { __vue_app__?: { config: { globalProperties: Record<string, unknown> } } };
        const brxBody = document.querySelector('.brx-body') as VueHost | null;
        return brxBody?.__vue_app__?.config?.globalProperties ?? null;
    }

    function getBricksState(): Record<string, unknown> | null {
        const props = getBricksGlobalProps();
        return (props?.$_state as Record<string, unknown> | undefined) ?? null;
    }

    /** Live extent (width for side docks, height for top/bottom) a dock currently
     *  occupies in the grid — 0 when the dock doesn't exist (nothing registered there). */
    function dockExtent(position: DockPosition): number {
        const d = docks.get(position);
        if (!d) return 0;
        return SIDE(position) ? d.el.offsetWidth : d.el.offsetHeight;
    }

    /** Mirrors Bricks' own `Math.min(previewWrapperWidth/previewWidth, previewScaleMax)`
     *  and the `previewScaleActive && h!==1` guard it uses to decide whether to apply
     *  `transform: scale()` — lets us detect the same condition from outside Vue. */
    function isBricksScaling(state: Record<string, unknown>): boolean {
        if (!state.previewScaleActive) return false;
        const wrapperWidth = Number(state.previewWrapperWidth) || 0;
        if (wrapperWidth <= 0) return false;
        const previewWidth = Number(state.previewWidth) || 0;
        const scaleMaxRaw = Number(state.previewScaleMax);
        const scaleMax = Number.isFinite(scaleMaxRaw) ? scaleMaxRaw : 1;
        const h = Math.min(wrapperWidth / previewWidth, scaleMax);
        return h !== 1;
    }

    /**
     * Write the true (dock-aware) available width/height into Bricks' own $_state,
     * and reflect whether that now makes Bricks scale as `data-brx-scaled` on the
     * wrapper. Safe to call unconditionally — with no docks registered, dockExtent()
     * is 0 for every edge and this reduces to Bricks' own unmodified measurement.
     * Skipped while Bricks' Style Manager "Preview" owns the wrapper elsewhere.
     */
    function correctBricksPreviewMeasurements(): void {
        if (document.getElementById(PREVIEW_ID)?.classList.contains('canvas-preview-active')) return;
        const preview = getPreview();
        const wrapper = getWrapper();
        const state = getBricksState();
        if (!preview || !wrapper || !state) return;

        const width = Math.max(0, preview.offsetWidth - dockExtent('left') - dockExtent('right'));
        const height = Math.max(0, preview.offsetHeight - dockExtent('top') - dockExtent('bottom'));
        if (width > 0 && state.previewWrapperWidth !== width) state.previewWrapperWidth = width;
        if (height > 0 && state.previewWrapperHeight !== height) state.previewWrapperHeight = height;

        // NOT toggleAttribute() — that sets a presence-only attribute (empty value
        // ""), which never matches the CSS selector's [data-brx-scaled="true"].
        if (isBricksScaling(state)) wrapper.setAttribute(SCALED_ATTR, 'true');
        else wrapper.removeAttribute(SCALED_ATTR);
    }

    let correctionRaf: number | null = null;
    /** Coalesce bursts (e.g. dragging a dock's resize bar) into one correction per frame. */
    function scheduleBricksPreviewCorrection(): void {
        if (typeof requestAnimationFrame === 'undefined') { correctBricksPreviewMeasurements(); return; }
        if (correctionRaf != null) return;
        correctionRaf = requestAnimationFrame(() => {
            correctionRaf = null;
            correctBricksPreviewMeasurements();
        });
    }

    let previewResizeObserver: ResizeObserver | null = null;
    /**
     * Bricks' own ResizeObserver on #bricks-preview re-measures previewWrapperWidth/
     * Height (to the dock-unaware full box) on every outer resize, deferred via its
     * own `setTimeout(...,0)`. We observe the SAME element independently (registered
     * after Bricks, since we load later) and re-assert our correction right behind
     * it, plus a short follow-up as a safety margin — mirroring the re-apply pattern
     * preview-resize.ts already uses for breakpointActive.
     */
    function ensurePreviewResizeObserver(): void {
        if (previewResizeObserver || typeof ResizeObserver === 'undefined') return;
        const preview = getPreview();
        if (!preview) return;
        previewResizeObserver = new ResizeObserver(() => {
            setTimeout(correctBricksPreviewMeasurements, 0);
            setTimeout(correctBricksPreviewMeasurements, 50);
        });
        previewResizeObserver.observe(preview);
    }

    /**
     * Inject the single stylesheet: make the host a flex column, force the iframe
     * wrapper to fill via `!important` (beats Bricks' non-important inline height),
     * and style the dock containers + their chrome bar.
     */
    function ensureStylesheet(): void {
        ensureHost();
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = [
            // Layout host: a 3x3 grid. Top/bottom docks span the full width (rows 1/3);
            // left/right docks flank the center (column 1/3 of row 2); the iframe wrapper
            // sits in the center cell. Empty side columns collapse to 0 width, so a
            // top/bottom-only layout behaves exactly like the previous flex column.
            //
            // :not(.canvas-preview-active) — Bricks' own Style Manager "Preview" toggle
            // adds this class to #bricks-preview and teleports #bricks-builder-iframe-
            // wrapper via an inline (non-important) fixed-position/height/scale style
            // into the Style Manager popup's preview column. Our grid + height:auto
            // !important rules would otherwise stomp that inline height unconditionally,
            // collapsing the Style Manager preview to near-zero height. Excluding this
            // state means we simply don't touch layout while Bricks owns it there; normal
            // main-canvas docking is unaffected since that class is absent outside the
            // Style Manager popup.
            '#' + PREVIEW_ID + ':not(.canvas-preview-active),.' + HOST_CLASS + ':not(.canvas-preview-active){display:grid !important;grid-template-columns:auto minmax(0,1fr) auto;grid-template-rows:auto minmax(0,1fr) auto;}',
            // Grid placement + min-size reset apply ALWAYS (purely positional —
            // harmless whether or not Bricks is scaling).
            '#' + PREVIEW_ID + ':not(.canvas-preview-active) #' + WRAPPER_ID + ',.' + HOST_CLASS + ':not(.canvas-preview-active) #' + WRAPPER_ID + '{grid-column:2;grid-row:2;min-height:0 !important;min-width:0 !important;}',
            // width/margin are deliberately NON-important: Bricks sets the responsive
            // canvas width as an INLINE style (e.g. 768px), which overrides width:100%;
            // on RESET (inline width removed) width:100% fills the center cell again.
            // margin-inline:auto centers an explicit responsive width. height:auto
            // !important beats Bricks' inline height; the grid cell stretch fills it.
            // max-width:100% !important caps the wrapper to the centre cell so an
            // inline responsive width (or Bricks' full-canvas inline width) can't spill
            // it over the left/right docks. width:100% (non-important) fills the cell on
            // reset; margin-inline:auto centres an explicit (smaller) responsive width.
            //
            // :not([data-brx-scaled]) — ONLY while Bricks ISN'T actively running its own
            // transform:scale(h) compensation. Bricks computes width/height/transform/
            // marginLeft as ONE self-consistent set sized to fit $_state.previewWrapperWidth/
            // Height; correctBricksPreviewMeasurements() feeds it the TRUE (dock-aware) cell
            // size, so when it IS scaling, its own output already fits the cell with no gap —
            // forcing height:auto/width/max-width on top of that would re-clip a box Bricks
            // already sized correctly and double-apply the shrink under its transform. So we
            // step fully out of the way here and let Bricks own the box while it's scaling.
            '#' + PREVIEW_ID + ':not(.canvas-preview-active) #' + WRAPPER_ID + ':not([' + SCALED_ATTR + '="true"]),.' + HOST_CLASS + ':not(.canvas-preview-active) #' + WRAPPER_ID + ':not([' + SCALED_ATTR + '="true"]){height:auto !important;max-width:100% !important;width:100%;margin-inline:auto;}',
            // Dock placement by edge.
            '.' + DOCK_CLASS + '[data-position="top"]{grid-column:1 / -1;grid-row:1;}',
            '.' + DOCK_CLASS + '[data-position="bottom"]{grid-column:1 / -1;grid-row:3;}',
            '.' + DOCK_CLASS + '[data-position="left"]{grid-column:1;grid-row:2;}',
            '.' + DOCK_CLASS + '[data-position="right"]{grid-column:3;grid-row:2;}',
            // Dock container — top/bottom stack bar+rows vertically (default).
            // The dock carries the same surface as the panels it holds. Without it,
            // collapsing every panel leaves the freed space showing whatever is
            // BEHIND the dock — the panels shrink to 30px strips but the dock keeps
            // its extent, so the remainder of the row was a bare rectangle of the
            // page underneath.
            '.' + DOCK_CLASS + '{position:relative;display:flex;flex-direction:column;min-height:0;min-width:0;box-sizing:border-box;background:var(--builder-bg,#1e1e1e);}',
            '.' + DOCK_CLASS + '[data-collapsed="true"]{height:auto !important;}',
            '.' + DOCK_CLASS + ':empty{display:none;}',
            // ── Side docks (left/right): a vertical strip — flex ROW so the chrome bar
            //    sits on the inner (iframe-facing) edge and a single column of panels
            //    fills the height. The rows container width = the dock's resizable width. ──
            '.' + DOCK_CLASS + '[data-position="left"],.' + DOCK_CLASS + '[data-position="right"]{flex-direction:row;height:100%;min-width:0;}',
            '.' + DOCK_CLASS + '[data-position="left"]>.' + ROWS_CLASS + ',.' + DOCK_CLASS + '[data-position="right"]>.' + ROWS_CLASS + '{flex:1 1 auto;height:100%;min-height:0;}',
            '.' + DOCK_CLASS + '[data-position="left"]>.' + BAR_CLASS + ',.' + DOCK_CLASS + '[data-position="right"]>.' + BAR_CLASS + '{height:auto;width:10px;cursor:ew-resize;}',
            // Single-column panels in a side dock: stack vertically, resize vertically.
            '.' + DOCK_CLASS + '[data-position="left"] [data-brx-panel],.' + DOCK_CLASS + '[data-position="right"] [data-brx-panel]{flex:1 1 0;min-height:' + PANEL_MIN_HEIGHT + 'px;min-width:0;overflow:hidden;}',
            // Horizontal divider variant (between vertically-stacked side-dock panels).
            '.' + DIVIDER_CLASS + '--h{flex:0 0 4px !important;width:auto !important;height:4px !important;cursor:ns-resize !important;}',
            // Side-dock drop placeholder is a horizontal strip (min-height, not -width).
            '.' + DOCK_CLASS + '[data-position="left"] .' + PLACEHOLDER_CLASS + ',.' + DOCK_CLASS + '[data-position="right"] .' + PLACEHOLDER_CLASS + '{min-width:0;min-height:' + PANEL_MIN_HEIGHT + 'px;}',
            // Rows container: vertical stack — each row holds up to MAX_PER_ROW
            // panels side by side; a 4th panel wraps to a new row beneath. The dock
            // height is content-driven (it grows taller as rows are added).
            '.' + ROWS_CLASS + '{flex:0 0 auto;min-width:0;display:flex;flex-direction:column;}',
            '.' + ROW_CLASS + '{flex:0 0 auto;min-height:0;min-width:0;display:flex;flex-direction:row;flex-wrap:nowrap;}',
            '.' + ROW_CLASS + '+.' + ROW_CLASS + '{border-top:1px solid var(--builder-border,#3a3a3a);}',
            '.' + ROW_CLASS + '>[data-brx-panel]{flex:1 1 0;min-width:' + PANEL_MIN_WIDTH + 'px;min-height:0;overflow:hidden;}',
            // Collapsed → hide the rows, leaving just the chrome bar.
            '.' + DOCK_CLASS + '[data-collapsed="true"]>.' + ROWS_CLASS + '{display:none;}',
            // While dragging, every dock shows a drop area; an empty dock's rows get
            // a dashed drop-zone hint so a panel can be dropped into it.
            '.' + DOCK_CLASS + '.' + DOCK_DRAG_CLASS + ' .' + ROWS_CLASS + '{min-height:46px;}',
            '.' + DOCK_CLASS + '.' + DOCK_DRAG_CLASS + ' .' + ROWS_CLASS + ':empty{margin:4px;border:2px dashed var(--builder-color-accent,#3b82f6);background:rgba(59,130,246,.07);border-radius:3px;}',
            // Side docks need a WIDTH drop zone while dragging (an empty one is 0‑wide).
            // min-width overrides the inline width:0 of an empty dock without resizing a
            // populated one (whose extent width is already > 46).
            '.' + DOCK_CLASS + '[data-position="left"].' + DOCK_DRAG_CLASS + '>.' + ROWS_CLASS + ',.' + DOCK_CLASS + '[data-position="right"].' + DOCK_DRAG_CLASS + '>.' + ROWS_CLASS + '{min-width:46px;}',
            // Vertical divider between adjacent panels — drag to resize horizontally.
            '.' + DIVIDER_CLASS + '{flex:0 0 4px;align-self:stretch;cursor:ew-resize;background:var(--builder-border,#3a3a3a);touch-action:none;}',
            // A divider resizes the PAIR either side of it. If either is a
            // collapsed strip -- a fixed basis -- there is nothing to drag, so
            // the handle goes rather than sitting there inert. See
            // syncDividerAffordance().
            '.' + DIVIDER_CLASS + '[data-brx-fixed="true"]{display:none;}',
            // The hover colour of a panel handle is its OWN variable, so a host can keep it apart from the colour of the viewport handle
            // (both used the builder accent and read as the same control).
            '.' + DIVIDER_CLASS + ':hover{background:var(--brx-common-handle-hover,var(--builder-color-accent,#3b82f6));}',
            // Chrome bar on the iframe-facing edge: the WHOLE bar toggles collapse
            // (click) and resizes (drag); a centered light chevron indicates state.
            '.' + BAR_CLASS + '{flex:0 0 auto;display:flex;align-items:center;justify-content:center;height:10px;background:#3b3b3b;cursor:ns-resize;touch-action:none;user-select:none;transition:background .1s ease;}',
            // Locked: the bar still toggles the dock, but advertises no resize.
            '.' + BAR_CLASS + '[data-brx-fixed="true"]{cursor:pointer;}',
            '.' + BAR_CLASS + ':hover{background:var(--brx-common-handle-hover,var(--builder-color-accent,#3b82f6));}',
            '.' + DOCK_CLASS + '[data-collapsed="true"]>.' + BAR_CLASS + '{cursor:pointer;}',
            '.' + CHEVRON_CLASS + '{pointer-events:none;color:#cfcfcf;font:600 8px/1 system-ui,sans-serif;opacity:.85;}',
            '.' + BAR_CLASS + ':hover .' + CHEVRON_CLASS + '{opacity:1;color:var(--brx-common-handle-hover-text,#cfcfcf);}',
            // Handle tooltip: in <body>, above Bricks' own toolbar (10004) and every dock.
            '.brx-common-tip{position:fixed;left:0;top:0;z-index:10006;pointer-events:none;padding:4px 8px;border-radius:4px;font:500 12px/1.3 system-ui,sans-serif;white-space:nowrap;background:var(--brx-common-tip-bg,#14171a);color:var(--brx-common-tip-fg,#f1f3f5);box-shadow:0 2px 8px rgba(0,0,0,.35);opacity:0;transition:opacity .12s ease;}',
            '.brx-common-tip[data-show="true"]{opacity:1;}',
            // ── Panel template (create()) — consistent header+body, Bricks builder colours, tight padding ──
            '.' + PANEL_CLASS + '{display:flex;flex-direction:column;height:100%;min-height:0;background:var(--builder-bg,#1e1e1e);color:var(--builder-color,#e0e0e0);font-family:inherit;font-size:12px;box-sizing:border-box;}',
            '.' + PANEL_CLASS + ' *{box-sizing:border-box;}',
            // Header/footer use --builder-bg-2/--builder-color (Bricks' own light/dark-
            // mode-reactive tokens, redefined under [data-builder-mode=light]) rather than
            // the fixed --bricks-bg-dark brand token, so the strip follows Bricks Builder's
            // own light/dark toggle instead of staying permanently dark.
            '.' + PANEL_HEADER_CLASS + ',.' + PANEL_FOOTER_CLASS + '{flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:3px 8px;min-height:24px;background:var(--builder-bg-2,#18191d);color:var(--builder-color,#e6e9ee);}',
            // The whole header is a drag handle → grab cursor (interactive children keep theirs).
            '.' + PANEL_HEADER_CLASS + '{border-bottom:1px solid var(--builder-border,#2f3136);cursor:grab;}',
            '.' + PANEL_HEADER_CLASS + ' button,.' + PANEL_HEADER_CLASS + ' a,.' + PANEL_HEADER_CLASS + ' input,.' + PANEL_HEADER_CLASS + ' select,.' + PANEL_HEADER_CLASS + ' textarea{cursor:auto;}',
            '.' + PANEL_FOOTER_CLASS + '{border-top:1px solid var(--builder-border,#2f3136);}',
            '.' + PANEL_TITLE_CLASS + '{font-weight:600;white-space:nowrap;}',
            // Collapsed name tag. Hidden while the panel is open (the toggle's
            // tooltip carries the name there) and revealed along the collapsed
            // strip. Absolutely positioned rather than laid out in the flex
            // column: the strip is only 30px on its short axis, so competing
            // with the header for flex space leaves the tag a few pixels tall.
            // Offset by 34px to clear the toggle button in either orientation.
            '.' + PANEL_TAG_CLASS + '{display:none;}',
            '.' + PANEL_SELF_COLLAPSED_CLASS + '>.' + PANEL_TAG_CLASS + '{display:flex;align-items:center;position:absolute;overflow:hidden;font:600 11px/1 system-ui,sans-serif;letter-spacing:.02em;color:var(--builder-color,#e6e9ee);opacity:.75;white-space:nowrap;pointer-events:none;user-select:none;}',
            // Top/bottom dock: the strip is a narrow COLUMN, so the name runs
            // down it. writing-mode rather than a rotate() transform, so the
            // box sizes to the rotated text instead of overflowing its own.
            '.' + PANEL_SELF_COLLAPSED_CLASS + '>.' + PANEL_TAG_CLASS + '[data-brx-axis="vertical"]{writing-mode:vertical-rl;text-orientation:mixed;top:34px;bottom:4px;left:0;right:0;justify-content:flex-start;}',
            // Side dock: the strip is a short full-width ROW, so it reads flat.
            '.' + PANEL_SELF_COLLAPSED_CLASS + '>.' + PANEL_TAG_CLASS + '[data-brx-axis="horizontal"]{left:34px;right:4px;top:0;bottom:0;line-height:' + PANEL_COLLAPSED_EXTENT + 'px;}',
            // Per-panel expand/collapse button, far left of the header — the slot
            // the old drag grip occupied. The grip is gone: the whole header has
            // always been the drag handle, so it was decoration competing for the
            // most reachable corner of the panel.
            // A resting background so the arrow reads as a control rather than
            // punctuation in the header, and Bricks' own accent on hover. The
            // accent token is right HERE (unlike our plugin's own buttons, which
            // follow the Settings theme): this is dock chrome for the builder, and
            // the package ships standalone with no knowledge of any consumer's
            // theme — so it matches Bricks, with a literal fallback for a document
            // where the builder's variables are not defined.
            // align-self:flex-start, not the header's own centring: a consumer whose
            // header wraps to two rows (the CSS Panel's does below 1100px) would
            // otherwise centre this button against the FULL two-row height, lining it
            // up with neither row and pushing it outside a collapsed panel's visible
            // strip. Same misalignment that afflicted the old drag grip.
            '.' + PANEL_TOGGLE_CLASS + '{flex:0 0 auto;align-self:flex-start;display:flex;align-items:center;justify-content:center;width:16px;height:16px;padding:0;border:0;border-radius:3px;background:var(--builder-bg-3,rgba(255,255,255,.10));color:inherit;opacity:.85;font:600 15px/1 system-ui,sans-serif;cursor:pointer;user-select:none;transition:color .12s ease-out,background-color .12s ease-out,opacity .12s ease-out;}',
            '.' + PANEL_TOGGLE_CLASS + ':hover{opacity:1;color:var(--builder-color-accent,#ffd43b);background:var(--builder-bg-3,rgba(255,255,255,.18));}',
            '.' + PANEL_TOGGLE_CLASS + ':focus-visible{outline:1px solid var(--builder-color-accent,#ffd43b);outline-offset:1px;}',
            // A bespoke panel with no header of its own still gets a toggle; it is
            // pinned to the panel's top-left instead of sitting in a header row.
            '.' + PANEL_TOGGLE_CLASS + '--floating{position:absolute;top:4px;left:4px;z-index:2;background:var(--builder-bg-2,#18191d);}',
            // ── Per-panel collapse ────────────────────────────────────────────
            // The panel keeps only its header strip. Body and footer go, and the
            // root gets `position:relative` so a floating toggle has something to
            // anchor to.
            '[data-brx-panel]{position:relative;}',
            '.' + PANEL_SELF_COLLAPSED_CLASS + '>.' + PANEL_BODY_CLASS + ',.' + PANEL_SELF_COLLAPSED_CLASS + '>.' + PANEL_FOOTER_CLASS + '{display:none !important;}',
            // Collapsed in a top/bottom dock the panel is a NARROW VERTICAL strip,
            // so everything in the header except the toggle would overflow it —
            // the title, the close button, any bespoke controls. Side docks
            // collapse to a full-width strip instead, where the header still fits,
            // so their contents deliberately stay visible.
            '.' + DOCK_CLASS + '[data-position="top"] .' + PANEL_SELF_COLLAPSED_CLASS + '>.' + PANEL_HEADER_CLASS + '>*:not(.' + PANEL_TOGGLE_CLASS + '),.' + DOCK_CLASS + '[data-position="bottom"] .' + PANEL_SELF_COLLAPSED_CLASS + '>.' + PANEL_HEADER_CLASS + '>*:not(.' + PANEL_TOGGLE_CLASS + '){display:none !important;}',
            '.' + DOCK_CLASS + '[data-position="top"] .' + PANEL_SELF_COLLAPSED_CLASS + '>.' + PANEL_HEADER_CLASS + ',.' + DOCK_CLASS + '[data-position="bottom"] .' + PANEL_SELF_COLLAPSED_CLASS + '>.' + PANEL_HEADER_CLASS + '{padding-inline:2px;justify-content:center;}',
            // A collapsed panel must be allowed BELOW the resize clamps, which are
            // there to stop a drag shrinking a panel into uselessness — a
            // deliberate collapse is not that.
            '.' + PANEL_SELF_COLLAPSED_CLASS + '{min-width:0 !important;min-height:0 !important;}',
            /*
             * A collapsed panel is a clickable strip, so it is tinted to read as
             * one -- a MUTED wash of Bricks' own accent at rest, the full accent
             * on hover.
             *
             * color-mix against the panel background rather than `transparent`:
             * mixing to transparent leaves the strip translucent, so whatever
             * sits behind the dock bleeds through and the tint changes with it.
             *
             * The hover TEXT colour is --builder-color-accent-inverse, not a
             * hardcoded dark. Bricks' accent is yellow, where the usual
             * light-on-accent answer is unreadable; Bricks already solved that
             * pairing and this reuses its answer, so a re-themed builder stays
             * legible. The tag inherits, so the rotated name flips with it.
             */
            /*
             * Border + margin replace the divider that used to separate these.
             * With the dividers hidden beside a collapsed panel (0.28.0) the
             * strips met flush and read as one block, so a neighbour was only
             * findable by its label.
             *
             * margin is axis-agnostic on purpose -- 1px on every side gives 2px
             * between two adjacent strips whichever way the dock lays them out,
             * so it needs no top/bottom-vs-side branch. The border is absorbed
             * by the fixed strip extent rather than widening it, because panels
             * are already box-sizing:border-box.
             */
            '.' + PANEL_SELF_COLLAPSED_CLASS + '{background:color-mix(in srgb,var(--builder-color-accent,#ffd64f) 12%,var(--builder-bg-2,#22262b)) !important;border:1px solid var(--builder-border,#3a3a3a);margin:1px;cursor:grab;transition:background .12s ease,color .12s ease,border-color .12s ease;}',
            '.' + PANEL_SELF_COLLAPSED_CLASS + ':hover{border-color:var(--builder-color-accent,#ffd64f);}',
            '.' + PANEL_SELF_COLLAPSED_CLASS + ':hover{background:var(--builder-color-accent,#ffd64f) !important;color:var(--builder-color-accent-inverse,#1a1c20) !important;}',
            '.' + PANEL_SELF_COLLAPSED_CLASS + ':hover>.' + PANEL_TAG_CLASS + '{color:inherit;opacity:1;}',
            '.' + PANEL_SELF_COLLAPSED_CLASS + ':hover .' + PANEL_HEADER_CLASS + '{background:transparent;color:inherit;}',
            /*
             * NO transition on the panel extent -- collapse and expand are
             * INSTANT.
             *
             * There was a flex-basis ease-out here, and the machinery to make it
             * run was substantial: measure the current extent, apply the
             * destination to measure the target, snap back, force a reflow, then
             * transition between the two numbers, then hand the panel back to the
             * flex algorithm on transitionend with a timeout fallback for the
             * case where the transition never starts. Every step of that existed
             * to work around flex-grow being un-animatable when the item is the
             * only one growing.
             *
             * It read as clunky rather than smooth -- a dock reflows its whole
             * row around the animating panel, so the movement was never just the
             * one element -- and none of the above is needed to arrive at the
             * same final layout. The colour tint on the collapsed strip keeps its
             * own short transition; that one is a hover affordance, not a layout
             * change.
             */
            // While dragging, the original panel is temporarily removed from flow
            // so BOTH docks reflow live (source redistributes/empties, target opens
            // a slot). A placeholder shows where it will land.
            '.' + DRAGGING_CLASS + '{display:none !important;}',
            // While a panel drag is in progress, kill text selection everywhere (so the
            // pointer sweeping across the page — including the preview iframe — doesn't
            // paint a blue selection) and make the iframe ignore the pointer entirely
            // (drop targeting is coordinate-based, so this costs nothing).
            '.' + DRAG_ACTIVE_CLASS + ',.' + DRAG_ACTIVE_CLASS + ' *{user-select:none !important;-webkit-user-select:none !important;}',
            '.' + DRAG_ACTIVE_CLASS + ' #' + WRAPPER_ID + '{pointer-events:none !important;}',
            '.' + PLACEHOLDER_CLASS + '{flex:1 1 0;min-width:' + PANEL_MIN_WIDTH + 'px;align-self:stretch;box-sizing:border-box;border:2px dashed var(--builder-color-accent,#3b82f6);background:rgba(59,130,246,.10);border-radius:2px;pointer-events:none;}',
            // Ghost that follows the cursor.
            '.' + GHOST_CLASS + '{position:fixed;left:0;top:0;z-index:2147483646;pointer-events:none;white-space:nowrap;padding:4px 10px;border-radius:3px;font:600 12px/1 system-ui,sans-serif;background:var(--builder-bg-2,#18191d);color:var(--builder-color,#e6e9ee);border:1px solid var(--builder-color-accent,#3b82f6);box-shadow:0 6px 18px rgba(0,0,0,.45);opacity:.92;}',
            // Close (✕) button — pushed to the top-right of the header.
            '.' + PANEL_CLOSE_CLASS + '{margin-left:auto;flex:0 0 auto;display:flex;align-items:center;justify-content:center;width:18px;height:18px;padding:0;border:0;background:transparent;color:inherit;cursor:pointer;font:600 12px/1 system-ui,sans-serif;opacity:.7;}',
            '.' + PANEL_CLOSE_CLASS + ':hover{opacity:1;}',
            '.' + PANEL_BODY_CLASS + '{flex:1 1 auto;min-height:0;overflow:auto;padding:6px 8px;}',
            '.' + PANEL_BODY_CLASS + '--flush{padding:0;}',
            // Narrow scrollbars matching the Bricks builder UI (accent thumb on bg-3
            // track) — applied to the panel AND every descendant, so nested scroll
            // areas (grids, editors) get the same slim scrollbar.
            '.' + PANEL_CLASS + ',.' + PANEL_CLASS + ' *{scrollbar-width:thin;scrollbar-color:var(--builder-color-accent,#3b82f6) var(--builder-bg-3,#2a2a2a);}',
            '.' + PANEL_CLASS + ' ::-webkit-scrollbar,.' + PANEL_CLASS + '::-webkit-scrollbar{width:6px;height:6px;}',
            '.' + PANEL_CLASS + ' ::-webkit-scrollbar-track,.' + PANEL_CLASS + '::-webkit-scrollbar-track{background-color:var(--builder-bg-3,#2a2a2a);}',
            '.' + PANEL_CLASS + ' ::-webkit-scrollbar-thumb,.' + PANEL_CLASS + '::-webkit-scrollbar-thumb{background-color:var(--builder-color-accent,#3b82f6);border-radius:3px;}',
        ].join('');
        (document.head || document.documentElement).appendChild(style);
        ensurePreviewResizeObserver();
        correctBricksPreviewMeasurements();
    }

    // ── Persistence ─────────────────────────────────────────────────────────
    interface DockPersist {
        height?: number;
        collapsed?: boolean;
    }
    interface PanelPersist {
        position: DockPosition;
        order?: number;  // index within the dock (for reorder + DnD)
        width?: number;  // flex-grow weight (divider position); absent = equal
        hidden?: boolean; // show/hide state (Panels manager); absent = visible (Show)
        // Per-panel collapse. Deliberately separate from `width`: collapsing
        // must never overwrite the remembered expanded weight, or expanding
        // again would restore the collapsed size.
        selfCollapsed?: boolean;
    }
    interface Persisted {
        panels: Record<string, PanelPersist>;
        docks: Partial<Record<DockPosition, DockPersist>>;
    }
    function loadLayout(): Persisted {
        try {
            /*
             * One-time adoption of the pre-scoping key so upgrading to a
             * scoped LS_KEY doesn't reset every existing install's dock
             * layout back to defaults. Left in place afterwards — another
             * install sharing this origin may still be reading it. The next
             * WRITE (persistPanel/persistDock) always targets the scoped
             * key, so this only ever fires until the first save.
             */
            const raw = localStorage.getItem(LS_KEY)
                ?? localStorage.getItem(legacyLocationKey())
                ?? localStorage.getItem(LEGACY_LS_KEY);
            const parsed = raw ? JSON.parse(raw) : null;
            return {
                panels: parsed?.panels && typeof parsed.panels === 'object' ? parsed.panels : {},
                docks: parsed?.docks && typeof parsed.docks === 'object' ? parsed.docks : {},
            };
        } catch {
            return { panels: {}, docks: {} };
        }
    }
    function persistPanel(id: string, patch: Partial<PanelPersist>): void {
        try {
            const m = loadLayout();
            m.panels[id] = { ...(m.panels[id] || { position: 'bottom' }), ...patch };
            localStorage.setItem(LS_KEY, JSON.stringify(m));
        } catch {
            /* localStorage unavailable — layout just won't persist. */
        }
    }
    /** Persist position + order + width for every (id'd) panel currently in a dock. */
    function saveDockLayout(dock: DockState): void {
        rowPanels(dock).forEach((el, i) => {
            const id = el.dataset.brxId;
            if (!id) return;
            const w = el.dataset.brxWidth ? parseFloat(el.dataset.brxWidth) : undefined;
            persistPanel(id, { position: dock.position, order: i, width: w });
        });
    }
    function persistDock(position: DockPosition, patch: DockPersist): void {
        try {
            const m = loadLayout();
            m.docks[position] = { ...(m.docks[position] || {}), ...patch };
            localStorage.setItem(LS_KEY, JSON.stringify(m));
        } catch {
            /* ignore */
        }
    }

    // ── Dock chrome ─────────────────────────────────────────────────────────
    function chevronChar(position: DockPosition, collapsed: boolean): string {
        // The chevron points "the way the panel opens": toward the iframe when
        // collapsed (to expand), away from it when expanded (to collapse).
        if (position === 'left') return collapsed ? '▸' : '◂';
        if (position === 'right') return collapsed ? '◂' : '▸';
        if (position === 'bottom') return collapsed ? '▴' : '▾';
        return collapsed ? '▾' : '▴';
    }

    function updateChevron(state: DockState): void {
        if (state.chevron) state.chevron.textContent = chevronChar(state.position, state.collapsed);
    }

    // ── Panel rows (up to MAX_PER_ROW per row, wrap to a new row) ───────────
    /** Which dock contains an element (row/divider/panel). */
    function dockForEl(el: HTMLElement): DockState | undefined {
        let found: DockState | undefined;
        docks.forEach((d) => { if (d.el.contains(el)) found = d; });
        return found;
    }

    /** Panels in a single row element (excludes dividers). */
    function panelsIn(rowEl: HTMLElement): HTMLElement[] {
        return Array.prototype.filter.call(rowEl.children, (c: Element) => c.hasAttribute('data-brx-panel')) as HTMLElement[];
    }

    /** ALL registered panels in a dock, across every row (+ parked hidden), flat DOM order. */
    function rowPanels(dock: DockState): HTMLElement[] {
        return Array.prototype.slice.call(dock.rowsEl.querySelectorAll('[data-brx-panel]')) as HTMLElement[];
    }

    /** Visible panels (a per-panel hide sets display:none) across the dock, flat. */
    function visibleRowPanels(dock: DockState): HTMLElement[] {
        return rowPanels(dock).filter((p) => p.style.display !== 'none');
    }

    /** Visible panels sorted by persisted order — the flat order that chunks into rows. */
    function orderedVisiblePanels(dock: DockState): HTMLElement[] {
        const persisted = loadLayout().panels;
        return visibleRowPanels(dock).sort((a, b) => {
            const oa = persisted[a.dataset.brxId || '']?.order ?? Number.MAX_SAFE_INTEGER;
            const ob = persisted[b.dataset.brxId || '']?.order ?? Number.MAX_SAFE_INTEGER;
            return oa - ob;
        });
    }

    /** Apply the dock's resizable extent: per-row HEIGHT for top/bottom; the rows
     *  container WIDTH (the whole dock's width) for left/right. */
    function applyRowHeights(dock: DockState): void {
        if (SIDE(dock.position)) {
            // Width = the extent only while there are panels; an EMPTY side dock
            // shrinks to 0 so the dock collapses to just its (10px) bar.
            dock.rowsEl.style.width = visibleRowPanels(dock).length ? dock.height + 'px' : '0px';
            return;
        }
        Array.prototype.slice.call(dock.rowsEl.querySelectorAll('.' + ROW_CLASS))
            .forEach((r: Element) => { (r as HTMLElement).style.height = dock.height + 'px'; });
    }

    /**
     * Rebuild the dock's rows from a flat list of SLOTS (visible panels, plus an
     * optional drag placeholder) — chunked into rows of MAX_PER_ROW. Each panel
     * gets its grow weight (or an equal weight when `equal`), a divider between
     * adjacent panels, and the shared per-row height. Hidden panels are parked
     * (display:none) directly in rowsEl, outside any row.
     */
    /** Is this panel element individually collapsed? */
    function isSelfCollapsed(el: HTMLElement): boolean {
        const id = el.dataset.brxId;
        return !!(id && registry.get(id)?.selfCollapsed);
    }

    /**
     * The flex declaration for one panel slot.
     *
     * Expanded, a panel is weighted (`<w> 1 0`) and shares the dock with its
     * siblings. Collapsed, it becomes a fixed strip that neither grows nor
     * shrinks, so the panels beside it absorb the freed space. The weight itself
     * is untouched — that is what "remembers" the expanded size.
     */
    function panelFlex(slot: HTMLElement, equal: boolean): string {
        if (isSelfCollapsed(slot)) return '0 0 ' + PANEL_COLLAPSED_EXTENT + 'px';
        return (equal ? '1' : (slot.dataset.brxWidth || '1')) + ' 1 0';
    }

    /**
     * The arrow a panel's toggle shows, which depends on BOTH the dock's axis and
     * the panel's state:
     *
     *  - top/bottom docks lay panels out in a ROW, so a panel collapses
     *    horizontally: ◂ to collapse (it shrinks leftward), ▸ to expand.
     *  - left/right docks stack panels in a COLUMN, so a panel collapses
     *    vertically: ▴ to collapse, ▾ to expand.
     */
    function panelToggleChar(position: DockPosition, collapsed: boolean): string {
        if (SIDE(position)) return collapsed ? '▾' : '▴';
        return collapsed ? '▸' : '◂';
    }


    // ── Handle labels + body-ported tooltip ─────────────────────────────────
    const labels: BrxCommonLabels = {
        dragResizeClickCollapse: 'Drag to resize, click to collapse',
        clickCollapse: 'Click to collapse',
        clickExpand: 'Click to expand',
        dragResizePanels: 'Drag to resize panels',
    };
    function setLabels(next: Partial<BrxCommonLabels>): void {
        (Object.keys(next) as Array<keyof BrxCommonLabels>).forEach((k) => {
            const v = next[k];
            if (typeof v === 'string' && v !== '') labels[k] = v;
        });
    }

    /** The side a dock's own handles open their tooltip on: toward the content, never toward the screen edge. */
    function tipSideFor(position: DockPosition): BrxTipSide {
        return position === 'left' ? 'right' : position === 'right' ? 'left' : position === 'top' ? 'bottom' : 'top';
    }

    let tipEl: HTMLElement | null = null;
    function tipNode(): HTMLElement {
        if (tipEl && tipEl.isConnected) return tipEl;
        const t = document.createElement('div');
        t.className = 'brx-common-tip';
        t.setAttribute('role', 'tooltip');
        document.body.appendChild(t);
        tipEl = t;
        return t;
    }

    function attachTip(el: HTMLElement, text: string | (() => string), side: BrxTipSide | (() => BrxTipSide)): () => void {
        const GAP = 8;
        const EDGE = 6;
        const sideOf = (): BrxTipSide => (typeof side === 'function' ? side() : side);
        const textOf = (): string => (typeof text === 'function' ? text() : text);
        let shown = false;
        const place = (e: PointerEvent | null): void => {
            const t = tipNode();
            const s = sideOf();
            const r = el.getBoundingClientRect();
            const tw = t.offsetWidth;
            const th = t.offsetHeight;
            const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(v, Math.max(lo, hi)));
            let x: number;
            let y: number;
            if (s === 'left' || s === 'right') {
                // A beside-the-handle tooltip follows the pointer along the handle (a handle can be hundreds of px tall).
                const py = e ? e.clientY : r.top + r.height / 2;
                y = clamp(py - th / 2, EDGE, window.innerHeight - th - EDGE);
                x = s === 'right' ? r.right + GAP : r.left - GAP - tw;
            } else {
                const px = e ? e.clientX : r.left + r.width / 2;
                x = clamp(px - tw / 2, EDGE, window.innerWidth - tw - EDGE);
                y = s === 'bottom' ? r.bottom + GAP : r.top - GAP - th;
            }
            t.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
        };
        const onEnter = (e: PointerEvent): void => {
            if (e.pointerType === 'touch') return;
            const label = textOf();
            if (!label || !el.isConnected) return;
            const t = tipNode();
            t.textContent = label;
            shown = true;
            place(e);
            t.setAttribute('data-show', 'true');
        };
        const onMove = (e: PointerEvent): void => { if (shown) place(e); };
        const hide = (): void => {
            shown = false;
            if (tipEl) tipEl.removeAttribute('data-show');
        };
        el.addEventListener('pointerenter', onEnter);
        el.addEventListener('pointermove', onMove);
        el.addEventListener('pointerleave', hide);
        el.addEventListener('pointerdown', hide); // a press is a drag or a click: the tooltip has done its job
        return (): void => {
            hide();
            el.removeEventListener('pointerenter', onEnter);
            el.removeEventListener('pointermove', onMove);
            el.removeEventListener('pointerleave', hide);
            el.removeEventListener('pointerdown', hide);
        };
    }

    /**
     * Does this page style `[data-balloon]`, i.e. will the tooltip actually
     * render?
     *
     * Bricks Builder ships the CSS, so inside the builder it does. A
     * standalone consumer of this package probably does not, and would get no
     * tooltip at all if we relied on it alone — hence the native `title`
     * fallback, but ONLY where the styled one is absent. Setting both shows
     * two tooltips stacked on one hover, which is what prompted this.
     *
     * Memoised: the answer cannot change without a stylesheet load, and this
     * runs on every toggle sync. Cross-origin sheets throw on `cssRules` and
     * are skipped.
     */
    let balloonStyled: boolean | null = null;
    function hasBalloonStyles(): boolean {
        if (balloonStyled !== null) return balloonStyled;
        balloonStyled = false;
        const sheets = document.styleSheets;
        for (let i = 0; i < sheets.length && !balloonStyled; i++) {
            let rules: CSSRuleList;
            try {
                rules = sheets[i].cssRules;
            } catch {
                continue; // cross-origin
            }
            for (let j = 0; j < rules.length; j++) {
                const sel = (rules[j] as CSSStyleRule).selectorText;
                if (sel && sel.indexOf('data-balloon') !== -1) {
                    balloonStyled = true;
                    break;
                }
            }
        }
        return balloonStyled;
    }

    /** Re-point a panel's toggle arrow + label for its current dock and state. */
    function syncPanelToggle(entry: PanelEntry, id?: string): void {
        const btn = entry.toggleEl;
        if (!btn) return;
        const collapsed = !!entry.selfCollapsed;
        btn.textContent = panelToggleChar(entry.position, collapsed);

        /*
         * The TOOLTIP names the panel; the ARIA label states the action.
         *
         * With the header's visible title gone, the tooltip is where a panel's
         * name lives while it is open — so it says "Generated HTML", not
         * "Collapse panel", which the arrow already conveys. Assistive tech
         * still gets the verb, plus aria-expanded.
         */
        const name = entry.title || (id ? panelTitle(entry, id) : '');
        const action = collapsed ? 'Expand' : 'Collapse';

        /*
         * BOTH tooltip mechanisms, deliberately.
         *
         * `title` is the native one — always available, never clipped by an
         * ancestor's overflow, but on a ~1s delay that makes it easy to miss
         * (reported as "no visible tooltip"). `data-balloon` is instant and
         * styled, and Bricks Builder already ships the CSS for it; where that
         * CSS is absent the attributes are simply inert, so a standalone
         * consumer still gets the native one.
         *
         * `bottom-left` pins the tooltip's LEFT edge to the button and grows
         * RIGHTWARD — into the panel, not off its left edge. That matters
         * because a panel clips its own overflow, so a tooltip growing the
         * other way would be cut off.
         */
        // Exactly ONE tooltip mechanism, never both.
        const styled = hasBalloonStyles();
        if (name && !collapsed && styled) {
            btn.setAttribute('data-balloon', name);
            btn.setAttribute('data-balloon-pos', 'bottom-left');
            btn.removeAttribute('title');
        } else {
            btn.removeAttribute('data-balloon');
            btn.removeAttribute('data-balloon-pos');
            // Collapsed, the tag alongside already shows the name and the strip
            // is too narrow for a tooltip anyway — so a title would only be
            // noise. Keep it solely as the unstyled-host fallback.
            if (!styled && name && !collapsed) {
                btn.setAttribute('title', name);
            } else {
                btn.removeAttribute('title');
            }
        }
        btn.setAttribute('aria-label', name ? action + ' ' + name : action + ' panel');
        btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');

        // The collapsed tag shows the same name, rotated along the strip.
        if (entry.tagEl) {
            entry.tagEl.textContent = name;
            entry.tagEl.dataset.brxAxis = SIDE(entry.position) ? 'horizontal' : 'vertical';
        }
    }

    function layoutDockSlots(dock: DockState, slots: HTMLElement[], equal = false): void {
        const hidden = rowPanels(dock).filter((p) => p.style.display === 'none');
        dock.rowsEl.textContent = ''; // detach rows/dividers (slot refs are held)
        if (SIDE(dock.position)) {
            // Single column: panels stack vertically with horizontal dividers between
            // them; each panel's weight applies to HEIGHT. The dock's WIDTH = extent
            // while it has panels, else 0 (so an empty dock collapses to its bar — a
            // drag drop-zone min-width is provided by CSS while dragging).
            const hasPanels = slots.some((s) => s.hasAttribute('data-brx-panel'));
            dock.rowsEl.style.width = hasPanels ? dock.height + 'px' : '0px';
            slots.forEach((slot, i) => {
                if (slot.hasAttribute('data-brx-panel')) {
                    slot.style.flex = panelFlex(slot, equal);
                }
                if (i > 0) dock.rowsEl.appendChild(createDivider(true, dock.position));
                dock.rowsEl.appendChild(slot);
            });
            hidden.forEach((p) => dock.rowsEl.appendChild(p));
            return;
        }
        for (let i = 0; i < slots.length; i += MAX_PER_ROW) {
            const rowEl = document.createElement('div');
            rowEl.className = ROW_CLASS;
            rowEl.style.height = dock.height + 'px';
            const group = slots.slice(i, i + MAX_PER_ROW);
            group.forEach((slot) => {
                if (slot.hasAttribute('data-brx-panel')) {
                    slot.style.flex = panelFlex(slot, equal);
                } // a placeholder keeps its CSS flex
                rowEl.appendChild(slot);
            });
            for (let j = 0; j < group.length - 1; j++) {
                rowEl.insertBefore(createDivider(false, dock.position), group[j + 1]);
            }
            dock.rowsEl.appendChild(rowEl);
        }
        hidden.forEach((p) => dock.rowsEl.appendChild(p)); // parked, not in a row
    }

    /** Repack the dock into rows from its current visible panels (persisted order). */
    function repackRows(dock: DockState): void {
        layoutDockSlots(dock, orderedVisiblePanels(dock));
    }

    /** A draggable divider that resizes the two panels it sits between. `vertical`
     *  (side docks) resizes their HEIGHTS via clientY; otherwise widths via clientX. */
    function createDivider(vertical = false, position: DockPosition = 'bottom'): HTMLElement {
        const divider = document.createElement('div');
        divider.className = DIVIDER_CLASS + (vertical ? ' ' + DIVIDER_CLASS + '--h' : '');
        attachTip(divider, () => labels.dragResizePanels, tipSideFor(position));
        const MIN = vertical ? PANEL_MIN_HEIGHT : PANEL_MIN_WIDTH;
        const sizeOf = (el: HTMLElement): number => (vertical ? el.offsetHeight : el.offsetWidth);
        const coordOf = (e: PointerEvent): number => (vertical ? e.clientY : e.clientX);

        let start = 0;
        let prev: HTMLElement | null = null;
        let next: HTMLElement | null = null;
        let startPrev = 0;
        let startNext = 0;

        const onMove = (e: PointerEvent): void => {
            if (!prev || !next) return;
            const delta = coordOf(e) - start;
            let a = startPrev + delta;
            let b = startNext - delta;
            if (a < MIN) { b -= MIN - a; a = MIN; }
            if (b < MIN) { a -= MIN - b; b = MIN; }
            prev.style.flex = a + ' 1 0';
            next.style.flex = b + ' 1 0';
        };
        const onUp = (e: PointerEvent): void => {
            divider.releasePointerCapture?.(e.pointerId);
            document.documentElement.classList.remove(RESIZE_ACTIVE_CLASS);
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            const container = divider.parentElement as HTMLElement | null;
            const dock = container ? dockForEl(container) : undefined;
            // A collapsed panel measures ~30px; recording that as its weight
            // would make it expand back to a sliver. Its stored weight is left
            // exactly as it was before the collapse.
            if (container) panelsIn(container).forEach((p) => {
                if (isSelfCollapsed(p)) return;
                p.dataset.brxWidth = String(sizeOf(p));
            });
            if (dock) saveDockLayout(dock);
            emitChange();
        };
        divider.addEventListener('pointerdown', (e: PointerEvent) => {
            if (e.button !== 0) return;
            document.documentElement.classList.add(RESIZE_ACTIVE_CLASS);
            prev = divider.previousElementSibling as HTMLElement | null;
            next = divider.nextElementSibling as HTMLElement | null;
            const container = divider.parentElement as HTMLElement | null;
            if (!prev || !next || !container) return;
            e.preventDefault();
            // Read ALL sizes in this container before writing any flex (avoid thrash).
            const panels = panelsIn(container);
            const sizes = panels.map(sizeOf);
            panels.forEach((p, i) => { p.style.flex = sizes[i] + ' 1 0'; });
            startPrev = sizes[panels.indexOf(prev)];
            startNext = sizes[panels.indexOf(next)];
            start = coordOf(e);
            divider.setPointerCapture?.(e.pointerId);
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
        });

        return divider;
    }

    // ── Drag-and-drop between / within docks (header handle) ────────────────
    /**
     * Resolve which dock + FLAT insertion index (across all rows) the pointer is
     * over. The flat index chunks back into rows of MAX_PER_ROW on drop.
     */
    function resolveDropTarget(x: number, y: number, dragged: HTMLElement): { position: DockPosition; index: number } {
        // Only positions this panel is allowed in AND that are globally enabled.
        const permitted = permittedPositions(entryForEl(dragged)?.allowed);
        const fallback = (dragged.getAttribute('data-brx-panel') as DockPosition) || permitted[0] || 'bottom';
        if (!permitted.length) return { position: fallback, index: 0 };

        const overDock = (p: DockPosition): boolean => {
            const d = docks.get(p);
            if (!d) return false;
            const r = d.el.getBoundingClientRect();
            return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
        };
        let position = permitted.find(overDock) ?? null;
        if (!position) {
            // Not over a permitted dock → nearest permitted edge of the wrapper.
            const wr = getWrapper()?.getBoundingClientRect();
            if (wr) {
                const dist: Partial<Record<DockPosition, number>> = {
                    top: Math.abs(y - wr.top), bottom: Math.abs(y - wr.bottom),
                    left: Math.abs(x - wr.left), right: Math.abs(x - wr.right),
                };
                position = permitted.slice().sort((a, b) => (dist[a]! - dist[b]!))[0] ?? null;
            }
        }
        if (!position) return { position: fallback, index: 0 };
        const target = docks.get(position);
        if (!target) return { position, index: 0 };

        // Side dock: single column — insertion index by Y among the column's panels.
        if (SIDE(position)) {
            const panels = panelsIn(target.rowsEl).filter((p) => p !== dragged);
            let idx = panels.length;
            for (let i = 0; i < panels.length; i++) {
                const pr = panels[i].getBoundingClientRect();
                if (y < pr.top + pr.height / 2) { idx = i; break; }
            }
            return { position, index: idx };
        }

        const rows = Array.prototype.slice.call(target.rowsEl.querySelectorAll('.' + ROW_CLASS)) as HTMLElement[];
        let flatBefore = 0;
        for (let r = 0; r < rows.length; r++) {
            const panels = panelsIn(rows[r]).filter((p) => p !== dragged);
            const rect = rows[r].getBoundingClientRect();
            const inThisRow = y < rect.bottom || r === rows.length - 1;
            if (inThisRow) {
                let pos = panels.length;
                for (let i = 0; i < panels.length; i++) {
                    const pr = panels[i].getBoundingClientRect();
                    if (x < pr.left + pr.width / 2) { pos = i; break; }
                }
                return { position, index: flatBefore + pos };
            }
            flatBefore += panels.length;
        }
        return { position, index: flatBefore };
    }

    /** Move a panel to a dock at a flat index (creating the dock if needed); rows re-chunk. */
    function movePanelTo(panel: HTMLElement, position: DockPosition, index: number): void {
        const fromPos = panel.getAttribute('data-brx-panel') as DockPosition | null;
        const fromDock = fromPos ? docks.get(fromPos) : undefined;
        const toDock = docks.get(position) || ensureDock(position, {});

        // Target's current flat order (excluding the panel), then insert it at `index`.
        const others = orderedVisiblePanels(toDock).filter((p) => p !== panel);
        toDock.rowsEl.appendChild(panel); // placement is decided by layoutDockSlots below
        panel.setAttribute('data-brx-panel', position);
        const id = panel.dataset.brxId;
        if (id) {
            const entry = registry.get(id);
            if (entry) {
                entry.position = position;
                // The collapse arrow encodes the dock's AXIS, so a panel dragged
                // between a top/bottom row and a side column has to re-point it —
                // otherwise a side-docked panel keeps offering a sideways arrow for
                // a collapse that now happens vertically.
                syncPanelToggle(entry);
            }
        }

        // Width reset is for panel-count changes, NOT reorders: equalise only when a
        // dock GAINS or LOSES a panel. A same-dock reorder retains every panel's width.
        const sameDock = !!fromDock && fromDock === toDock;

        const flat = others.slice();
        flat.splice(Math.max(0, Math.min(index, flat.length)), 0, panel);
        if (!sameDock) {
            flat.forEach((p) => { delete p.dataset.brxWidth; }); // receiving dock gained a panel → equalise
        }
        flat.forEach((p, i) => { if (p.dataset.brxId) persistPanel(p.dataset.brxId, { position, order: i }); });
        layoutDockSlots(toDock, flat);
        saveDockLayout(toDock);

        if (fromDock && !sameDock) {
            rowPanels(fromDock).forEach((p) => { delete p.dataset.brxWidth; }); // lost a panel → equalise remaining
            repackRows(fromDock);
            saveDockLayout(fromDock);
            if (fromPos) cleanupDock(fromPos); // source emptied → iframe reclaims its space
        }
        // Both ends changed membership: the target gained a panel and may now
        // hold two open ones, and the source lost one and may be left all-closed.
        enforceAccordion(position);
        if (fromPos && fromPos !== position) enforceAccordion(fromPos);
        emitChange();
    }

    /**
     * Re-flow BOTH docks for the live drag preview: the dragged panel is removed
     * from flow (display:none), a panel-sized placeholder marks the drop slot at
     * the flat index, both docks re-chunk into equal-width rows, and a dock with no
     * visible slots collapses (iframe reclaims the space) — so the user sees both
     * ends change as they drag.
     */
    function reflowDragPreview(placeholder: HTMLElement, dragged: HTMLElement, target: { position: DockPosition; index: number }): void {
        if (placeholder.parentElement) placeholder.remove();
        const origin = dragged.getAttribute('data-brx-panel') as DockPosition | null;
        ALL_POSITIONS.forEach((pos) => {
            const d = docks.get(pos);
            if (!d) return;
            const slots = orderedVisiblePanels(d).filter((p) => p !== dragged) as HTMLElement[];
            if (pos === target.position) {
                slots.splice(Math.max(0, Math.min(target.index, slots.length)), 0, placeholder);
            }
            // Preview equal widths ONLY where the panel count changes: a dock gaining
            // the panel (target≠origin) or losing it (origin≠target). A same-dock
            // reorder — and any unaffected dock — keeps its existing widths.
            const isGaining = pos === target.position && pos !== origin;
            const isLosing = pos === origin && pos !== target.position;
            layoutDockSlots(d, slots, isGaining || isLosing);
            // Keep BOTH docks visible during the drag — an empty one shows a dashed
            // drop zone (via DOCK_DRAG_CLASS) so it can be targeted.
            d.el.style.display = '';
        });
    }

    /** True if the pointer landed on (or inside) an interactive control. */
    /**
     * Build a panel's expand/collapse button.
     *
     * It sits at the far left of the header — the slot the drag grip used to
     * occupy. Removing that grip cost nothing: the WHOLE header has always been
     * the drag handle (see wireHeaderDrag), and the grip carried no listener of
     * its own, so it was decoration. A <button> is also matched by
     * isInteractiveTarget, so pressing it can never start a drag.
     */
    function createPanelToggle(): HTMLElement {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = PANEL_TOGGLE_CLASS;
        btn.setAttribute('data-brx-no-drag', '');
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const panel = btn.closest('[data-brx-panel]') as HTMLElement | null;
            const id = panel?.dataset.brxId;
            if (id) setPanelCollapsed(id, !registry.get(id)?.selfCollapsed);
        });
        return btn;
    }

    /**
     * Give a panel its toggle, wherever that panel keeps its chrome.
     *
     * A templated panel (create()) has a known header, so the button goes at its
     * far left. A bespoke registered element may have no header at all — there
     * the button is pinned to the panel's top-left corner instead, so the
     * contract "every docked panel can be collapsed" holds for both.
     */
    function attachPanelToggle(entry: PanelEntry): void {
        if (entry.toggleEl) return;
        const btn = createPanelToggle();
        const header = entry.el.querySelector('.' + PANEL_HEADER_CLASS) as HTMLElement | null;
        if (header) {
            header.insertBefore(btn, header.firstChild);
        } else {
            btn.classList.add(PANEL_TOGGLE_CLASS + '--floating');
            entry.el.appendChild(btn);
        }
        entry.toggleEl = btn;

        /*
         * The collapsed name tag — a sibling of the header, not a child.
         *
         * Kept out of the header so it can never disturb the layout of a
         * panel that supplies its own (the CSS Panel's header is bespoke and
         * tightly packed). As a direct child of the panel root it is free to
         * fill the collapsed strip and rotate with it.
         */
        const tag = document.createElement('div');
        tag.className = PANEL_TAG_CLASS;
        tag.setAttribute('aria-hidden', 'true'); // the toggle already names the panel
        entry.el.appendChild(tag);
        entry.tagEl = tag;

        syncPanelToggle(entry);
    }

    /**
     * Animate a panel between its collapsed and expanded extent.
     *
     * TWO reasons the obvious implementations do not work, both found by
     * measuring rather than by reading the CSS:
     *
     *  1. Do NOT repack the dock. repackRows() empties rowsEl and re-appends every
     *     panel, so the element is detached and re-inserted with its new flex
     *     ALREADY applied — the browser sees a fresh element rather than a changed
     *     property and no transition runs at all. Collapsing changes neither row
     *     membership nor order, so there is nothing to repack anyway.
     *
     *  2. Do NOT animate flex-grow. A flex item's rendered size comes from its
     *     share of the FREE SPACE, so when it is the only growing item in its row
     *     (every other panel hidden, or simply alone) ANY non-zero grow claims all
     *     of it. Interpolating 680 -> 0 therefore holds full width for the whole
     *     duration and snaps to the basis on the final frame — visually instant,
     *     with a perfectly valid transition on the element.
     *
     * So the extent is animated as a PIXEL flex-basis with grow/shrink pinned to
     * 0: measure where we are, apply the destination to measure where we are
     * going, snap back, then transition between the two numbers. Expanding
     * restores the weighted flex afterwards, so the panel goes back to sharing the
     * dock responsively instead of being frozen at the pixel width it landed on.
     */
    /**
     * Put the panel at its collapsed or expanded extent, immediately.
     *
     * Collapsed is a FIXED basis (the strip). Expanded hands the panel back to
     * the flex algorithm via panelFlex(), so it resumes taking its weighted
     * share and keeps responding to dock resizes -- pinning it at a measured
     * pixel value is what used to require an explicit restore step.
     */
    function applyPanelExtent(entry: PanelEntry): void {
        const el = entry.el;
        el.style.flex = entry.selfCollapsed
            ? '0 0 ' + PANEL_COLLAPSED_EXTENT + 'px'
            : panelFlex(el, false);
    }

    /** Collapse or expand ONE panel, persist it, and reflow its dock. */
    /**
     * @param cascaded Internal. Set on the calls this function makes to the
     *   siblings of a panel being expanded in accordion mode. It suppresses
     *   BOTH the accordion branch (so a cascade cannot start its own) and the
     *   per-sibling `emitChange()` — the expanding panel emits once at the end,
     *   covering the whole group rather than firing N times for one gesture.
     * @param standIn Internal. Set ONLY by enforceAccordion's fallback when it
     *   opens a panel nobody chose. The state applies on screen but is not
     *   persisted, and the entry is flagged `autoOpened`.
     */
    function setPanelCollapsed(
        idOrEl: string | HTMLElement,
        collapsed: boolean,
        cascaded?: boolean,
        standIn?: boolean,
    ): void {
        const id = typeof idOrEl === 'string' ? idOrEl : idOrEl.dataset.brxId;
        const entry = id ? registry.get(id) : undefined;
        if (!entry || !id) return;
        if (!!entry.selfCollapsed === !!collapsed) return;

        /*
         * Accordion mode: expanding a panel collapses the others sharing its
         * dock, so one dock shows one panel at a time.
         *
         * Only EXPANSION triggers this, which is what makes the recursion
         * safe without a guard flag: every call below collapses, and a
         * collapse never re-enters this branch. `cascaded` is belt-and-braces
         * for that, and does the emit-coalescing work regardless.
         *
         * Run BEFORE this panel expands. Collapsing first means the dock never
         * momentarily holds two expanded panels, so the row reflows once
         * instead of twice — visible as a jump on a top/bottom dock, where the
         * panels share a width budget.
         *
         * Scoped to `entry.position`, so a panel expanding in the bottom dock
         * leaves a side dock alone. That is the "same doc location" rule.
         */
        if (accordionMode && !collapsed && !cascaded) {
            registry.forEach((other, otherId) => {
                if (otherId === id) return;
                if (other.position !== entry.position) return;
                if (other.selfCollapsed) return;
                // A hidden panel has no visible extent to reclaim, and
                // collapsing it would persist a state change the user never saw.
                if (other.el.style.display === 'none') return;
                setPanelCollapsed(otherId, true, true);
            });
        }

        entry.selfCollapsed = !!collapsed;
        entry.el.classList.toggle(PANEL_SELF_COLLAPSED_CLASS, !!collapsed);
        syncPanelToggle(entry);
        // A stand-in open stays off disk: its persisted state is still the
        // collapse the user chose. Any other change is a real state again.
        entry.autoOpened = !!standIn && !collapsed;
        if (!entry.autoOpened) persistPanel(id, { selfCollapsed: !!collapsed });

        applyPanelExtent(entry);
        if (!cascaded) {
            syncDockAutoCollapse(entry);
            emitChange();
        }
    }

    /**
     * Make every dock (or one) satisfy the accordion invariant.
     *
     * THE INVARIANT: a dock holding any visible panel shows exactly one
     * expanded panel. Not "at most one" — a dock that ends up with all its
     * panels collapsed gets its first one opened, so a dock is never a row of
     * closed strips with nothing to read.
     *
     * WHY THIS EXISTS AT ALL. `setPanelCollapsed` enforces accordion only on
     * EXPANSION, which covers the gesture that motivated the mode and nothing
     * else. Every other way a dock's membership changes — a DnD move, a panel
     * being shown, a new panel registering, the mode being switched on — could
     * leave two panels open in one dock, so the setting appeared to lapse
     * exactly when the layout changed under it. Accordion is an invariant, not
     * a click handler.
     *
     * WHICH PANEL STAYS OPEN: the first one that is ALREADY expanded, falling
     * back to the first panel. Preferring an open panel means an arriving
     * panel does not steal focus from whatever the user was reading. A panel
     * opened by that fallback is a stand-in: it is not persisted, and a
     * chosen open panel arriving later wins over it, which is what lets the
     * choice survive a reload while panels register one at a time.
     *
     * Cascaded calls throughout, so one gesture emits one change rather than
     * N — and `syncDockAutoCollapse` runs once per dock afterwards.
     */
    function enforceAccordion(position?: DockPosition): void {
        if (!accordionMode) return;

        let changed = false;

        (position ? [position] : ALL_POSITIONS).forEach((pos) => {
            const dock = docks.get(pos);
            if (!dock) return;

            const panels = orderedVisiblePanels(dock);
            if (panels.length < 1) return; // empty dock: nothing to arbitrate

            /*
             * ONE panel counts, and the threshold being 1 rather than 2 is
             * load-bearing. Close the open panel of a two-panel dock — which
             * the ✕ does, since it HIDES by default — and the dock is left
             * showing a single closed strip with nothing readable in it. That
             * is the most ordinary sequence there is, and stopping at 2 misses
             * it entirely.
             *
             * This does NOT stop a lone panel being collapsed deliberately,
             * because collapsing is not a membership change: `setPanelCollapsed`
             * never calls this. Only arrivals and departures do, so a dock the
             * user has closed stays closed, and dock auto-collapse still works.
             */

            const entryOf = (p: HTMLElement): PanelEntry | undefined => {
                const id = p.dataset.brxId;
                return id ? registry.get(id) : undefined;
            };

            /*
             * A STAND-IN NEVER BEATS A CHOICE. Panels register one at a time,
             * so on reload this runs once per arrival against a partial dock.
             * If the first arrival was persisted collapsed, it is alone and
             * gets opened as the fallback. Previously that open was persisted,
             * and the panel the user actually left open, arriving later, then
             * lost to it on dock order. Each reload repeated it, so a layout
             * like "Notes collapsed, CSS open" could never survive a reload.
             * Now the fallback open is runtime-only (`autoOpened`, not
             * persisted), and an expanded panel that was CHOSEN outranks it.
             */
            const isOpen = (p: HTMLElement): boolean => {
                const e = entryOf(p);
                return !!e && !e.selfCollapsed;
            };
            const keep = panels.find((p) => isOpen(p) && !entryOf(p)?.autoOpened)
                ?? panels.find(isOpen)
                ?? panels[0];

            panels.forEach((p) => {
                const id = p.dataset.brxId;
                const entry = id ? registry.get(id) : undefined;
                if (!id || !entry) return;
                const wantCollapsed = p !== keep;
                if (!!entry.selfCollapsed === wantCollapsed) return;
                // Opening here is only ever the fallback (an open panel is
                // kept as it is), so an open from this loop is a stand-in.
                setPanelCollapsed(id, wantCollapsed, true, !wantCollapsed);
                changed = true;
            });

            const keepEntry = entryOf(keep);
            if (keepEntry) syncDockAutoCollapse(keepEntry);
        });

        if (changed) emitChange();
    }

    /**
     * Turn accordion mode on or off.
     *
     * HOST-OWNED and deliberately NOT persisted by the registry: it mirrors a
     * setting the host stores with the rest of its preferences, the same
     * arrangement as `setEnabledPositions`. Persisting it here would give one
     * preference two homes that could disagree.
     *
     * Switching it ON now applies the invariant immediately. This REVERSES the
     * original behaviour, which left existing panels alone on the reasoning
     * that collapsing panels a user had deliberately open, as a side effect of
     * ticking a settings box, would be a surprise. In practice the opposite
     * surprised people more: the box was ticked, two panels stayed open, and
     * the setting looked broken. Ticking it is a request for the layout it
     * describes, so the layout is applied.
     */
    function setAccordionMode(enabled: boolean): void {
        const wasOff = !accordionMode;
        accordionMode = !!enabled;
        if (accordionMode && wasOff) enforceAccordion();
    }

    /** Whether expanding a panel collapses the others in its dock. */
    function isAccordionMode(): boolean {
        return accordionMode;
    }

    /**
     * Collapse a dock once every visible panel in it is collapsed -- and expand
     * it again as soon as one re-opens.
     *
     * ONE idempotent call covers both directions: `setDockCollapsed` no-ops
     * when the state already matches, so passing `allCollapsed` straight
     * through collapses on the last panel closing and expands on the first
     * re-opening, with no separate branch for each.
     *
     * Runs only on the OUTERMOST setPanelCollapsed call, so in accordion mode
     * it sees the settled result rather than the momentary state mid-cascade --
     * where every sibling is collapsed and the expanding panel has not been
     * applied yet, which would collapse the dock and immediately reopen it.
     *
     * A dock with no visible panels is left alone: it is already display:none
     * (see setPanelHidden), and "all zero panels are collapsed" is vacuously
     * true, which would otherwise persist a collapsed state for an empty dock.
     */
    function syncDockAutoCollapse(entry: PanelEntry): void {
        if (!dockAutoCollapse) return;
        const dock = docks.get(entry.position);
        if (!dock) return;
        const panels = visibleRowPanels(dock);
        if (!panels.length) return;
        const allCollapsed = panels.every((p) => {
            const pid = p.dataset.brxId;
            return !!(pid && registry.get(pid)?.selfCollapsed);
        });
        setDockCollapsed(dock, allCollapsed);
    }

    /**
     * Turn dock auto-collapse on or off. Host-owned and not persisted here,
     * same as accordion mode.
     *
     * Like accordion mode, switching it ON changes nothing immediately -- it
     * takes effect on the next panel collapse. Collapsing a dock the moment a
     * settings box is ticked would be a surprise.
     */
    function setDockAutoCollapse(enabled: boolean): void {
        dockAutoCollapse = !!enabled;
    }

    /** Whether a dock collapses once all its panels are collapsed. */
    function isDockAutoCollapse(): boolean {
        return dockAutoCollapse;
    }

    /** Whether one panel is collapsed to its header. */
    function isPanelCollapsed(idOrEl: string | HTMLElement): boolean {
        const id = typeof idOrEl === 'string' ? idOrEl : idOrEl.dataset.brxId;
        return !!(id && registry.get(id)?.selfCollapsed);
    }

    function isInteractiveTarget(t: EventTarget | null): boolean {
        const el = t as HTMLElement | null;
        return !!el?.closest?.('button, a, input, select, textarea, label, [contenteditable], [data-brx-no-drag]');
    }

    /**
     * While a panel is COLLAPSED, a click anywhere on its strip expands it.
     *
     * Collapsed, a panel is a 30px sliver whose only affordance was the small
     * toggle arrow -- a tiny target beside a large, obviously-panel-shaped area
     * that did nothing. The rotated name tag is the worst of it: it looks like
     * the label of a thing you can click, and it already carries
     * `pointer-events:none`, so presses on it fall through to the panel
     * element. That is why this listener goes on the PANEL and not the header:
     * the tag is a SIBLING of the header, so header-bound handlers never see
     * those clicks at all.
     *
     * Expand only. Making the whole header a toggle while EXPANDED would fight
     * the drag-to-move gesture that already owns it, and would collapse a panel
     * whenever someone clicked its chrome to bring it forward.
     *
     * Distinguishes click from drag with the same 3px slop the dock bar uses,
     * so dragging a collapsed panel to another dock still works -- the press
     * that begins a drag must not also expand it on release.
     */
    function wireCollapsedClickToExpand(panel: HTMLElement): void {
        panel.addEventListener('pointerdown', (e: PointerEvent) => {
            if (e.button !== 0) return;
            const id = panel.dataset.brxId;
            if (!id || !registry.get(id)?.selfCollapsed) return;
            // The toggle button (and any other control) owns its own click.
            if (isInteractiveTarget(e.target)) return;

            const startX = e.clientX;
            const startY = e.clientY;
            const onUp = (ev: PointerEvent): void => {
                window.removeEventListener('pointerup', onUp);
                if (Math.abs(ev.clientX - startX) >= COLLAPSED_CLICK_SLOP) return;
                if (Math.abs(ev.clientY - startY) >= COLLAPSED_CLICK_SLOP) return;
                // A drag may have moved or re-docked it in the meantime.
                if (!registry.get(id)?.selfCollapsed) return;
                setPanelCollapsed(id, false);
            };
            window.addEventListener('pointerup', onUp);
        });
    }

    /**
     * Make the WHOLE header a drag handle: press-and-drag anywhere on it to move
     * the panel between / within docks. A press on an interactive control (button,
     * input, select, the close ✕, etc.) is ignored, and a real drag only begins
     * after a small movement threshold — so plain clicks on the header still work.
     *
     * While the panel is COLLAPSED the whole strip is the handle, not just the
     * header. Collapsed, the header shrinks to the toggle button's wrapper, so
     * binding the drag there left most of the strip -- the rotated name tag and
     * the run of the bar past it -- inert. The tag is `pointer-events:none` and
     * a sibling of the header, so those presses land on the PANEL element and
     * a header-bound listener never sees them (the same reason
     * wireCollapsedClickToExpand lives on the panel). The panel-bound listener
     * ignores presses inside the header: those bubble up from the header's own
     * listener, and handling them twice would start two drags off one press.
     */
    function wireHeaderDrag(header: HTMLElement, panel: HTMLElement): void {
        header.addEventListener('pointerdown', (e: PointerEvent) => startPanelDrag(e, panel));
        panel.addEventListener('pointerdown', (e: PointerEvent) => {
            const id = panel.dataset.brxId;
            if (!id || !registry.get(id)?.selfCollapsed) return;
            if (header.contains(e.target as Node)) return;
            startPanelDrag(e, panel);
        });
    }

    function startPanelDrag(e: PointerEvent, panel: HTMLElement): void {
        if (e.button !== 0) return;
        if (isInteractiveTarget(e.target)) return; // let controls do their thing

        const startX = e.clientX;
        const startY = e.clientY;
        let started = false;
        let ghost: HTMLElement | null = null;
        let placeholder: HTMLElement | null = null;
        let target = resolveDropTarget(startX, startY, panel);

        const moveGhost = (ev: PointerEvent): void => {
            if (ghost) ghost.style.transform = 'translate(' + (ev.clientX + 12) + 'px,' + (ev.clientY + 12) + 'px)';
        };

        const begin = (): void => {
            started = true;
            // Suppress selection (no blue iframe) for the duration of the drag.
            document.documentElement.classList.add(DRAG_ACTIVE_CLASS);
            try { window.getSelection()?.removeAllRanges(); } catch { /* ignore */ }
            ghost = document.createElement('div');
            ghost.className = GHOST_CLASS;
            const titleEl = panel.querySelector('.' + PANEL_TITLE_CLASS) as HTMLElement | null;
            const headEl = panel.querySelector('.' + PANEL_HEADER_CLASS) as HTMLElement | null;
            ghost.textContent = (titleEl?.textContent || headEl?.textContent || 'Panel').trim().slice(0, 28) || 'Panel';
            document.body.appendChild(ghost);
            panel.classList.add(DRAGGING_CLASS);
            placeholder = document.createElement('div');
            placeholder.className = PLACEHOLDER_CLASS;
            // Make every PERMITTED dock exist + show a drop zone, so the panel can
            // be dragged into an empty one (otherwise there'd be nothing to aim at).
            permittedPositions(entryForEl(panel)?.allowed).forEach((pos) => {
                const d = docks.get(pos) || ensureDock(pos, {});
                d.el.classList.add(DOCK_DRAG_CLASS);
                // A collapsed dock is just its bar — reveal its drop zone (without
                // touching the logical collapsed state) so it can be dragged into.
                if (d.collapsed) d.el.removeAttribute('data-collapsed');
            });
        };

        const onMove = (ev: PointerEvent): void => {
            if (!started) {
                if (Math.abs(ev.clientX - startX) < 4 && Math.abs(ev.clientY - startY) < 4) return;
                begin(); // crossed the threshold — it's a drag, not a click
            }
            moveGhost(ev);
            target = resolveDropTarget(ev.clientX, ev.clientY, panel);
            reflowDragPreview(placeholder!, panel, target);
        };
        const onUp = (): void => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            document.documentElement.classList.remove(DRAG_ACTIVE_CLASS);
            if (!started) return; // a click, not a drag — leave everything as-is
            if (ghost?.parentElement) ghost.remove();
            if (placeholder?.parentElement) placeholder.remove();
            docks.forEach((d) => {
                d.el.style.display = '';
                d.el.classList.remove(DOCK_DRAG_CLASS);
                // Re-hide any collapsed dock we revealed for the drag.
                if (d.collapsed) d.el.setAttribute('data-collapsed', 'true');
            });
            panel.classList.remove(DRAGGING_CLASS);
            // Dropping a panel into a collapsed dock expands it for good (you can't
            // see the panel you just dropped otherwise).
            const dropDock = docks.get(target.position);
            if (dropDock?.collapsed) setDockCollapsed(dropDock, false);
            movePanelTo(panel, target.position, target.index);
            // Drop the empty drop-zone dock(s) we may have spun up for the drag.
            ALL_POSITIONS.forEach((pos) => cleanupDock(pos));
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
    }

    /**
     * Build the chrome bar. The WHOLE bar is interactive: a click (no drag)
     * toggles collapse, a vertical drag resizes (when expanded). A centered
     * light chevron indicates the open direction.
     */
    function createBar(state: DockState): HTMLElement {
        const DRAG_THRESHOLD = 3; // px of movement before a press counts as a resize, not a click

        const bar = document.createElement('div');
        bar.className = BAR_CLASS;
        bar.setAttribute('role', 'button');
        bar.setAttribute('tabindex', '0');
        bar.setAttribute('aria-label', 'Collapse / expand panel (drag to resize)');
        // What the bar does depends on its state: collapsed, a click expands; locked, it only toggles; otherwise drag + click.
        attachTip(bar, () => (state.collapsed ? labels.clickExpand : state.resizeLocked ? labels.clickCollapse : labels.dragResizeClickCollapse), tipSideFor(state.position));

        const chevron = document.createElement('span');
        chevron.className = CHEVRON_CLASS;
        bar.appendChild(chevron);
        state.chevron = chevron;
        updateChevron(state);

        let startCoord = 0;
        let startH = 0;
        let active = false;
        let moved = false;
        const side = SIDE(state.position);
        // Drag toward the iframe grows the dock: bottom/right grow as the pointer
        // moves toward the iframe edge (up / left), top/left as it moves down / right.
        const coordOf = (e: PointerEvent): number => (side ? e.clientX : e.clientY);
        const deltaFor = (c: number): number =>
            (state.position === 'bottom' || state.position === 'right') ? (startCoord - c) : (c - startCoord);

        const onMove = (e: PointerEvent): void => {
            if (!active || state.collapsed) return; // no resize while collapsed
            const delta = deltaFor(coordOf(e));
            if (!moved && Math.abs(delta) < DRAG_THRESHOLD) return;
            moved = true;
            setDockHeight(state, startH + delta);
        };
        const onUp = (e: PointerEvent): void => {
            if (!active) return;
            active = false;
            bar.releasePointerCapture?.(e.pointerId);
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            if (moved) {
                persistDock(state.position, { height: state.height });
                emitChange();
            } else {
                // No drag → it was a click: toggle collapse.
                setDockCollapsed(state, !state.collapsed);
            }
        };
        bar.addEventListener('pointerdown', (e: PointerEvent) => {
            if (e.button !== 0) return; // left button only
            e.preventDefault();
            active = true;
            moved = false;
            startCoord = coordOf(e);
            if (state.resizeLocked) {
                /*
                 * Locked: skip the resize path entirely but leave `active`
                 * on, so pointerup still sees `moved === false` and toggles
                 * the dock. A drag degrades to a click rather than dying.
                 */
                window.addEventListener('pointerup', onUp);
                return;
            }
            startH = state.height; // the dock's resizable extent (height or width)
            bar.setPointerCapture?.(e.pointerId);
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
        });

        // Keyboard: Enter / Space toggles collapse.
        bar.addEventListener('keydown', (e: KeyboardEvent) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setDockCollapsed(state, !state.collapsed);
            }
        });

        return bar;
    }

    function clampHeight(state: DockState, px: number): number {
        const preview = getPreview();
        const extent = preview ? (SIDE(state.position) ? preview.clientWidth : preview.clientHeight) : 0;
        const ceiling = state.max === Infinity
            ? (preview ? Math.round(extent * 0.85) : px)
            : state.max;
        return Math.max(state.min, Math.min(px, ceiling));
    }

    function setDockHeight(state: DockState, px: number): void {
        state.height = clampHeight(state, px);
        // The dock height is content-driven (it grows with rows); the per-row
        // height is what we set, so all rows resize together.
        if (!state.collapsed) applyRowHeights(state);
        // Dock extent just changed (drag or programmatic setHeight) — re-feed
        // Bricks the corrected available space (rAF-coalesced for live drags).
        scheduleBricksPreviewCorrection();
    }

    /** Apply collapsed state to the DOM only (no persist / notify). */
    function applyCollapsedDom(state: DockState): void {
        if (state.collapsed) {
            state.el.setAttribute('data-collapsed', 'true'); // CSS hides the rows → bar only
        } else {
            state.el.removeAttribute('data-collapsed');
            applyRowHeights(state);
        }
        updateChevron(state);
    }

    /** Find the registry entry for a panel element (small n — ≤3 per dock). */
    function entryForEl(el: HTMLElement): PanelEntry | undefined {
        let found: PanelEntry | undefined;
        registry.forEach((e) => { if (e.el === el) found = e; });
        return found;
    }

    /** Notify EVERY panel in a dock that it collapsed/expanded (per-panel callbacks). */
    function notifyDockCollapse(state: DockState, collapsed: boolean): void {
        rowPanels(state).forEach((el) => {
            try {
                entryForEl(el)?.onCollapse?.(collapsed);
            } catch {
                /* a panel's callback throwing must not break the dock */
            }
        });
    }

    function setDockCollapsed(state: DockState, collapsed: boolean): void {
        if (state.collapsed === collapsed) return; // idempotent — no redundant notify/persist
        state.collapsed = collapsed;
        applyCollapsedDom(state);
        persistDock(state.position, { collapsed });
        notifyDockCollapse(state, collapsed);
        emitChange();
    }

    /**
     * Hide/show a SINGLE panel (not the whole dock). Other panels in the dock
     * keep their place; the dock container only disappears (so the iframe
     * reclaims the space) when ALL of its panels are hidden. Hidden panels are
     * parked at the end of the row so the visible ones stay contiguous.
     */
    function setPanelHidden(dock: DockState, panel: HTMLElement, hidden: boolean): void {
        panel.style.display = hidden ? 'none' : '';
        repackRows(dock); // hidden panels are parked outside rows; visible ones re-chunk
        const anyVisible = visibleRowPanels(dock).length > 0;
        dock.el.style.display = anyVisible ? '' : 'none';
        if (panel.dataset.brxId) persistPanel(panel.dataset.brxId, { hidden }); // survive reload
        // Visibility IS membership as far as accordion is concerned: showing a
        // panel can put a second open one in the dock, hiding one can empty it
        // of open panels. Only the visible set is ever considered.
        enforceAccordion(dock.position);
        emitChange();
    }

    // ── Dock containers ─────────────────────────────────────────────────────
    function ensureDock(position: DockPosition, opts: RegisterOptions): DockState {
        const existing = docks.get(position);
        if (existing) return existing; // collapse callbacks are per-panel now (on the entry)

        const preview = getPreview()!;
        const wrapper = getWrapper()!;

        const el = document.createElement('div');
        el.className = DOCK_CLASS;
        el.setAttribute('data-position', position);

        if (position === 'top') preview.insertBefore(el, wrapper);
        else preview.insertBefore(el, wrapper.nextSibling);

        const rowsEl = document.createElement('div');
        rowsEl.className = ROWS_CLASS;

        const saved = loadLayout().docks[position] || {};
        const height = typeof saved.height === 'number' ? saved.height : (opts.defaultHeight ?? DEFAULT_HEIGHT);
        const collapsed = typeof saved.collapsed === 'boolean' ? saved.collapsed : !!opts.defaultCollapsed;

        const state: DockState = {
            el,
            bar: null,
            chevron: null,
            rowsEl,
            position,
            height,
            collapsed,
            min: opts.minHeight ?? DEFAULT_MIN,
            max: opts.maxHeight ?? Infinity,
            resizable: opts.resizable !== false,
        };
        // No explicit dock height — it's content-driven (bar + rows) and grows with rows.

        if (state.resizable) state.bar = createBar(state);
        // Bar sits on the iframe-facing edge: bottom of a top dock, top of a bottom
        // dock, right of a left dock, left of a right dock.
        if (position === 'top' || position === 'left') {
            el.appendChild(rowsEl);
            if (state.bar) el.appendChild(state.bar);
        } else {
            if (state.bar) el.appendChild(state.bar);
            el.appendChild(rowsEl);
        }

        // Reflect the restored/initial collapsed state in the DOM (no notify yet —
        // register() informs the caller once the panel is in place).
        applyCollapsedDom(state);

        docks.set(position, state);
        return state;
    }

    /** Remove a dock container once its row holds no registered panels. */
    function cleanupDock(position: DockPosition): void {
        const state = docks.get(position);
        if (!state) return;
        if (rowPanels(state).length > 0) return; // still has panels
        // An EMPTY dock keeps its bar as a visible drag target while ANY panel
        // exists elsewhere (so you can drag a panel back into it). Only when the
        // whole system is idle (no panels at all) do we remove the docks entirely.
        if (registry.size > 0) return;
        docks.forEach((d) => d.el.remove());
        docks.clear();
    }

    // ── Public API ──────────────────────────────────────────────────────────
    /**
     * A dock whose ONLY visible panel is collapsed cannot usefully be resized:
     * its extent is pinned to the 30px collapsed strip, so dragging the bar
     * moves nothing. The handle advertised a resize that could not happen.
     *
     * Locks the drag and drops the resize cursor; the bar keeps its click, which
     * still collapses/expands the dock.
     *
     * Only when there is exactly ONE visible panel. With two or more, at least
     * one can be expanded, so the dock has a real extent to drag even while
     * this particular panel is collapsed.
     */
    function syncBarResizeAffordance(): void {
        docks.forEach((dock) => {
            if (!dock.bar) return;
            const panels = visibleRowPanels(dock);
            const lone = panels.length === 1 ? panels[0] : null;
            const loneId = lone?.dataset.brxId;
            const locked = !!(loneId && registry.get(loneId)?.selfCollapsed);
            if (!!dock.resizeLocked === locked) return;
            dock.resizeLocked = locked;
            if (locked) dock.bar.setAttribute('data-brx-fixed', 'true');
            else dock.bar.removeAttribute('data-brx-fixed');
            dock.bar.setAttribute(
                'aria-label',
                locked ? 'Collapse / expand panel' : 'Collapse / expand panel (drag to resize)',
            );
        });
    }

    /**
     * Hide any divider whose neighbours cannot be resized against each other.
     *
     * A divider drags the PAIR either side of it. A collapsed panel is pinned to
     * a fixed basis, so if either neighbour is collapsed the drag has nothing to
     * redistribute -- the handle was inert, and worse, it advertised a resize
     * with an ew-resize cursor.
     *
     * Walks the DOM rather than the registry because dividers are positional:
     * what matters is which panels currently sit either side of this element,
     * which repackRows() can change without any panel's own state changing.
     */
    function syncDividerAffordance(): void {
        docks.forEach((dock) => {
            const dividers = dock.rowsEl.querySelectorAll('.' + DIVIDER_CLASS);
            for (let i = 0; i < dividers.length; i++) {
                const d = dividers[i] as HTMLElement;
                const sides = [d.previousElementSibling, d.nextElementSibling];
                const dead = sides.some((el) => {
                    const id = (el as HTMLElement | null)?.dataset?.brxId;
                    return !!(id && registry.get(id)?.selfCollapsed);
                });
                if (dead) d.setAttribute('data-brx-fixed', 'true');
                else d.removeAttribute('data-brx-fixed');
            }
        });
    }

    function emitChange(): void {
        syncDividerAffordance();
        // Register / unregister / collapse / move / hide all land here, which is
        // exactly the set that can change whether a dock is still resizable.
        syncBarResizeAffordance();
        // Something about the dock layout changed (register/unregister/collapse/
        // move/enabled-positions) — re-feed Bricks the corrected available space.
        // Unconditional (ahead of the listeners.size guard below), since this must
        // run regardless of whether any consumer is subscribed to 'change'.
        scheduleBricksPreviewCorrection();
        if (!listeners.size) return;
        const snapshot = list();
        listeners.forEach((cb) => {
            try {
                cb(snapshot);
            } catch {
                /* a listener throwing must not break the dock */
            }
        });
    }

    function emitAdd(id: string): void {
        if (!addListeners.size) return;
        const info = list().find((p) => p.id === id);
        if (!info) return;
        addListeners.forEach((cb) => {
            try { cb(info); } catch { /* a listener throwing must not break the dock */ }
        });
    }

    function emitRemove(id: string): void {
        if (!removeListeners.size) return;
        removeListeners.forEach((cb) => {
            try { cb({ id }); } catch { /* a listener throwing must not break the dock */ }
        });
    }

    function register(el: HTMLElement, opts?: RegisterOptions): PanelHandle | null {
        if (!el) return null;
        const o = opts || {};
        ensureStylesheet();
        if (!getWrapper() || !getPreview()) return null;

        const id = o.id || ('brx-panel-' + ++seq);
        const persisted = o.id ? loadLayout().panels[id] : undefined;
        const allowed = o.allowedPositions;
        // Prefer the persisted dock, then the requested one — but only if it's
        // allowed for this panel AND globally enabled; otherwise fall back.
        const want: DockPosition = persisted?.position || o.position || 'bottom';
        const position = resolvePosition(want, allowed);

        const dock = ensureDock(position, o);

        // Panels live in the dock's rows (chunked into rows of MAX_PER_ROW). No
        // per-dock cap any more — a 4th+ panel just wraps to a new row.
        if (o.id) el.dataset.brxId = id; // enables width/order persistence for this panel
        dock.rowsEl.appendChild(el); // placement is decided by repackRows() below
        el.setAttribute('data-brx-panel', dock.position);

        if (persisted && persisted.width != null) {
            // Restore the saved width weight (divider position survives reload).
            el.dataset.brxWidth = String(persisted.width);
        } else {
            // A genuinely new panel → equalise the whole dock (clear saved widths,
            // and forget the persisted width weights so the equal split survives a
            // reload — register() no longer calls saveDockLayout to do this for us).
            rowPanels(dock).forEach((p) => {
                delete p.dataset.brxWidth;
                if (p.dataset.brxId) persistPanel(p.dataset.brxId, { width: undefined });
            });
        }

        repackRows(dock); // honours persisted order + chunks into rows of MAX_PER_ROW

        const entry: PanelEntry = {
            el,
            position: dock.position,
            allowed,
            onCollapse: o.onCollapseChange,
            title: (o as RegisterOptions & { title?: string }).title,
            // Restore the panel's own collapse state before its toggle is built,
            // so the arrow is pointing the right way on the very first paint.
            selfCollapsed: persisted?.selfCollapsed ?? !!o.defaultPanelCollapsed,
        };
        registry.set(id, entry);
        if (entry.selfCollapsed) el.classList.add(PANEL_SELF_COLLAPSED_CLASS);
        attachPanelToggle(entry);
        // Re-lay out AFTER the entry exists: panelFlex() reads the collapse state
        // out of the registry, so the repackRows() above (which runs before
        // registry.set) cannot know this panel is collapsed.
        if (entry.selfCollapsed) repackRows(dock);
        // Persist WITHOUT renumbering. Registration is incremental, so re-indexing
        // order across only the panels registered SO FAR (what saveDockLayout does)
        // collapses the saved order down to register order — the bug where panels
        // remember width but not order. Keep this panel's own saved order if it has
        // one; a genuinely new panel appends after the current max.
        if (o.id) {
            const layout = loadLayout().panels;
            let order = layout[id]?.order;
            if (order == null) {
                let maxOrder = -1;
                rowPanels(dock).forEach((p) => {
                    const pid = p.dataset.brxId;
                    if (!pid || pid === id) return;
                    const po = layout[pid]?.order;
                    if (typeof po === 'number' && po > maxOrder) maxOrder = po;
                });
                order = maxOrder + 1;
            }
            const w = el.dataset.brxWidth ? parseFloat(el.dataset.brxWidth) : undefined;
            persistPanel(id, { position: dock.position, order, width: w });
        }

        // Restore persisted show/hide state. A panel with no saved record defaults
        // to visible ("Show"). (A panel that self-manages visibility — e.g. via a
        // setHidden right after register — overrides this.)
        if (o.id && persisted?.hidden) {
            setPanelHidden(dock, el, true);
        }

        // Inform THIS panel of the restored/initial collapsed state (the DOM
        // already reflects it from ensureDock) so it can mirror it — fired even
        // when the value equals the default. Other panels already in the dock keep
        // their state; they aren't re-notified just because a sibling joined.
        o.onCollapseChange?.(dock.collapsed);
        // A new panel joining a dock that already had one. Idempotent, so the
        // run of registrations during boot settles on a single open panel
        // rather than fighting itself.
        enforceAccordion(dock.position);
        emitAdd(id);
        emitChange();

        // Resolve the panel's CURRENT dock each call so the handle keeps working
        // after a DnD move to another dock (the closure's original `dock` goes stale).
        const curDock = (): DockState => docks.get(el.getAttribute('data-brx-panel') as DockPosition) || dock;
        return {
            id,
            get position(): DockPosition { return (el.getAttribute('data-brx-panel') as DockPosition) || dock.position; },
            unregister: () => unregister(id),
            setHeight: (px: number) => {
                const d = curDock();
                setDockHeight(d, px);
                persistDock(d.position, { height: d.height });
            },
            setCollapsed: (c: boolean) => setDockCollapsed(curDock(), c),
            isCollapsed: () => curDock().collapsed,
            setPanelCollapsed: (c: boolean) => setPanelCollapsed(id, c),
            isPanelCollapsed: () => !!registry.get(id)?.selfCollapsed,
            setHidden: (h: boolean) => setPanelHidden(curDock(), el, h),
            getHeight: () => curDock().el.offsetHeight,
        };
    }

    function unregister(idOrEl: string | HTMLElement): void {
        let id: string | null = null;
        if (typeof idOrEl === 'string') {
            id = idOrEl;
        } else {
            registry.forEach((entry, key) => {
                if (entry.el === idOrEl) id = key;
            });
        }
        if (id == null || !registry.has(id)) return;

        const entry = registry.get(id)!;
        entry.el.removeAttribute('data-brx-panel');
        // Detach the element from its row BEFORE the empty-container cleanup so
        // removing the container doesn't destroy the panel too — the caller keeps
        // its reference and may re-register it later (e.g. detach → reattach) or
        // dispose of it.
        const host = entry.el.parentElement;
        if (host && (host.classList.contains(ROW_CLASS) || host.classList.contains(ROWS_CLASS))) {
            host.removeChild(entry.el);
        }
        registry.delete(id);
        const dock = docks.get(entry.position);
        if (dock) {
            repackRows(dock); // re-chunk remaining panels into rows
            saveDockLayout(dock); // persist the new order/widths
        }
        cleanupDock(entry.position);
        // Removing the one open panel can leave its dock-mates all collapsed.
        enforceAccordion(entry.position);
        emitRemove(id);
        emitChange();
    }

    /** Resolve an id-or-element argument to its registry id (or null). */
    function resolveId(idOrEl: string | HTMLElement): string | null {
        if (typeof idOrEl === 'string') return registry.has(idOrEl) ? idOrEl : null;
        let found: string | null = null;
        registry.forEach((entry, key) => { if (entry.el === idOrEl) found = key; });
        return found;
    }

    /** Display label: explicit title › header title element › header text › id. */
    function panelTitle(entry: PanelEntry, id: string): string {
        if (entry.title) return entry.title;
        const titleEl = entry.el.querySelector('.' + PANEL_TITLE_CLASS) as HTMLElement | null;
        const fromTitle = titleEl?.textContent?.trim();
        if (fromTitle) return fromTitle;
        const headEl = entry.el.querySelector('.' + PANEL_HEADER_CLASS) as HTMLElement | null;
        const fromHead = headEl?.textContent?.trim();
        return fromHead || id;
    }

    function list(): PanelInfo[] {
        const out: PanelInfo[] = [];
        registry.forEach((entry, id) => {
            const dock = docks.get(entry.position);
            out.push({
                id,
                el: entry.el,
                position: entry.position,
                height: entry.el.offsetHeight,
                collapsed: !!dock?.collapsed,
                panelCollapsed: !!entry.selfCollapsed,
                hidden: entry.el.style.display === 'none',
                title: panelTitle(entry, id),
            });
        });
        return out;
    }

    function setHidden(idOrEl: string | HTMLElement, hidden: boolean): void {
        const id = resolveId(idOrEl);
        if (id == null) return;
        const entry = registry.get(id)!;
        const dock = docks.get(entry.position);
        if (dock) setPanelHidden(dock, entry.el, hidden);
    }

    function isHidden(idOrEl: string | HTMLElement): boolean {
        const id = resolveId(idOrEl);
        if (id == null) return false;
        return registry.get(id)!.el.style.display === 'none';
    }

    function on(
        event: 'change' | 'add' | 'remove',
        cb: ChangeListener | AddListener | RemoveListener,
    ): () => void {
        if (typeof cb !== 'function') return () => undefined;
        if (event === 'add') {
            const c = cb as AddListener;
            addListeners.add(c);
            return () => addListeners.delete(c);
        }
        if (event === 'remove') {
            const c = cb as RemoveListener;
            removeListeners.add(c);
            return () => removeListeners.delete(c);
        }
        if (event === 'change') {
            const c = cb as ChangeListener;
            listeners.add(c);
            return () => listeners.delete(c);
        }
        return () => undefined;
    }

    function recalc(): void {
        ensureStylesheet();
    }

    /** Fill a host with a string (innerHTML) or a DOM node. */
    function setContent(host: HTMLElement, content?: string | Node): void {
        if (content == null) return;
        if (typeof content === 'string') host.innerHTML = content;
        else host.appendChild(content);
    }

    function create(opts?: PanelTemplateOptions): TemplatedPanel {
        const o = opts || {};
        ensureStylesheet();

        const el = document.createElement('div');
        el.className = PANEL_CLASS + (o.className ? ' ' + o.className : '');

        const header = document.createElement('div');
        header.className = PANEL_HEADER_CLASS;

        // No drag grip: the whole header is the drag handle, so it was decoration
        // occupying the most reachable corner of the panel. That slot now holds the
        // per-panel expand/collapse button, inserted by attachPanelToggle() during
        // register() so bespoke panels get one too.

        /*
         * The title is NOT rendered in the header.
         *
         * Panels are narrow and their headers already carry the controls that
         * matter; a repeated name is the least useful thing competing for that
         * space, and it was inconsistent besides — a panel supplying its own
         * `header` never showed one, so "Generated HTML" had a visible label
         * while the CSS Panel did not.
         *
         * The name is still carried, in the two places it earns its room:
         * the collapse button's tooltip, and a rotated tag shown only while
         * the panel is collapsed (see attachPanelToggle). Both come from the
         * SAME stored title, so every panel behaves identically whether or not
         * it supplies a bespoke header.
         */
        if (o.header != null) {
            setContent(header, o.header);
        }

        // Optional close (✕) button — top-right of the header.
        let closeBtn: HTMLButtonElement | null = null;
        const showClose = o.closable ?? typeof o.onClose === 'function';
        if (showClose) {
            closeBtn = document.createElement('button');
            closeBtn.className = PANEL_CLOSE_CLASS;
            closeBtn.type = 'button';
            closeBtn.setAttribute('aria-label', 'Close panel');
            closeBtn.textContent = '✕'; // ✕
            header.appendChild(closeBtn);
        }

        const body = document.createElement('div');
        body.className = PANEL_BODY_CLASS + (o.flushBody ? ' ' + PANEL_BODY_CLASS + '--flush' : '');
        setContent(body, o.body);

        // Optional footer — styled like the header, below the body.
        let footer: HTMLElement | null = null;
        if (o.footer != null) {
            footer = document.createElement('div');
            footer.className = PANEL_FOOTER_CLASS;
            setContent(footer, o.footer);
        }

        el.appendChild(header);
        el.appendChild(body);
        if (footer) el.appendChild(footer);

        const handle = register(el, o);

        // The whole header is the drag handle (the grip is just a visual cue).
        wireHeaderDrag(header, el);
        wireCollapsedClickToExpand(el);

        if (closeBtn) {
            const closeMode = o.closeMode === 'destroy' ? 'destroy' : 'hide';
            closeBtn.addEventListener('click', () => {
                // The registry owns the action + persistence. The onClose hook is a
                // side-effect (cleanup/logging) only — run it first, then act.
                try {
                    o.onClose?.();
                } finally {
                    if (closeMode === 'destroy') {
                        handle?.unregister();
                        el.remove();
                    } else {
                        // 'hide' (default): persist hidden; panel stays registered so
                        // the host's panel manager can re-show it. Survives reload.
                        handle?.setHidden(true);
                    }
                }
            });
        }

        return { handle, el, header, body, footer };
    }

    function setEnabledPositions(positions: DockPosition[]): void {
        const next = ALL_POSITIONS.filter((p) => positions.includes(p));
        // Always keep at least one position enabled so panels have a home.
        enabledPositions = next.length ? next : ['bottom'];
        // Relocate any panel now living in a disabled / disallowed dock.
        registry.forEach((entry) => {
            const dest = resolvePosition(entry.position, entry.allowed);
            if (dest !== entry.position) {
                const destDock = docks.get(dest) || ensureDock(dest, {});
                movePanelTo(entry.el, dest, orderedVisiblePanels(destDock).length);
            }
        });
        // Remove now-empty disabled docks entirely (don't leave them as drop targets).
        ALL_POSITIONS.forEach((p) => {
            if (enabledPositions.includes(p)) return;
            const d = docks.get(p);
            if (d && rowPanels(d).length === 0) { d.el.remove(); docks.delete(p); }
        });
        emitChange();
    }

    const api: BrxCommonPanels = { register, create, unregister, setHidden, isHidden, setPanelCollapsed, isPanelCollapsed, setAccordionMode, isAccordionMode, setDockAutoCollapse, isDockAutoCollapse, setEnabledPositions, recalc, list, on, version: VERSION , setLabels};
    window.BRX_Common = window.BRX_Common || {};
    window.BRX_Common.panels = api;
    window.BRX_Common.tooltip = { attach: attachTip };

    // ── Readiness (load-order-safe AND wrapper-safe) ─────────────────────────
    // "Ready" means the preview wrapper exists, so a consumer's create()/register()
    // in an onReady callback (or ready-event handler) always finds a dock. The
    // wrapper usually doesn't exist at script-eval time (builder still booting), so
    // both the onReady drain and the brx-common:ready event are deferred to the
    // moment the wrapper appears — NOT fired at install.
    const runReady = (cb: BrxReadyCallback): void => {
        try { cb(api); } catch (e) { console.error('[brx-common] onReady callback failed', e); }
    };
    let ready = false;
    const pendingReady: BrxReadyCallback[] = [];
    const scheduleReady = (cb: BrxReadyCallback): void => {
        if (ready) runReady(cb); else pendingReady.push(cb);
    };
    const fireReady = (): void => {
        if (ready) return;
        ready = true;
        // Drain queued onReady callbacks (pushed before the wrapper was ready)…
        pendingReady.splice(0).forEach(runReady);
        // …then dispatch the DOM event for addEventListener-based consumers.
        try {
            window.dispatchEvent(new CustomEvent(BRX_COMMON_READY_EVENT, { detail: { version: VERSION } }));
        } catch {
            /* CustomEvent unsupported — consumers fall back to the sync existence check */
        }
    };

    // Load-order-safe queue: consumers can push to `window.BRX_Common.onReady`
    // BEFORE this script loads (the idempotent guard only checks `.panels`, so a
    // pre-seeded queue never blocks the real registry). Route queued + future
    // pushes through scheduleReady so they run once the wrapper is ready, in order.
    const bc = window.BRX_Common as { onReady?: BrxReadyCallback[] | { push(cb: BrxReadyCallback): void } };
    const queued: BrxReadyCallback[] = Array.isArray(bc.onReady) ? bc.onReady.slice() : [];
    bc.onReady = { push: (cb: BrxReadyCallback): void => scheduleReady(cb) };
    queued.forEach(scheduleReady);

    // ── Bootstrap ───────────────────────────────────────────────────────────
    // The preview/wrapper may not exist yet at script-eval time (builder booting).
    if (getWrapper()) {
        ensureStylesheet();
        fireReady();
    } else if (typeof MutationObserver !== 'undefined') {
        const boot = new MutationObserver(() => {
            if (getWrapper()) {
                boot.disconnect();
                ensureStylesheet();
                fireReady();
            }
        });
        boot.observe(document.documentElement, { childList: true, subtree: true });
    } else {
        // No MutationObserver (very old host) — don't strand consumers; fire now.
        fireReady();
    }
})();
