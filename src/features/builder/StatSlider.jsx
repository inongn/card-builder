import React from 'react';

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
}) => {
    const trackRef = React.useRef(null);
    const thumbRef = React.useRef(null);
    const fillRef = React.useRef(null);
    const [isDragging, setIsDragging] = React.useState(false);

    const range = maxScale - minScale;
    const pct = (val) => range > 0 ? ((val - minScale) / range) * 100 : 0;

    const calculateValue = (clientX) => {
        if (!trackRef.current) return value;
        const rect = trackRef.current.getBoundingClientRect();
        const width = rect.width;
        const percentage = Math.max(0, Math.min(1, (clientX - rect.left) / width));
        return Math.round(minScale + percentage * range);
    };

    const processNewValue = (newValue) => {
        const clamped = Math.max(creationMin, Math.min(dynamicMax, newValue));

        // Immediate DOM updates for lag-free sliding
        const thumbLeft = `${pct(clamped)}%`;
        const fillWidth = `${clamped > creationMin ? pct(clamped) - pct(creationMin) : 0}%`;
        if (thumbRef.current) {
            thumbRef.current.style.left = thumbLeft;
        }
        if (fillRef.current) {
            fillRef.current.style.width = fillWidth;
        }

        if (clamped !== value) {
            onChange(clamped);
        }
    };

    const handleMouseDown = (e) => {
        setIsDragging(true);
        const newValue = calculateValue(e.clientX);
        processNewValue(newValue);
    };

    const handleTouchStart = (e) => {
        setIsDragging(true);
        const newValue = calculateValue(e.touches[0].clientX);
        processNewValue(newValue);
    };

    // The drag handlers always see the latest value and limits.
    const latest = React.useRef(null);
    React.useEffect(() => {
        latest.current = { calculateValue, processNewValue };
    });

    React.useEffect(() => {
        const handleMouseMove = (e) => {
            if (!isDragging) return;
            const { calculateValue, processNewValue } = latest.current;
            processNewValue(calculateValue(e.clientX));
        };

        const handleTouchMove = (e) => {
            if (!isDragging) return;
            const { calculateValue, processNewValue } = latest.current;
            processNewValue(calculateValue(e.touches[0].clientX));
        };

        const handleDragEnd = () => {
            if (isDragging) {
                setIsDragging(false);
            }
        };

        if (isDragging) {
            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleDragEnd);
            window.addEventListener('touchmove', handleTouchMove);
            window.addEventListener('touchend', handleDragEnd);
        }

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleDragEnd);
            window.removeEventListener('touchmove', handleTouchMove);
            window.removeEventListener('touchend', handleDragEnd);
        };
    }, [isDragging]);

    const thumbLeft = `${pct(value)}%`;
    const fillWidth = `${value > creationMin ? pct(value) - pct(creationMin) : 0}%`;

    const showCap = dynamicMax < creationMax;
    const capLeft = `${pct(dynamicMax)}%`;
    const capWidth = `${pct(creationMax) - pct(dynamicMax)}%`;

    const ticksCount = maxScale - minScale + 1;
    const ticks = Array.from({ length: ticksCount }, (_, i) => i);

    return (
        <div
            className="custom-slider-container"
            ref={trackRef}
            onMouseDown={handleMouseDown}
            onTouchStart={handleTouchStart}
        >
            <div className="custom-slider-track">
                {/* 0 - creationMin Inactive Left */}
                {creationMin > minScale && (
                    <div
                        className="custom-slider-segment inactive-left"
                        style={{ width: `${pct(creationMin)}%` }}
                    />
                )}

                {/* Point Buy Zone */}
                {pointBuyMax > creationMin && (
                    <div
                        className="custom-slider-segment active-zone point-buy-zone"
                        style={{ left: `${pct(creationMin)}%`, width: `${pct(pointBuyMax) - pct(creationMin)}%` }}
                    />
                )}

                {/* Origin Zone */}
                {originMax > pointBuyMax && (
                    <div
                        className="custom-slider-segment active-zone origin-zone"
                        style={{ left: `${pct(pointBuyMax)}%`, width: `${pct(originMax) - pct(pointBuyMax)}%` }}
                    />
                )}

                {/* ASI Zone */}
                {creationMax > originMax && (
                    <div
                        className="custom-slider-segment active-zone asi-zone"
                        style={{ left: `${pct(originMax)}%`, width: `${pct(creationMax) - pct(originMax)}%` }}
                    />
                )}

                {/* dynamicMax - creationMax Budget Capped */}
                {showCap && (
                    <div
                        className="custom-slider-segment budget-capped"
                        style={{ left: capLeft, width: capWidth }}
                    />
                )}

                {/* creationMax - maxScale Inactive Right */}
                {creationMax < maxScale && (
                    <div
                        className="custom-slider-segment inactive-right"
                        style={{ left: `${pct(creationMax)}%`, width: `${100 - pct(creationMax)}%` }}
                    />
                )}

                {/* Active fill from creationMin to currentValue */}
                <div
                    ref={fillRef}
                    className="custom-slider-segment fill"
                    style={{ left: `${pct(creationMin)}%`, width: fillWidth }}
                />

                {/* Tickmarks */}
                <div className="custom-slider-tickmarks">
                    {ticks.map(tick => (
                        <div key={tick} className="custom-slider-tick" />
                    ))}
                </div>

                {/* Thumb */}
                <div
                    ref={thumbRef}
                    className="custom-slider-thumb"
                    style={{ left: thumbLeft }}
                />
            </div>
        </div>
    );
};
