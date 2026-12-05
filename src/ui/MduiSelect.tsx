import React, { useEffect, useRef } from 'react';
import 'mdui/components/select.js';
import 'mdui/components/menu-item.js';

/**
 * `<mdui-select>` that reports its value only after the menu has closed.
 *
 * Committing during the element's own `change` event lets the host re-render (and possibly unmount or replace
 * the select) while mdui is still running its close sequence, which throws inside mdui. Here a change made
 * while the menu is open is held and handed to `onCommit` on the `closed` event; a change made while it is
 * not open (programmatic, keyboard on the closed field) is committed immediately.
 *
 * Children are `<mdui-menu-item value="...">` elements; `value` is controlled.
 */
export function MduiSelect({ value, onCommit, children, ...rest }) {
    const ref = useRef(null);
    const commit = useRef(onCommit);
    useEffect(() => { commit.current = onCommit; });

    useEffect(() => {
        const el = ref.current;
        if (!el) return undefined;
        let isOpen = false;
        let pending = null;
        const flush = () => {
            if (pending === null) return;
            const next = pending.value;
            pending = null;
            commit.current?.(next);
        };
        const onOpen = () => { isOpen = true; };
        const onClosed = () => { isOpen = false; flush(); };
        const onChange = () => {
            pending = { value: el.value };
            if (!isOpen) flush();
        };
        el.addEventListener('open', onOpen);
        el.addEventListener('closed', onClosed);
        el.addEventListener('change', onChange);
        return () => {
            el.removeEventListener('open', onOpen);
            el.removeEventListener('closed', onClosed);
            el.removeEventListener('change', onChange);
        };
    }, []);

    return (
        <mdui-select ref={ref} value={value} {...rest}>
            {children}
        </mdui-select>
    );
}
