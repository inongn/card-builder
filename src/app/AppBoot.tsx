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
        <div
            role="status"
            aria-live="polite"
            style={{ position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgb(var(--mdui-color-background))' }}
        >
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
            <div
                role="alert"
                style={{
                    minHeight: '100vh', boxSizing: 'border-box', padding: '48px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center',
                    justifyContent: 'center', gap: '16px', textAlign: 'center', fontFamily: 'inherit',
                    background: 'rgb(var(--mdui-color-background, 255 255 255))', color: 'rgb(var(--mdui-color-on-background, 0 0 0))',
                }}
            >
                <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Something went wrong</h1>
                <p style={{ margin: 0, maxWidth: '40rem' }}>The character builder could not start or hit an unexpected problem. Your saved characters are not affected.</p>
                <pre style={{ margin: 0, maxWidth: '40rem', whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: '0.85rem', opacity: 0.8 }}>{message}</pre>
                <button
                    type="button"
                    onClick={() => window.location.reload()}
                    style={{ padding: '10px 24px', borderRadius: '20px', border: 'none', cursor: 'pointer', font: 'inherit', background: 'rgb(var(--mdui-color-primary, 0 0 0))', color: 'rgb(var(--mdui-color-on-primary, 255 255 255))' }}
                >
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
