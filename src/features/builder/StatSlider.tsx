import React from 'react';

export interface StatSliderProps {
    value: number;
    minScale?: number;
    maxScale?: number;
    creationMin?: number;
    pointBuyMax?: number;
    originMax?: number;
    creationMax?: number;
    /** Highest value the user can pick right now (the budget cap); the track beyond it is hatched. */
    dynamicMax: number;
    onChange: (value: number) => void;
}

/** Position and size of a track segment, in percent of the track. */
const segment = (left: number, width: number): React.CSSProperties =>
    ({ '--custom-slider-segment-left': `${left}%`, '--custom-slider-segment-width': `${width}%` } as React.CSSProperties);

/** Thumb and fill positions as CSS custom properties, so a drag can move them without waiting for a render. */
const positions = (value: number, creationMin: number, pct: (v: number) => number) => ({
    left: `${pct(value)}%`,
    fillWidth: `${value > creationMin ? pct(value) - pct(creationMin) : 0}%`,
});

export const StatSlider = ({
    value,
    minScale = 8,
    maxScale = 20,
    creationMin = 8,
    pointBuyMax = 15,
    originMax = 17,
    creationMax = 20,
    dynamicMax,
    onChange
}: StatSliderProps) => {
    const trackRef = React.useRef<HTMLDivElement>(null);

    const range = maxScale - minScale;
    const pct = (val: number) => range > 0 ? ((val - minScale) / range) * 100 : 0;

    const calculateValue = (clientX: number): number => {
        if (!trackRef.current) return value;
        const rect = trackRef.current.getBoundingClientRect();
        const percentage = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        return Math.round(minScale + percentage * range);
    };

    const processNewValue = (newValue: number) => {
        const clamped = Math.max(creationMin, Math.min(dynamicMax, newValue));

        // Immediate DOM updates for lag-free sliding
        const { left, fillWidth } = positions(clamped, creationMin, pct);
        trackRef.current?.style.setProperty('--custom-slider-left', left);
        trackRef.current?.style.setProperty('--custom-slider-fill', fillWidth);

        if (clamped !== value) {
            onChange(clamped);
        }
    };

    // Mouse, touch and pen share pointer events; capturing the pointer keeps the drag going outside the track.
    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        processNewValue(calculateValue(e.clientX));
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        processNewValue(calculateValue(e.clientX));
    };

    const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    };

    const { left: thumbLeft, fillWidth } = positions(value, creationMin, pct);

    const showCap = dynamicMax < creationMax;

    const ticksCount = maxScale - minScale + 1;
    const ticks = Array.from({ length: ticksCount }, (_, i) => i);

    return (
        <div
            className="custom-slider"
            ref={trackRef}
            style={{ '--custom-slider-left': thumbLeft, '--custom-slider-fill': fillWidth } as React.CSSProperties}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
        >
            <div className="custom-slider__track">
                {/* 0 - creationMin Inactive Left */}
                {creationMin > minScale && (
                    <div
                        className="custom-slider__segment custom-slider__segment--inactive-left"
                        style={segment(0, pct(creationMin))}
                    />
                )}

                {/* Point Buy Zone */}
                {pointBuyMax > creationMin && (
                    <div
                        className="custom-slider__segment custom-slider__segment--zone"
                        style={segment(pct(creationMin), pct(pointBuyMax) - pct(creationMin))}
                    />
                )}

                {/* Origin Zone */}
                {originMax > pointBuyMax && (
                    <div
                        className="custom-slider__segment custom-slider__segment--zone"
                        style={segment(pct(pointBuyMax), pct(originMax) - pct(pointBuyMax))}
                    />
                )}

                {/* ASI Zone */}
                {creationMax > originMax && (
                    <div
                        className="custom-slider__segment custom-slider__segment--zone"
                        style={segment(pct(originMax), pct(creationMax) - pct(originMax))}
                    />
                )}

                {/* dynamicMax - creationMax Budget Capped */}
                {showCap && (
                    <div
                        className="custom-slider__segment custom-slider__segment--budget-capped"
                        style={segment(pct(dynamicMax), pct(creationMax) - pct(dynamicMax))}
                    />
                )}

                {/* creationMax - maxScale Inactive Right */}
                {creationMax < maxScale && (
                    <div
                        className="custom-slider__segment custom-slider__segment--inactive-right"
                        style={segment(pct(creationMax), 100 - pct(creationMax))}
                    />
                )}

                {/* Active fill from creationMin to currentValue */}
                <div
                    className="custom-slider__segment custom-slider__segment--fill"
                    style={{ '--custom-slider-segment-left': `${pct(creationMin)}%` } as React.CSSProperties}
                />

                {/* Tickmarks */}
                <div className="custom-slider__tickmarks">
                    {ticks.map(tick => (
                        <div key={tick} className="custom-slider__tick" />
                    ))}
                </div>

                {/* Thumb */}
                <div className="custom-slider__thumb" />
            </div>
        </div>
    );
};
