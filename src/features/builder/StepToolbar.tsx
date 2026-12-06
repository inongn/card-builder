import { useLocale } from '../../i18n';
import 'mdui/components/button.js';
import 'mdui/components/button-icon.js';
import 'mdui/components/linear-progress.js';

export interface StepToolbarProps {
    doneSteps: number;
    totalSteps: number;
    canGoPrevious: boolean;
    onPrevious: () => void;
    showAutoPick: boolean;
    onAutoPick: () => void;
    nextLabel: string;
    nextIcon: string;
    nextDisabled: boolean;
    onNext: () => void;
}

/** Bottom toolbar of the builder: progress through the steps, Previous, Auto-pick (when the open step has a preset) and Next. */
export function StepToolbar({ doneSteps, totalSteps, canGoPrevious, onPrevious, showAutoPick, onAutoPick, nextLabel, nextIcon, nextDisabled, onNext }: StepToolbarProps) {
    const { t } = useLocale();
    const progressText = t('builder.progress', '{done} of {total} steps complete').replace('{done}', String(doneSteps)).replace('{total}', String(totalSteps));

    return (
        <footer className="step-toolbar">
            <div className="step-toolbar__progress">
                <mdui-linear-progress value={doneSteps} max={Math.max(totalSteps, 1)} aria-hidden="true"></mdui-linear-progress>
                <span className="step-toolbar__label" role="status">{progressText}</span>
            </div>
            <div className="step-toolbar__actions">
                <mdui-button-icon
                    icon="arrow_back"
                    variant="tonal"
                    className="step-toolbar__previous"
                    title={t('builder.previous', 'Previous')}
                    aria-label={t('builder.previous', 'Previous')}
                    disabled={!canGoPrevious || undefined}
                    onClick={onPrevious}
                ></mdui-button-icon>
                {showAutoPick && (
                    <mdui-button variant="tonal" icon="auto_awesome" className="step-toolbar__button" onClick={onAutoPick}>
                        {t('builder.autopick')}
                    </mdui-button>
                )}
                <mdui-button
                    key={nextLabel}
                    variant="filled"
                    end-icon={nextIcon}
                    className="step-toolbar__button step-toolbar__next"
                    disabled={nextDisabled || undefined}
                    onClick={onNext}
                >
                    {nextLabel}
                </mdui-button>
            </div>
        </footer>
    );
}
