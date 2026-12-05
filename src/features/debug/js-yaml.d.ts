/** The part of js-yaml the debug views use (the package ships no types and `@types/js-yaml` is not a dependency). */
declare module 'js-yaml' {
    interface DumpOptions {
        indent?: number;
        /** `-1` never folds long lines. */
        lineWidth?: number;
    }
    const jsyaml: { dump(value: unknown, options?: DumpOptions): string };
    export default jsyaml;
}
