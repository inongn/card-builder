import { useEffect, useRef } from 'react';
import type { Dialog } from 'mdui/components/dialog.js';
import { useLocale } from '../i18n';
import { useElementEvent } from './useElementEvent';
import 'mdui/components/button.js';
import 'mdui/components/dialog.js';

export interface ConfirmDialogProps {
    open: boolean;
    headline: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
    /** Closes without confirming: the Cancel button, Escape, or a click on the scrim. */
    onCancel: () => void;
}

/** An M3 basic dialog asking for confirmation of a destructive action: a headline, a sentence, Cancel and the confirming action. */
export function ConfirmDialog({ open, headline, description, confirmLabel, onConfirm, onCancel }: ConfirmDialogProps) {
    const { t } = useLocale();
    const ref = useRef<Dialog>(null);

    useEffect(() => {
        if (ref.current) ref.current.open = open;
    }, [open]);
    useElementEvent(ref, 'close', onCancel);

    return (
        <mdui-dialog ref={ref} headline={headline} description={description} close-on-overlay-click close-on-esc className="confirm-dialog">
            <mdui-button slot="action" variant="text" onClick={onCancel}>{t('common.cancel', 'Cancel')}</mdui-button>
            <mdui-button slot="action" variant="filled" onClick={onConfirm}>{confirmLabel}</mdui-button>
        </mdui-dialog>
    );
}
