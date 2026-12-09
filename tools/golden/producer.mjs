// Active golden producer.
//
// The golden harness (generate.mjs / check.mjs) only talks to the producer through
// the contract below. The producer is the new engine and builder modules under src/; the committed
// baseline in tests/golden is the oracle. A different producer implementing the same contract can be tried
// with GOLDEN_PRODUCER=<module> without touching this file.
//
// CONTRACT (all inputs and outputs are plain JSON; `ctx` is opaque to the harness)
//
//   name: string
//   init(opts?)            -> Promise<ctx>   load data library, formatters and locale data.
//   listSamples()          -> Promise<Array<{id, name, class, sub, species, background, level, image, recipe}>>
//                             the 84 shipped sample characters.
//
//   Recipes use the persisted shape { inputs: [{path:[{id,slotIndex?}], value}],
//   slots: [{path:[{id,slotIndex?}], propertyId}] } .
//
//   engineSnapshot(ctx, recipe)
//       -> { character, recipe, slots }
//       character: the built character data with every expression resolved the way the UI does
//                  today, `variables` and `sourceAncestry` keys removed everywhere, `mechanic`
//                  subtrees left raw.
//       recipe:    the recipe after the build (pruned of invalid selections).
//       slots:     [{path:[{id,slotIndex?}], filled: id|null, visible, tagExpression}] for every Slot.
//   debugAllActivities(ctx)
//       -> character-data-shaped object whose `activities` holds every Activity in the library
//          (see App.handleLoadDebugAllActivities).
//   formatterSnapshot(ctx, recipe)
//       -> { activities:[{id, en:{base,upcast?,ui}, es:{...}, sortedExtra}],
//            statblocks:[{id, subject, sections:{traits,actions,bonusActions,reactions}}],
//            sheet:{en,es} }   mechanic text in en and es, incl. every upcast variant the UI can show.
//   debugFormatterSnapshot(ctx, contextRecipe)
//       -> { contextMeta, activities:[...] } formatting of debugAllActivities with that character as context.
//   playSnapshot(ctx, recipe)
//       -> { activities:[{id, en:[...lines], es:[...lines]}] } the play screen's model (playActionText form).
//   builderSnapshot(ctx, recipe)
//       -> { availableCategories, isComplete, categoryStats, nodes, displayItems, slotOptions, autoPick }
//   encodeRecipe(ctx, recipe)          -> Promise<string>
//   decodeRecipe(ctx, string)          -> Promise<{ok:true, recipe} | {ok:false, error}>
//   extractRecipeMeta(ctx, recipe)     -> {name, level, image, classId, speciesId}
//   isRecipeStringValid(ctx, string)   -> Promise<boolean>
//
// A producer may be synchronous or asynchronous in any function; the harness awaits all of them.

export * from './producers/v2.mjs';
