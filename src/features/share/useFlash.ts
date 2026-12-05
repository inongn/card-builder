import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * A value that shows for a moment and then falls back to `rest` ("Copied!" feedback). Showing a value again
 * restarts the countdown; the timer is cleared on unmount.
 */
export function useFlash<T>(rest: T, ms: number): [value: T, flash: (value: T) => void, clear: () => void] {
    const [value, setValue] = useState<T>(rest);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const restRef = useRef(rest);

    const clear = useCallback(() => {
        clearTimeout(timer.current);
        setValue(restRef.current);
    }, []);
    const flash = useCallback((next: T) => {
        clearTimeout(timer.current);
        setValue(next);
        timer.current = setTimeout(() => setValue(restRef.current), ms);
    }, [ms]);
    useEffect(() => () => clearTimeout(timer.current), []);

    return [value, flash, clear];
}
