import { useEffect, useMemo, useRef, useState } from 'react';
import type { NavigationDrawer } from 'mdui/components/navigation-drawer.js';
import * as actions from '../../app/actions';
import { useCharacter, useSession } from '../../app/characterSession';
import { closeDebug, useDialogs } from '../../app/dialogs';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { useElementEvent } from '../../ui/useElementEvent';
import { useFlash } from '../../ui/useFlash';

import 'mdui/components/navigation-drawer.js';
import 'mdui/components/button.js';
import 'mdui/components/button-icon.js';
import 'mdui/components/icon.js';
import 'mdui/components/tabs.js';
import 'mdui/components/tab.js';

type Subject = 'recipe' | 'character';

/** Developer console, presented as an M3 modal side sheet (mdui has no side sheet; its right-hand navigation drawer is restyled as one): the session's recipe and character as JSON for bug reports, plus the few dev-only settings. */
export default function DebugSideSheet() {
    const open = useDialogs(s => s.debugOpen);
    const character = useCharacter();
    const recipe = useSession(s => s.recipe);
    const drawerRef = useRef<NavigationDrawer>(null);
    const [subject, setSubject] = useState<Subject>('recipe');
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [copied, flashCopied] = useFlash(false, 2000);

    useEffect(() => {
        if (drawerRef.current) drawerRef.current.open = open;
    }, [open]);
    // The drawer closes itself on backdrop click or Escape; keep the open state in step
    useElementEvent(drawerRef, 'close', closeDebug);

    const json = useMemo(
        () => (open ? JSON.stringify(subject === 'recipe' ? recipe : character, null, 2) : ''),
        [open, subject, recipe, character],
    );

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(json);
            flashCopied(true);
        } catch (err) {
            console.error('Failed to copy:', err);
        }
    };

    return (
        <mdui-navigation-drawer ref={drawerRef} modal placement="right" className="debug-sheet">
            <div className="debug-sheet__body">
                <header className="debug-sheet__header">
                    <h2 className="debug-sheet__title">Debug</h2>
                    <mdui-button-icon icon="close" aria-label="Close" onClick={closeDebug}></mdui-button-icon>
                </header>

                <section className="debug-sheet__section">
                    <div className="debug-sheet__row">
                        <mdui-tabs value={subject}>
                            <mdui-tab value="recipe" onClick={() => setSubject('recipe')}>Recipe</mdui-tab>
                            <mdui-tab value="character" onClick={() => setSubject('character')}>Character</mdui-tab>
                        </mdui-tabs>
                        <mdui-button variant="tonal" icon={copied ? 'check' : 'content_copy'} onClick={copy}>
                            {copied ? 'Copied' : 'Copy'}
                        </mdui-button>
                    </div>
                    <pre className="debug-sheet__json">{json}</pre>
                </section>

                <section className="debug-sheet__section">
                    <mdui-button variant="outlined" icon="delete_forever" onClick={() => setConfirmOpen(true)}>
                        Clear saved characters
                    </mdui-button>
                </section>

                <footer className="debug-sheet__build" data-visual-mask>
                    v{__APP_VERSION__} · {__APP_COMMIT__}
                </footer>
            </div>

            <ConfirmDialog
                open={confirmOpen}
                headline="Clear saved characters?"
                description="This deletes every saved character, on every device that shares your player code, and cannot be undone."
                confirmLabel="Clear"
                onConfirm={() => { actions.clearSavedCharacters(); setConfirmOpen(false); }}
                onCancel={() => setConfirmOpen(false)}
            />
        </mdui-navigation-drawer>
    );
}
