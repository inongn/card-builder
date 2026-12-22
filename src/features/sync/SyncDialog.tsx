import { useEffect, useRef, useState } from 'react';
import type { Dialog } from 'mdui/components/dialog.js';
import type { TextField } from 'mdui/components/text-field.js';
import { disconnectSync, syncEngine, useSync } from '../../app/sync';
import { useLocale } from '../../i18n';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { useElementEvent } from '../../ui/useElementEvent';
import 'mdui/components/button.js';
import 'mdui/components/dialog.js';
import 'mdui/components/text-field.js';
import './sync.css';

/** mdui's type redefines some attributes of `HTMLElement`, so a ref can't have it directly. */
const asField = (element: HTMLElement | null) => element as unknown as TextField | null;

/** An M3 basic dialog: asks for the player code, or shows the sync status of the one this device has. */
export function SyncDialog({ onClose }: { onClose: () => void }) {
    const { t } = useLocale();
    const dialogRef = useRef<Dialog>(null);
    const fieldRef = useRef<HTMLElement>(null);
    const player = useSync(v => v.player);
    const status = useSync(v => v.status);
    const [connecting, setConnecting] = useState(false);
    const [confirm, setConfirm] = useState<{ pending: boolean } | null>(null);

    useEffect(() => { if (dialogRef.current) dialogRef.current.open = true; }, []);
    useElementEvent(dialogRef, 'closed', onClose);
    const close = () => { if (dialogRef.current) dialogRef.current.open = false; };

    // A new code clears the message about the previous one.
    useElementEvent(fieldRef, 'input', () => asField(fieldRef.current)?.setCustomValidity(''));

    const connect = async () => {
        const field = asField(fieldRef.current);
        if (!field || connecting || !field.value.trim()) return;
        setConnecting(true);
        const result = await syncEngine.connect(field.value);
        setConnecting(false);
        if (result === 'ok') return;
        field.setCustomValidity(t(result === 'unknown' ? 'sync.unknownCode' : 'sync.noConnection'));
        field.reportValidity();
    };

    return (
        <>
            <mdui-dialog ref={dialogRef} headline={t('sync.title')} close-on-overlay-click close-on-esc className="sync-dialog">
                {player === null ? (
                    <form className="sync-dialog__content" onSubmit={e => { e.preventDefault(); void connect(); }}>
                        <p className="sync-dialog__text">{t('sync.intro')}</p>
                        <mdui-text-field
                            ref={fieldRef}
                            variant="outlined"
                            label={t('sync.code')}
                            autocapitalize="none"
                            autocomplete="off"
                            spellcheck={false}
                            onKeyDown={e => { if (e.key === 'Enter') void connect(); }}
                        ></mdui-text-field>
                    </form>
                ) : (
                    <div className="sync-dialog__content">
                        <p className="sync-dialog__text">{t('sync.syncingAs').replace('{name}', player)}</p>
                        <p className="sync-dialog__text" role="status">{t(`sync.${status}`)}</p>
                    </div>
                )}

                {player === null ? (
                    <>
                        <mdui-button slot="action" variant="text" onClick={close}>{t('common.cancel')}</mdui-button>
                        <mdui-button slot="action" variant="text" disabled={connecting || undefined} onClick={() => void connect()}>
                            {t(connecting ? 'sync.connecting' : 'sync.connect')}
                        </mdui-button>
                    </>
                ) : (
                    <>
                        <mdui-button slot="action" variant="text" onClick={() => setConfirm({ pending: syncEngine.hasPending() })}>{t('sync.remove')}</mdui-button>
                        <mdui-button slot="action" variant="text" onClick={close}>{t('common.close')}</mdui-button>
                    </>
                )}
            </mdui-dialog>
            <ConfirmDialog
                open={confirm !== null}
                headline={t('sync.removeTitle')}
                description={t(confirm?.pending ? 'sync.removePendingText' : 'sync.removeText')}
                confirmLabel={t('sync.remove')}
                onConfirm={() => { setConfirm(null); disconnectSync(); }}
                onCancel={() => setConfirm(null)}
            />
        </>
    );
}
