import React from 'react';
import type { Character } from '../../engine/build';
import { isUploadedPortrait, portraits as uploads } from '../../app/portraits';
import { useSync } from '../../app/sync';
import { useLocale } from '../../i18n';
import { getAssetUrl } from '../../ui/artwork';
import { PortraitCropDialog } from './PortraitCropDialog';
import { loadPicture, renderPortrait } from './portraitCrop';
import type { Crop } from './portraitCrop';
import 'mdui/components/button.js';
import 'mdui/components/icon.js';

/** One entry of `portraits/metadata.json`. */
interface PortraitMeta {
    filename: string;
    species?: string;
}

type UploadError = 'portraitUnreadable' | 'portraitNoRoom';

/** Picks the character's portrait: an uploaded picture, kept on this device, or one of the presets of the species. */
export const PortraitPicker = ({ localValue, onUpdate, characterData }: { localValue: unknown; onUpdate: (url: string) => void; characterData: Character }) => {
    const [portraits, setPortraits] = React.useState<PortraitMeta[]>([]);
    const { t } = useLocale();
    const synced = useSync(v => v.player !== null);
    const fileRef = React.useRef<HTMLInputElement>(null);
    const [picture, setPicture] = React.useState<HTMLImageElement | null>(null);
    const [error, setError] = React.useState<UploadError | null>(null);
    // The last upload stays on offer while the pane is open, so trying a preset does not lose it
    const [upload, setUpload] = React.useState<string | null>(null);
    const chosenUpload = isUploadedPortrait(localValue) ? localValue : upload;
    const uploadUrl = chosenUpload && getAssetUrl(chosenUpload);
    const uploadActive = localValue === chosenUpload;

    const species = String(characterData?.meta?.species || '');

    React.useEffect(() => {
        const base = import.meta.env.BASE_URL || '/';
        const url = (base.endsWith('/') ? base : base + '/') + 'portraits/metadata.json';
        fetch(url)
            .then(r => r.json())
            .then((data: unknown) => {
                if (!Array.isArray(data)) return;
                const speciesName = species.trim().toLowerCase();
                const all = data as PortraitMeta[];
                const filtered = (speciesName
                    ? all.filter(p => (p.species || '').toLowerCase() === speciesName)
                    : all).map(p => ({
                        ...p,
                        filename: p.filename.replace(/\.(jpg|jpeg|png)$/i, '.webp')
                    }));
                setPortraits(filtered);
            })
            .catch(() => setPortraits([]));
    }, [species]);

    const base = import.meta.env.BASE_URL || '/';
    const portraitsBase = (base.endsWith('/') ? base : base + '/') + 'portraits/';

    const closeCrop = () => {
        if (picture) URL.revokeObjectURL(picture.src);
        setPicture(null);
    };

    const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        // Cleared so that picking the same file again still reports a change
        e.target.value = '';
        if (!file) return;
        setError(null);
        try {
            setPicture(await loadPicture(file));
        } catch {
            setError('portraitUnreadable');
        }
    };

    const handleCropped = (crop: Crop) => {
        if (!picture) return;
        const ref = uploads.add(renderPortrait(picture, crop));
        closeCrop();
        if (!ref) {
            setError('portraitNoRoom');
            return;
        }
        setUpload(ref);
        onUpdate(ref);
    };

    return (
        <div className="input-pane-body portrait-picker">
            <div className="portrait-picker__upload">
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={handleFile} />
                <mdui-button variant="tonal" icon="add_photo_alternate" onClick={() => fileRef.current?.click()}>
                    {t('builder.uploadPortrait')}
                </mdui-button>
                <p className="portrait-picker__note">{t(synced ? 'builder.uploadPortraitNoteSynced' : 'builder.uploadPortraitNote')}</p>
                {error && <p role="alert" className="portrait-picker__note portrait-picker__note--error">{t(`builder.${error}`)}</p>}
            </div>
            {uploadUrl && (
                <div>
                    <div className="section-title portrait-picker__title">{t('builder.uploadedPortrait')}</div>
                    <div className="portrait-picker__grid">
                        <button
                            type="button"
                            className={`portrait-picker__item portrait-picker__item--upload ${uploadActive ? 'is-active' : ''}`}
                            aria-label={t('builder.uploadedPortrait')}
                            aria-pressed={uploadActive}
                            onClick={() => {
                                setUpload(chosenUpload);
                                onUpdate(uploadActive ? '' : chosenUpload);
                            }}
                        >
                            <img src={uploadUrl} alt="" className="portrait-picker__img" />
                            {uploadActive && <mdui-icon name="check_circle" className="icon-primary portrait-picker__check"></mdui-icon>}
                        </button>
                    </div>
                </div>
            )}
            {portraits.length > 0 && <div>
                <div className="section-title portrait-picker__title">
                    {species ? `${species} Portraits` : 'Select Portrait'}
                </div>
                <div className="portrait-picker__grid">
                    {portraits.map((p, i) => {
                        const url = portraitsBase + p.filename;
                        const isActive = localValue === url;
                        return (
                            <div
                                key={i}
                                className={`portrait-picker__item ${isActive ? 'is-active' : ''}`}
                                onClick={() => onUpdate(isActive ? '' : url)}
                                title={p.filename.replace(/\.webp$/, '').replace(/_/g, ' ')}
                            >
                                <img
                                    src={url}
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                    className="portrait-picker__img"
                                />
                                {isActive && <mdui-icon name="check_circle" className="icon-primary portrait-picker__check"></mdui-icon>}
                            </div>
                        );
                    })}
                </div>
            </div>}
            {picture && <PortraitCropDialog picture={picture} onDone={handleCropped} onCancel={closeCrop} />}
        </div>
    );
};
