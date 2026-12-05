/**
 * The builder's icon buttons ask for `variant="text"`, which is a `<mdui-button>` variant, not a
 * `<mdui-button-icon>` one. mdui then applies no variant styles (the icon inherits its colour), and the builder
 * looks that way; the cast keeps it so. Use `variant="standard"` for mdui's own plain icon button.
 */
export const INHERITED_ICON_BUTTON = 'text' as 'standard';
