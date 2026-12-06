import type { ReactNode } from 'react';
import 'mdui/components/button-icon.js';
import 'mdui/components/top-app-bar.js';

export interface AppBarProps {
    title: ReactNode;
    /** Second line under the title (character class and level, for instance). */
    subtitle?: ReactNode;
    /** Leading action, normally a `<AppBarAction>` back arrow. */
    leading?: ReactNode;
    /** Trailing actions (at most two plus an overflow menu, per M3). */
    children?: ReactNode;
    /** Tailors the bar's own class (a screen's layout hook); the base look is always applied. */
    className?: string;
}

/** The M3 small top app bar every screen uses: leading action, title with an optional supporting line, trailing actions. It elevates on scroll. */
export function AppBar({ title, subtitle, leading, children, className }: AppBarProps) {
    return (
        <mdui-top-app-bar variant="small" scroll-behavior="elevate" className={`app-bar ${className ?? ''}`}>
            {leading}
            <div className="app-bar__text">
                <span className="app-bar__title">{title}</span>
                {subtitle && <span className="app-bar__subtitle">{subtitle}</span>}
            </div>
            {children}
        </mdui-top-app-bar>
    );
}

export interface AppBarActionProps {
    icon: string;
    label: string;
    onClick?: () => void;
    /** Filled tonal container, for the one emphasised action of a bar. */
    tonal?: boolean;
}

/** An icon button of an app bar, 48 dp. Pass `slot="trigger"` through `trigger` when it opens a dropdown. */
export function AppBarAction({ icon, label, onClick, tonal, trigger }: AppBarActionProps & { trigger?: boolean }) {
    return (
        <mdui-button-icon
            icon={icon}
            title={label}
            aria-label={label}
            variant={tonal ? 'tonal' : 'standard'}
            slot={trigger ? 'trigger' : undefined}
            className="app-bar__action"
            onClick={onClick}
        ></mdui-button-icon>
    );
}
