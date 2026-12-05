import type { Recipe } from '../engine/recipe';
import type { CharacterId } from './characterRepository';
import type { NavigationState, View } from './navigation';
import type { Store } from './store';

/** What a hash route names. `step` is the builder's selected category (null when none is selected). */
export type Route =
    | { view: 'dashboard' }
    | { view: 'builder'; step: string | null }
    | { view: 'play' | 'print'; id: string };

const DASHBOARD: Route = { view: 'dashboard' };

/**
 * Parses a `location.hash`. Empty, `#` and `#/` are the dashboard; a hash that matches no route gives null
 * (the caller falls back to the dashboard and rewrites the URL).
 */
export function parseRoute(hash: string): Route | null {
    const path = hash.replace(/^#/, '');
    if (path === '' || path === '/') return DASHBOARD;
    const [head, arg, ...extra] = path.replace(/^\//, '').split('/');
    if (extra.length > 0) return null;
    if (head === 'builder') return { view: 'builder', step: arg ? decode(arg) : null };
    if ((head === 'play' || head === 'print') && arg) {
        const id = decode(arg);
        return id ? { view: head, id } : null;
    }
    return null;
}

function decode(part: string): string | null {
    try {
        return decodeURIComponent(part);
    } catch {
        return null;
    }
}

export function formatRoute(route: Route): string {
    switch (route.view) {
        case 'dashboard': return '#/';
        case 'builder': return route.step ? `#/builder/${encodeURIComponent(route.step)}` : '#/builder';
        default: return `#/${route.view}/${encodeURIComponent(route.id)}`;
    }
}

type RouteState = Pick<NavigationState, 'view' | 'selectedCategory' | 'loadedCharacterId'>;

/** The route a navigation state is shown at; null when the state has no URL (a play/print view without a character). */
export function routeOf(state: RouteState): Route | null {
    switch (state.view) {
        case 'dashboard': return DASHBOARD;
        case 'builder': return { view: 'builder', step: state.selectedCategory };
        default: return state.loadedCharacterId === null ? null : { view: state.view, id: String(state.loadedCharacterId) };
    }
}

// ---- Builder draft (kept across a refresh in sessionStorage)

export interface BuilderDraft {
    recipe: Recipe;
    builderSource: View;
    isNewCharacterCreation: boolean;
    loadedCharacterId: CharacterId | null;
}

export interface DraftStorage {
    read(): BuilderDraft | null;
    write(draft: BuilderDraft): void;
    clear(): void;
}

export const DRAFT_KEY = 'aspida_builder_draft';
const VIEWS: readonly View[] = ['dashboard', 'builder', 'play', 'print'];

export function createDraftStorage(storage: { get(key: string): string | null; set(key: string, value: string): unknown; remove(key: string): void }): DraftStorage {
    return {
        read() {
            const raw = storage.get(DRAFT_KEY);
            if (!raw) return null;
            try {
                const v = JSON.parse(raw) as Partial<BuilderDraft> | null;
                const recipe = v?.recipe;
                if (!v || !recipe || typeof recipe !== 'object' || !recipe.inputs || !recipe.slots) return null;
                const id = v.loadedCharacterId;
                return {
                    recipe,
                    builderSource: VIEWS.includes(v.builderSource as View) ? (v.builderSource as View) : 'dashboard',
                    isNewCharacterCreation: v.isNewCharacterCreation === true,
                    loadedCharacterId: typeof id === 'string' || typeof id === 'number' ? id : null,
                };
            } catch {
                return null;
            }
        },
        write: draft => { storage.set(DRAFT_KEY, JSON.stringify(draft)); },
        clear: () => { storage.remove(DRAFT_KEY); },
    };
}

// ---- Navigation store <-> URL

/** The browser side of the router: a hash plus a history whose entries carry a number. */
export interface RouterEnv {
    hash(): string;
    /** Number stored on the current history entry; null when the entry was not made by the router. */
    entry(): number | null;
    /** Adds a history entry. */
    push(hash: string, entry: number): void;
    /** Rewrites the current entry; a null hash keeps the URL. */
    replace(hash: string | null, entry: number): void;
    back(): void;
    /** Calls the listener when the user moves through history or edits the hash. */
    subscribe(listener: () => void): () => void;
}

export interface SavedTarget { id: CharacterId; recipe: Recipe }

export interface RouterDeps {
    nav: Store<NavigationState>;
    env: RouterEnv;
    /** Looks a stored or sample character up by the id in the URL. */
    find(id: string): Promise<SavedTarget | undefined>;
    /** Loads a recipe into the character session. */
    loadRecipe(recipe: Recipe): void;
    drafts: DraftStorage;
}

export interface Router {
    /** Shows the route the URL names (restoring a character or draft), then keeps store and URL in step. */
    start(): Promise<void>;
    /** Back to `view` through history when the previous entry is that view; otherwise runs `fallback`. */
    goBackTo(view: View, fallback: () => void): void;
    stop(): void;
}

/**
 * Keeps the navigation store and the URL hash in step. A view change pushes a history entry; any other change to
 * the route (the builder step) replaces the current one. Dialogs never reach the URL.
 */
export function createRouter({ nav, env, find, loadRecipe, drafts }: RouterDeps): Router {
    let started = false;
    let applying = 0;
    let generation = 0;
    let lastView: View = nav.getState().view;
    let lastHash = env.hash();
    let current = env.entry();
    const previousOf = new Map<number, number>();
    const viewOf = new Map<number, View>();
    const unsubscribers: Array<() => void> = [];

    const note = () => { if (current !== null) viewOf.set(current, nav.getState().view); };

    /** Sets the store to `route`; false when the route cannot be shown. */
    async function show(route: Route): Promise<boolean> {
        const state = nav.getState();
        if (route.view === 'dashboard') {
            nav.setState(s => ({ ...s, view: 'dashboard' }));
            return true;
        }
        if (route.view === 'builder') {
            // A character already in the session (back/forward within the page) needs no restoring
            if (state.loadedCharacterId !== null) {
                nav.setState(s => ({ ...s, view: 'builder', selectedCategory: route.step ?? s.selectedCategory }));
                return true;
            }
            const draft = drafts.read();
            if (!draft) return false;
            loadRecipe(draft.recipe);
            nav.setState(s => ({
                ...s,
                view: 'builder',
                selectedCategory: route.step ?? s.selectedCategory,
                builderSource: draft.builderSource,
                isNewCharacterCreation: draft.isNewCharacterCreation,
                loadedCharacterId: draft.loadedCharacterId,
            }));
            return true;
        }
        const target = await find(route.id);
        if (!target) return false;
        // Keep what the session holds when it already is this character (the builder's unsaved edits stay visible)
        if (state.loadedCharacterId === null || String(state.loadedCharacterId) !== route.id) loadRecipe(target.recipe);
        nav.setState(s => ({ ...s, view: route.view, loadedCharacterId: target.id, isNewCharacterCreation: false }));
        return true;
    }

    async function apply(hash: string): Promise<void> {
        const mine = ++generation;
        const route = parseRoute(hash);
        applying++;
        let ok = false;
        try {
            ok = route ? await show(route).catch(() => false) : false;
        } finally {
            applying--;
        }
        if (mine !== generation) return;
        if (!ok) {
            nav.setState(s => ({ ...s, view: 'dashboard' }));
            env.replace('#/', current ?? 0);
            lastHash = env.hash();
        }
        lastView = nav.getState().view;
        note();
    }

    /** The store changed: mirror it into the URL. */
    function onStore(): void {
        if (applying > 0) return;
        const state = nav.getState();
        const route = routeOf(state);
        if (!route) return;
        const wanted = formatRoute(route);
        const shown = parseRoute(env.hash());
        if (shown && formatRoute(shown) === wanted) {
            lastView = state.view;
            note();
            return;
        }
        if (state.view !== lastView) {
            const entry = (current ?? Date.now()) + 1;
            if (current !== null) previousOf.set(entry, current);
            current = entry;
            env.push(wanted, entry);
        } else {
            current ??= 0;
            env.replace(wanted, current);
        }
        lastHash = env.hash();
        lastView = state.view;
        note();
    }

    /** The user moved through history or edited the hash. */
    function onUrl(): void {
        current = env.entry();
        const hash = env.hash();
        if (hash === lastHash) return;
        lastHash = hash;
        void apply(hash);
    }

    return {
        async start() {
            if (started) return;
            started = true;
            if (current === null) {
                current = 0;
                env.replace(null, current);
            }
            await apply(env.hash());
            lastHash = env.hash();
            unsubscribers.push(nav.subscribe(onStore), env.subscribe(onUrl));
        },
        goBackTo(view, fallback) {
            const previous = current === null ? undefined : previousOf.get(current);
            if (previous !== undefined && viewOf.get(previous) === view) env.back();
            else fallback();
        },
        stop() {
            for (const u of unsubscribers.splice(0)) u();
            started = false;
        },
    };
}

/** The router `startRouting` created; null before boot and in tests. */
let active: Router | null = null;
export const setActiveRouter = (router: Router | null): void => { active = router; };

/** The in-app "back" arrows: goes back in history when the previous entry is `view`, otherwise navigates to it. */
export function goBackTo(view: View, fallback: () => void = () => {}): void {
    if (active) active.goBackTo(view, fallback);
    else fallback();
}
