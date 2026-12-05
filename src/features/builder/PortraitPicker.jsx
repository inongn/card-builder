import React from 'react';
import 'mdui/components/icon.js';

// Portrait presets for character creation (preset selection only)
export const PortraitPicker = ({ localValue, onUpdate, characterData }) => {
    const [portraits, setPortraits] = React.useState([]);

    const species = characterData?.meta?.species || '';

    React.useEffect(() => {
        const base = import.meta.env.BASE_URL || '/';
        const url = (base.endsWith('/') ? base : base + '/') + 'portraits/metadata.json';
        fetch(url)
            .then(r => r.json())
            .then(data => {
                if (!Array.isArray(data)) return;
                const speciesName = species.trim().toLowerCase();
                const filtered = (speciesName
                    ? data.filter(p => (p.species || '').toLowerCase() === speciesName)
                    : data).map(p => ({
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
        <div className="input-pane-body image-upload-pane">
            <div className="image-presets-section">
                <div className="section-title" style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '8px' }}>
                    {species ? `${species} Portraits` : 'Select Portrait'}
                </div>
                <div className="preset-grid">
                    {portraits.map((p, i) => {
                        const url = portraitsBase + p.filename;
                        const isActive = localValue === url;
                        return (
                            <div
                                key={i}
                                className={`preset-item ${isActive ? 'active' : ''}`}
                                onClick={() => onUpdate(isActive ? '' : url)}
                                title={p.filename.replace(/\.webp$/, '').replace(/_/g, ' ')}
                            >
                                <img
                                    src={url}
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                    className="preset-item__img"
                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                />
                                {isActive && <mdui-icon name="check_circle" class="icon-primary" style={{ fontSize: '1.5rem', position: 'absolute' }}></mdui-icon>}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};
