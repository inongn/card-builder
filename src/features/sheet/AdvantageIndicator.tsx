import { memo } from 'react';
import { useLocale } from '../../i18n';

export interface AdvantageIndicatorProps {
    /** Advantage, disadvantage, or a minimum roll (`value`). */
    type: 'adv' | 'dis' | 'min';
    value?: number;
}

export const AdvantageIndicator = memo(({ type, value }: AdvantageIndicatorProps) => {
    const { term } = useLocale();
    const advChar = term('advantage', 'adv', 'A');

    return (
        <div className={`adv-dis-indicator adv-dis-indicator--${type}`}>
            {type === 'adv' ? advChar : type === 'dis' ? term('advantage', 'dis', 'D') : type === 'min' ? '>' : ''}
            {type === 'min' && <span>{value}</span>}
        </div>
    );
});
