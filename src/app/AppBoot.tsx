import React, { Suspense, useEffect, useState } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { boot } from './boot';

/**
 * Shows the loading screen until boot has finished and rethrows a boot failure to the error boundary.
 * Plain state rather than `use()`: a Suspense reveal is throttled by React (~300 ms), which would delay the
 * first dashboard render and change when mdui measures its extended FAB relative to the font load.
 */
type BootState = { status: 'loading' } | { status: 'ready' } | { status: 'failed'; error: unknown };

function BootGate({ children }: { children: ReactNode }) {
    const [state, setState] = useState<BootState>({ status: 'loading' });
    useEffect(() => {
        let active = true;
        boot().then(
            () => { if (active) setState({ status: 'ready' }); },
            (error) => { if (active) setState({ status: 'failed', error }); },
        );
        return () => { active = false; };
    }, []);
    if (state.status === 'failed') throw state.error;
    if (state.status === 'loading') return <LoadingScreen />;
    return children;
}

function LoadingScreen() {
    return (
        <div role="status" aria-live="polite" className="boot-loading">
            <mdui-circular-progress></mdui-circular-progress>
        </div>
    );
}

export class ErrorBoundary extends React.Component<{ children: ReactNode }, { error: unknown }> {
    state: { error: unknown } = { error: null };

    static getDerivedStateFromError(error: unknown) {
        return { error };
    }

    componentDidCatch(error: unknown, info: ErrorInfo) {
        console.error('Unhandled error:', error, info?.componentStack);
    }

    render() {
        const { error } = this.state;
        if (!error) return this.props.children;
        const message = (error as { message?: string } | null)?.message || String(error);
        return (
            <div role="alert" className="boot-error">
                <h1 className="boot-error__title">Something went wrong</h1>
                <p className="boot-error__text">The character builder could not start or hit an unexpected problem. Your saved characters are not affected.</p>
                <pre className="boot-error__detail">{message}</pre>
                <button type="button" onClick={() => window.location.reload()} className="boot-error__reload">
                    Reload
                </button>
            </div>
        );
    }
}

/** Error boundary, top-level Suspense with the loading screen, and the boot gate. */
export function AppBoot({ children }: { children: ReactNode }) {
    return (
        <ErrorBoundary>
            <Suspense fallback={<LoadingScreen />}>
                <BootGate>{children}</BootGate>
            </Suspense>
        </ErrorBoundary>
    );
}
