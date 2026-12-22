import { useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import type { Dialog } from 'mdui/components/dialog.js';
import type { Character } from '../../engine/build';
import type { Recipe } from '../../engine/recipe';
import { useFlash } from '../../ui/useFlash';
import { isUploadedPortrait, withoutUploadedPortrait } from '../../app/portraits';
import { encodeRecipe } from '../../app/recipeCodec';
import { useLocale } from '../../i18n';
import { getAssetUrl } from '../../ui/artwork';
import 'mdui/components/dialog.js';
import 'mdui/components/button.js';
import 'mdui/components/button-icon.js';
import 'mdui/components/icon.js';

type Obj = Record<string, unknown>;

interface ExportRecipeDialogProps {
    open: boolean;
    onClose?: () => void;
    /** The built character; only name, class, level and image (from `meta`) are shown. */
    character?: Character | null;
    /** The recipe to encode. */
    recipe?: Recipe | null;
}

export const ExportRecipeDialog = ({ open, onClose, character, recipe }: ExportRecipeDialogProps) => {
    const { t } = useLocale();
    const dialogRef = useRef<Dialog>(null);
    const [encodedCode, setEncodedCode] = useState('');
    const [copied, flashCopied] = useFlash(false, 2500);
    const [error, setError] = useState<string | null>(null);

    const subject: Obj = character ?? {};
    const meta = (subject.meta ?? {}) as Obj;
    const charRecipe = recipe;
    const charName = (subject.name || meta.name || 'Character') as string;
    const charClass = (subject.class || meta.class || '') as string;
    const charSub = (subject.sub || meta.sub || '') as string;
    const charLevel = (subject.level || meta.level || 1) as number;
    const charImage = (subject.image || meta.image) as string | undefined;
    const heroImage = charImage ? getAssetUrl(charImage) : null;

    useEffect(() => {
        if (dialogRef.current) {
            dialogRef.current.open = open;
        }
    }, [open]);

    useEffect(() => {
        if (!open || !charRecipe) return;

        let isCancelled = false;

        encodeRecipe(withoutUploadedPortrait(charRecipe))
            .then(code => {
                if (!isCancelled) {
                    setEncodedCode(code);
                }
            })
            .catch(err => {
                if (!isCancelled) {
                    setError((err instanceof Error && err.message) || 'Failed to encode recipe');
                }
            });

        return () => {
            isCancelled = true;
        };
    }, [open, charRecipe]);

    const isLoading = open && !encodedCode && !error;

    const handleCopy = async () => {
        if (!encodedCode) return;
        try {
            if (navigator?.clipboard?.writeText) {
                await navigator.clipboard.writeText(encodedCode);
            } else {
                const textarea = document.createElement('textarea');
                textarea.value = encodedCode;
                document.body.appendChild(textarea);
                textarea.select();
                document.execCommand('copy');
                document.body.removeChild(textarea);
            }
            flashCopied(true);
        } catch (e) {
            console.error('Failed to copy to clipboard', e);
        }
    };

    const handleSelectAll = (e: MouseEvent<HTMLTextAreaElement>) => {
        e.currentTarget.select();
    };

    const initials = charName
        ? charName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
        : 'C';

    return (
        <mdui-dialog
            ref={dialogRef}
            className="recipe-dialog export-recipe-dialog"
            headline="Export Character Recipe"
        >
            <div className="recipe-dialog__content">
                {/* Character Header Preview */}
                <div className="recipe-dialog__hero">
                    <div className="recipe-dialog__avatar">
                        {heroImage ? (
                            <img src={heroImage} alt={charName} className="recipe-dialog__avatar-img" />
                        ) : (
                            <div className="recipe-dialog__avatar-fallback">{initials}</div>
                        )}
                    </div>
                    <div className="recipe-dialog__details">
                        <h3 className="recipe-dialog__title">{charName}</h3>
                        <p className="recipe-dialog__subtitle">
                            Level {charLevel} {[charSub, charClass].filter(Boolean).join(' ')}
                        </p>
                    </div>
                </div>

                <p className="recipe-dialog__desc">
                    This compact alphanumeric code contains all choices, abilities, and items for this character.
                    You can share it anywhere or import it on any device.
                </p>

                {isUploadedPortrait(charImage) && <p className="recipe-dialog__desc">{t('share.uploadedPortraitNote')}</p>}

                {/* Code Display Area */}
                <div className="recipe-code-box">
                    <div className="recipe-code-box__header">
                        <span className="recipe-code-box__label">
                            <mdui-icon name="qr_code_2" className="recipe-icon recipe-icon--label"></mdui-icon>
                            Alphanumeric Code
                        </span>
                        {encodedCode && (
                            <span className="recipe-code-box__badge">
                                {encodedCode.length} chars • Base62
                            </span>
                        )}
                    </div>

                    {isLoading ? (
                        <div className="recipe-code-box__loading">
                            Generating encoded string...
                        </div>
                    ) : error ? (
                        <div className="recipe-code-box__error">{error}</div>
                    ) : (
                        <textarea
                            readOnly
                            value={encodedCode}
                            onClick={handleSelectAll}
                            className="recipe-code-box__textarea"
                            rows={5}
                            spellCheck={false}
                        />
                    )}
                </div>
            </div>

            <mdui-button slot="action" variant="text" onClick={onClose}>
                Close
            </mdui-button>
            <mdui-button
                slot="action"
                variant="filled"
                icon={copied ? "check" : "content_copy"}
                onClick={handleCopy}
                disabled={isLoading || !encodedCode ? true : undefined}
                className={copied ? "btn-success" : ""}
            >
                {copied ? 'Copied!' : 'Copy Code'}
            </mdui-button>
        </mdui-dialog>
    );
};
