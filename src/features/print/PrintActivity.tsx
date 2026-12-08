import { memo, useMemo } from 'react';
import type { Character } from '../../engine/build';
import type { TraitView } from '../../engine/sheet';
import { useLocale } from '../../i18n';
import { shortenMechanic } from '../../i18n/mechanic/short';
import { ActivityMarkdown } from '../sheet/ActivityLine';
import { TermIcons } from '../sheet/TermIcons';
import { useActivityLine } from '../sheet/useActivityLine';

type Obj = Record<string, unknown>;

/** One activity on paper: its mechanic in the short print labels, with what it costs at the end of the name line. */
export const PrintActivity = memo(({ activity, char }: { activity: Obj; char: Character }) => {
    const { lang } = useLocale();
    const { name, text, resource } = useActivityLine(activity, char);
    const short = useMemo(() => shortenMechanic(text, lang), [text, lang]);
    return (
        <div className="print-flow__item">
            {resource && (
                <span className="print-flow__cost">
                    <TermIcons text={resource} />
                </span>
            )}
            <ActivityMarkdown text={short} name={name} interactive={false} lineClass="print-flow__line" extraClass="print-flow__extra" />
        </div>
    );
});

/** A trait on paper: name and description, as the last group of the activity flow. */
export const PrintTrait = memo(({ trait }: { trait: TraitView }) => (
    <div className="print-flow__item">
        <div className="print-flow__line">
            <strong>{String(trait.name)}.</strong>{' '}{String(trait.description)}
        </div>
    </div>
));
