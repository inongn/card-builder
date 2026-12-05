import React, { Suspense, lazy } from 'react';
import { DashboardScreen } from '../screens/DashboardScreen';
import { PlayScreen } from '../features/play/PlayScreen';
import * as actions from './actions';
import { characterSession, slotTarget, useCharacter, usePropertyTree } from './characterSession';
import { closeDebug, closeExport, closeImport, openExport, openImport, toggleDebug, useDialogs } from './dialogs';
import { navigate, setIsNewCharacterCreation, setSelectedCategory, useNavigation } from './navigation';
import { usePreference, preferences } from './preferences';
import { requireLibrary, runtime } from './runtime';
import { useCharacterList } from './samples';
import { toggleTheme, useIsDarkMode } from './theme';

const BuilderScreen = lazy(() => import('../screens/BuilderScreen').then(m => ({ default: m.BuilderScreen })));
const PrintScreen = lazy(() => import('../features/print/PrintScreen').then(m => ({ default: m.PrintScreen })));
const DebugDrawer = lazy(() => import('../components/DebugDrawer'));
const ExportRecipeDialog = lazy(() => import('../components/ExportRecipeDialog').then(m => ({ default: m.ExportRecipeDialog })));
const ImportRecipeDialog = lazy(() => import('../components/ImportRecipeDialog').then(m => ({ default: m.ImportRecipeDialog })));

// Stable adapters between the screens' (path, id, logicalPath) calling convention and the session.
const fillSlot = (path, propertyId, logicalPath) => characterSession.fillSlot(slotTarget(path, logicalPath), propertyId);
const clearSlot = (path, logicalPath) => characterSession.clearSlot(slotTarget(path, logicalPath));
const batchFill = (fills) => {
    if (!fills || fills.length === 0) return;
    characterSession.batchFill(fills.map(({ path, logicalPath, propertyId }) => ({ target: slotTarget(path, logicalPath), propertyId: propertyId || null })));
};
const getSlotOptions = (slot) => characterSession.getSlotOptions(slot);
const getProperty = (id) => runtime.library?.getProperty(id);
const openExportDialog = (subject) => openExport(subject);
const openCurrentExport = () => openExport();
const openPlayImport = () => openImport('play');
const recipeSource = { getRecipe: () => characterSession.getState().recipe };

export function DashboardView() {
    const savedCharacters = useCharacterList();
    const sampleCharactersEnabled = usePreference(p => p.sampleCharactersEnabled);
    const isDarkMode = useIsDarkMode();
    return (
        <DashboardScreen
            savedCharacters={savedCharacters}
            handleNewCharacter={actions.newCharacter}
            handleOpenSaved={actions.openSaved}
            handleDeleteSaved={actions.deleteSaved}
            onNavigate={navigate}
            onOpenImport={openPlayImport}
            onOpenExport={openExportDialog}
            onLoadSampleCharacters={actions.loadSampleCharacters}
            toggleTheme={toggleTheme}
            isDarkMode={isDarkMode}
            onToggleDebug={toggleDebug}
            sampleCharactersEnabled={sampleCharactersEnabled}
            onToggleSampleCharacters={actions.toggleSampleCharacters}
        />
    );
}

export function BuilderView() {
    const propertyTree = usePropertyTree();
    const characterData = useCharacter();
    const { selectedCategory, builderSource, isNewCharacterCreation } = useNavigation(s => s);
    return (
        <Suspense fallback={null}>
            <BuilderScreen
                selectedCategory={selectedCategory}
                setSelectedCategory={setSelectedCategory}
                propertyTree={propertyTree}
                characterData={characterData}
                handleUpdateInput={characterSession.setInput}
                handleFillSlot={fillSlot}
                handleClearSlot={clearSlot}
                handleBatchFillSlots={batchFill}
                handleGetSlotOptions={getSlotOptions}
                onGetProperty={getProperty}
                onNavigate={navigate}
                onSave={actions.saveCharacter}
                builderSource={builderSource}
                isNewCharacterCreation={isNewCharacterCreation}
                setIsNewCharacterCreation={setIsNewCharacterCreation}
            />
        </Suspense>
    );
}

export function PlayView() {
    const characterData = useCharacter();
    const loadedCharacterId = useNavigation(s => s.loadedCharacterId);
    const useActivitySheet = usePreference(p => p.useActivitySheet);
    const isDarkMode = useIsDarkMode();
    return (
        <PlayScreen
            characterData={characterData}
            onNavigate={navigate}
            toggleTheme={toggleTheme}
            isDarkMode={isDarkMode}
            loadedCharacterId={loadedCharacterId}
            handleDeleteSaved={actions.deleteSaved}
            onToggleDebug={toggleDebug}
            useActivitySheet={useActivitySheet}
            onOpenExport={openCurrentExport}
        />
    );
}

export function PrintView() {
    const characterData = useCharacter();
    const useActivitySheet = usePreference(p => p.useActivitySheet);
    return (
        <Suspense fallback={null}>
            <PrintScreen char={characterData} onNavigate={navigate} useActivitySheet={useActivitySheet} />
        </Suspense>
    );
}

const VIEWS = { dashboard: DashboardView, builder: BuilderView, play: PlayView, print: PrintView };

export function CurrentView() {
    const View = VIEWS[useNavigation(s => s.view)];
    return <View />;
}

/** Debug drawer and the export / import dialogs, mounted on demand. */
export function Overlays() {
    const { debugOpen, debugEverOpened, exportDialog, importDialog } = useDialogs(s => s);
    const savedCharacters = useCharacterList();
    const propertyTree = usePropertyTree();
    const characterData = useCharacter();
    const sampleCharactersEnabled = usePreference(p => p.sampleCharactersEnabled);
    const useActivitySheet = usePreference(p => p.useActivitySheet);

    return (
        <Suspense fallback={null}>
            {debugEverOpened && (
                <DebugDrawer
                    open={debugOpen}
                    onClose={closeDebug}
                    characterData={characterData}
                    builder={recipeSource}
                    propertyTree={propertyTree}
                    library={requireLibrary()}
                    sampleCharactersEnabled={sampleCharactersEnabled}
                    handleToggleSampleCharacters={actions.toggleSampleCharacters}
                    savedCharacters={savedCharacters}
                    onClearCharacters={actions.clearSavedCharacters}
                    useActivitySheet={useActivitySheet}
                    onToggleActivitySheet={() => actions.setUseActivitySheet(!preferences.get().useActivitySheet)}
                    onLoadDebugAllActivities={() => { actions.loadDebugAllActivities(); closeDebug(); }}
                    width={'1200px'}
                />
            )}

            {exportDialog.open && (
                <ExportRecipeDialog
                    open={exportDialog.open}
                    onClose={closeExport}
                    character={exportDialog.character}
                    recipe={exportDialog.recipe}
                />
            )}

            {importDialog.open && (
                <ImportRecipeDialog
                    open={importDialog.open}
                    onClose={closeImport}
                    onImport={(code) => actions.importRecipe(code, importDialog.target)}
                />
            )}
        </Suspense>
    );
}
