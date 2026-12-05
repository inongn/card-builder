import React from 'react';
import type { Character } from '../../engine/build';
import 'mdui/components/icon.js';

/** One entry of `portraits/metadata.json`. */
interface PortraitMeta {
    filename: string;
    species?: string;
}

// Portrait presets for character creation (preset selection only)
export const PortraitPicker = ({ localValue, onUpdate, characterData }: { localValue: unknown; onUpdate: (url: string) => void; characterData: Character }) => {
    const [portraits, setPortraits] = React.useState<PortraitMeta[]>([]);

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

    if (portraits.length === 0) {
        return null;
    }

    return (
        <div className="input-pane-body portrait-picker">
            <div>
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
            </div>
        </div>
    );
};
