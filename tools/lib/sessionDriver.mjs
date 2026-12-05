// Node driver for the maintenance scripts (sample generation, audits): the app's character session plus the library
// view, with a recipe-in / recipe-out surface. Not part of the app bundle.
import { createCharacterSession } from '../../src/app/characterSession.ts';
import { PropertyIndex } from '../../src/app/propertyIndex.ts';
import { createLibrary } from '../../src/engine/library/index.ts';

/** `nodes`: the compiled data. Returns `{ library, createBuilder }`; every builder owns a fresh session. */
export function createDriver(nodes) {
    const library = new PropertyIndex(createLibrary(structuredClone(nodes)));
    // Nodes of a tag query, as the property explorer lists them.
    library.findByTags = (expr) => library.library.find(expr).map(n => library.getProperty(n.id));

    const createBuilder = () => {
        const session = createCharacterSession();
        session.attach(library.library);
        return {
            get propertyTree() { return session.getState().tree; },
            get characterData() { return session.getState().character; },
            getCharacterData: () => session.getState().character,
            getRecipe: () => structuredClone(session.getState().recipe),
            applyRecipe: (recipe) => session.loadRecipe(recipe),
            /** `path`: logical path of an Input. */
            updateInput: (path, value) => session.setInput(path, value),
            session,
        };
    };
    return { library, createBuilder };
}
