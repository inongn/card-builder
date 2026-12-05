/**
 * JSX typings for the `<mdui-*>` custom elements.
 *
 * mdui ships a complete `React.JSX.IntrinsicElements` augmentation (every tag, its attributes and enums, plus
 * React's HTML attributes, `ref`, `className` and children); importing it applies the declarations globally.
 *
 * mdui components dispatch non-standard DOM events that React 19 binds from `on<Event>` props on custom
 * elements. mdui's typings omit those handler props, so they are added to React's `HTMLAttributes` below
 * (the base of every mdui element's props).
 */
import 'mdui/jsx.en.d.ts';
import type { ReactEventHandler } from 'react';

declare module 'react' {
    interface HTMLAttributes<T> {
        /** dialog, dropdown, navigation-drawer, tooltip, select, collapse: lifecycle events. */
        onOpen?: ReactEventHandler<T>;
        onOpened?: ReactEventHandler<T>;
        onClose?: ReactEventHandler<T>;
        onClosed?: ReactEventHandler<T>;
        /** dialog: overlay / close-button / escape-key interaction events (cancelable). */
        onOverlayClick?: ReactEventHandler<T>;
        onSelect?: ReactEventHandler<T>;
    }
}
