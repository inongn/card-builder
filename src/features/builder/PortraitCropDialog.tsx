import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react';
import type { Dialog } from 'mdui/components/dialog.js';
import type { Slider } from 'mdui/components/slider.js';
import { useLocale } from '../../i18n';
import { useElementEvent } from '../../ui/useElementEvent';
import { MAX_ZOOM, initialCrop, moveCrop, zoomCrop } from './portraitCrop';
import type { Crop } from './portraitCrop';
import 'mdui/components/button.js';
import 'mdui/components/dialog.js';
import 'mdui/components/slider.js';

export interface PortraitCropDialogProps {
    picture: HTMLImageElement;
    onDone: (crop: Crop) => void;
    onCancel: () => void;
}

/** Share of the crop an arrow key moves. */
const KEY_STEP = 0.05;
const KEY_MOVES: Record<string, [number, number]> = {
    ArrowLeft: [-KEY_STEP, 0], ArrowRight: [KEY_STEP, 0], ArrowUp: [0, -KEY_STEP], ArrowDown: [0, KEY_STEP],
};

/** An M3 basic dialog that picks the square of an uploaded picture to keep: drag (or arrow keys) to move, a slider to zoom. */
export function PortraitCropDialog({ picture, onDone, onCancel }: PortraitCropDialogProps) {
    const { t } = useLocale();
    const dialogRef = useRef<Dialog>(null);
    const lastPoint = useRef({ x: 0, y: 0 });
    const size = { width: picture.naturalWidth, height: picture.naturalHeight };
    const [crop, setCrop] = useState(() => initialCrop(size));

    useEffect(() => {
        if (dialogRef.current) dialogRef.current.open = true;
    }, []);
    useElementEvent(dialogRef, 'close', onCancel);

    const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (!e.isPrimary) return;
        lastPoint.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const shown = e.currentTarget.clientWidth;
        const dx = lastPoint.current.x - e.clientX;
        const dy = lastPoint.current.y - e.clientY;
        lastPoint.current = { x: e.clientX, y: e.clientY };
        // The picture follows the pointer, so the crop moves the other way
        setCrop(c => moveCrop(size, c, dx * c.side / shown, dy * c.side / shown));
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        const move = KEY_MOVES[e.key];
        if (!move) return;
        e.preventDefault();
        setCrop(c => moveCrop(size, c, move[0] * c.side, move[1] * c.side));
    };

    const pct = (v: number) => `${(v / crop.side) * 100}%`;
    const placement = {
        '--portrait-crop-left': pct(-crop.x),
        '--portrait-crop-top': pct(-crop.y),
        '--portrait-crop-width': pct(size.width),
        '--portrait-crop-height': pct(size.height),
    } as CSSProperties;

    return (
        <mdui-dialog ref={dialogRef} headline={t('builder.cropPortrait')} close-on-esc>
            <div className="portrait-crop">
                <p className="portrait-crop__hint" id="portrait-crop-hint">{t('builder.cropPortraitHint')}</p>
                <div
                    className="portrait-crop__frame"
                    role="group"
                    tabIndex={0}
                    aria-label={t('builder.cropPortrait')}
                    aria-describedby="portrait-crop-hint"
                    style={placement}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onKeyDown={handleKeyDown}
                >
                    <img src={picture.src} alt="" draggable={false} className="portrait-crop__img" />
                </div>
                <mdui-slider
                    className="portrait-crop__zoom"
                    aria-label={t('builder.zoom')}
                    min={1}
                    max={MAX_ZOOM}
                    step={0.01}
                    value={1}
                    nolabel
                    onInput={e => {
                        const zoom = (e.currentTarget as unknown as Slider).value;
                        setCrop(c => zoomCrop(size, c, zoom));
                    }}
                />
            </div>
            <mdui-button slot="action" variant="text" onClick={onCancel}>{t('common.cancel')}</mdui-button>
            <mdui-button slot="action" variant="text" onClick={() => onDone(crop)}>{t('builder.usePortrait')}</mdui-button>
        </mdui-dialog>
    );
}
