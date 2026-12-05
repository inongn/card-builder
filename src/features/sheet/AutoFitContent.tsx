import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';

export interface AutoFitContentProps {
    children?: ReactNode;
    /** Font-size bounds, in `unit`: the content is shown at the largest size at which it fits. */
    maxFontSize?: number;
    minFontSize?: number;
    /** The binary search stops once the bounds are closer than this. */
    precision?: number;
    unit?: string;
}

/**
 * A component that scales its font size down until it fits its container.
 */
export const AutoFitContent = ({ children, maxFontSize = 1, minFontSize = 0.45, precision = 0.01, unit = 'rem' }: AutoFitContentProps) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const innerRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const container = containerRef.current;
        const inner = innerRef.current;
        if (!container || !inner) return;

        let frameId = 0;

        // The size goes through a custom property (`.auto-fit-inner` reads it), so a stylesheet can override it without !important
        const setSize = (size: number) => inner.style.setProperty('--auto-fit-size', `${size}${unit}`);

        const fit = () => {
            const containerHeight = container.offsetHeight;
            if (containerHeight <= 0) return;

            // Fast path: test maxFontSize
            setSize(maxFontSize);
            if (inner.scrollHeight <= containerHeight + 1) {
                return; // Fits at max font size, done in 1 check!
            }

            // Binary search between minFontSize and maxFontSize (max 7 iterations)
            let low = minFontSize;
            let high = maxFontSize;
            let best = minFontSize;

            for (let i = 0; i < 7; i++) {
                if (high - low < precision) break;
                const mid = (low + high) / 2;
                setSize(mid);
                if (inner.scrollHeight <= containerHeight + 1) {
                    best = mid;
                    low = mid;
                } else {
                    high = mid;
                }
            }

            setSize(best);
        };

        const resizeObserver = new ResizeObserver(() => {
            cancelAnimationFrame(frameId);
            frameId = requestAnimationFrame(fit);
        });
        resizeObserver.observe(container);

        fit();

        // Web fonts change the text metrics once loaded. Skipped when the effect has been cleaned up meanwhile.
        let active = true;
        void document.fonts?.ready.then(() => { if (active) fit(); });

        return () => {
            active = false;
            resizeObserver.disconnect();
            cancelAnimationFrame(frameId);
        };
    }, [children, maxFontSize, minFontSize, precision, unit]);

    return (
        <div ref={containerRef} className="auto-fit-container">
            <div ref={innerRef} className="auto-fit-inner">
                {children}
            </div>
        </div>
    );
};
