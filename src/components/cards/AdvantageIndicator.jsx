import React, { memo } from 'react';
import { useLocale } from '../../i18n';

export const AdvantageIndicator = memo(({ type, value }) => {
    const { term } = useLocale();
    const advChar = term('advantage', 'adv', 'A');

    return (
        <div className={`adv-dis-indicator ${type}`}>
            {type === 'adv' ? advChar : type === 'dis' ? term('advantage', 'dis', 'D') : type === 'min' ? '>' : ''}
            {type === 'min' && <span>{value}</span>}
        </div>
    );
});
