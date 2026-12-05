import { useEffect, useMemo, useRef, useState } from 'react';
import type { Dialog } from 'mdui/components/dialog.js';
import type { NavigationDrawer } from 'mdui/components/navigation-drawer.js';
import * as actions from '../../app/actions';
import { useCharacter, useSession } from '../../app/characterSession';
import { closeDebug, useDialogs } from '../../app/dialogs';
import { useElementEvent } from '../../ui/useElementEvent';
import { useFlash } from '../../ui/useFlash';

import 'mdui/components/navigation-drawer.js';
import 'mdui/components/button.js';
import 'mdui/components/button-icon.js';
import 'mdui/components/dialog.js';
import 'mdui/components/icon.js';
import 'mdui/components/segmented-button-group.js';
import 'mdui/components/segmented-button.js';

type Subject = 'recipe' | 'character';

/** Developer console: the session's recipe and character as JSON for bug reports, plus the few dev-only settings. */
export default function DebugDrawer() {
    const open = useDialogs(s => s.debugOpen);
    const character = useCharacter();
    const recipe = useSession(s => s.recipe);
    const drawerRef = useRef<NavigationDrawer>(null);
    const confirmRef = useRef<Dialog>(null);
    const [subject, setSubject] = useState<Subject>('recipe');
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [copied, flashCopied] = useFlash(false, 2000);

    useEffect(() => {
        if (drawerRef.current) drawerRef.current.open = open;
    }, [open]);
    // The drawer closes itself on backdrop click or Escape; keep the open state in step
    useElementEvent(drawerRef, 'close', closeDebug);

    useEffect(() => {
        if (confirmRef.current) confirmRef.current.open = confirmOpen;
    }, [confirmOpen]);
    useElementEvent(confirmRef, 'close', () => setConfirmOpen(false));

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
        <mdui-navigation-drawer ref={drawerRef} modal placement="right" className="debug-drawer-panel">
            <div className="debug-drawer">
                <header className="debug-header">
                    <h2 className="debug-title">Debug</h2>
                    <mdui-button-icon icon="close" onClick={closeDebug}></mdui-button-icon>
                </header>

                <section className="debug-section">
                    <div className="debug-row">
                        <mdui-segmented-button-group selects="single" value={subject}>
                            <mdui-segmented-button value="recipe" onClick={() => setSubject('recipe')}>Recipe</mdui-segmented-button>
                            <mdui-segmented-button value="character" onClick={() => setSubject('character')}>Character</mdui-segmented-button>
                        </mdui-segmented-button-group>
                        <mdui-button variant="tonal" icon={copied ? 'check' : 'content_copy'} onClick={copy}>
                            {copied ? 'Copied' : 'Copy'}
                        </mdui-button>
                    </div>
                    <pre className="debug-json">{json}</pre>
                </section>

                <section className="debug-section">
                    <mdui-button variant="outlined" icon="delete_forever" onClick={() => setConfirmOpen(true)}>
                        Clear saved characters
                    </mdui-button>
                </section>

                <footer className="debug-build" data-visual-mask>
                    v{__APP_VERSION__} · {__APP_COMMIT__}
                </footer>
            </div>

            <mdui-dialog
                ref={confirmRef}
                headline="Clear saved characters?"
                description="This deletes every saved character and cannot be undone."
            >
                <mdui-button slot="action" variant="text" onClick={() => setConfirmOpen(false)}>Cancel</mdui-button>
                <mdui-button slot="action" variant="filled" onClick={() => { actions.clearSavedCharacters(); setConfirmOpen(false); }}>
                    Clear
                </mdui-button>
            </mdui-dialog>
        </mdui-navigation-drawer>
    );
}
