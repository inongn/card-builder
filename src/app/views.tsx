import { Suspense, lazy } from 'react';
import { DashboardScreen } from '../features/dashboard/DashboardScreen';
import { PlayScreen } from '../features/play/PlayScreen';
import * as actions from './actions';
import { closeExport, closeImport, closeSync, useDialogs } from './dialogs';
import { useNavigation } from './navigation';
import type { View } from './navigation';

const BuilderScreen = lazy(() => import('../features/builder').then(m => ({ default: m.BuilderScreen })));
const PrintScreen = lazy(() => import('../features/print/PrintScreen').then(m => ({ default: m.PrintScreen })));
const DebugSideSheet = lazy(() => import('../features/debug/DebugSideSheet'));
const ExportRecipeDialog = lazy(() => import('../features/share/ExportRecipeDialog').then(m => ({ default: m.ExportRecipeDialog })));
const ImportRecipeDialog = lazy(() => import('../features/share/ImportRecipeDialog').then(m => ({ default: m.ImportRecipeDialog })));
const SyncDialog = lazy(() => import('../features/sync/SyncDialog').then(m => ({ default: m.SyncDialog })));

const lazyView = (Screen: React.ComponentType) => function LazyView() {
    return (
        <Suspense fallback={null}>
            <Screen />
        </Suspense>
    );
};

const VIEWS: Record<View, React.ComponentType> = {
    dashboard: DashboardScreen,
    builder: lazyView(BuilderScreen),
    play: PlayScreen,
    print: lazyView(PrintScreen),
};

export function CurrentView() {
    const View = VIEWS[useNavigation(s => s.view)];
    return <View />;
}

/** Debug side sheet and the export, import and sync dialogs, mounted on demand. */
export function Overlays() {
    const { debugEverOpened, exportDialog, importDialog, syncOpen } = useDialogs(s => s);
    return (
        <Suspense fallback={null}>
            {debugEverOpened && <DebugSideSheet />}
            {exportDialog.open && (
                <ExportRecipeDialog open onClose={closeExport} character={exportDialog.character} recipe={exportDialog.recipe} />
            )}
            {importDialog.open && (
                <ImportRecipeDialog open onClose={closeImport} onImport={(code: string) => actions.importRecipe(code, importDialog.target)} />
            )}
            {syncOpen && <SyncDialog onClose={closeSync} />}
        </Suspense>
    );
}
