# EN/ES mechanic drift (found in Phase 3a)

The legacy EN and ES formatters interpreted some mechanics differently. Phase 3a reproduces both exactly through the shared IR, so none of this changes visible text today. **Status: done in 3a-drift** (items 1, 2, 3, 4, 6, 7, 13; details and examples in `tests/golden/divergences.md`). Item 5 was declined by the engineer: aligning ES to EN produced `_Ataque Finesse:_` (English inside Spanish). Open: render `finesse` as a melee attack in both languages (5e calls these Melee Attack Rolls) — folded into Phase 3d, where EN wording changes are approved. Also for 3d: EN `+10 bonus to Speed feet` wording. Previously: unification approved by the owner. Decisions below ("Decision" column). Scheduled as step **3a-drift**, right after 3b merges (both touch the renderers). Items 8, 9 and 12 are resolved by Phase 3d instead. Every visible change is recorded in `tests/golden/allowed-diffs.json` as `es-drift: #N` and then baked into the baseline, and the visual baseline is regenerated for the affected shots after review.

| # | Drift | Decision |
|---|---|---|
| 1 | Named succession blocks: ES renders `> **Title**: …` lines (with optional Desencadenante/Respuesta), EN joins inline as `**Name.** …` | Align ES to EN inline layout (`**Name.** …`), keeping the ES trigger/response labels from #3 |
| 2 | `pattern: text` blocks: ES treats as `automatic`, EN prints bare text | Align to EN |
| 3 | Top-level trigger on a choice: EN distinguishes reaction (Trigger/Response) from condition; ES always Desencadenante/Efecto | Align ES to EN distinction |
| 4 | ES omits the space before `_Crítico:_` | Bug: fix ES |
| 5 | ES collapses unknown attack classifications to "Cuerpo a Cuerpo" | Align to EN |
| 6 | ES capitalizes and adds a period to trailing text on attack/save blocks | Well-formed sentences in both: capitalize and end with a period when the text is a full sentence, in EN too |
| 7 | Choice options: ES passes parent clause context, EN uses empty context | Align EN to ES (pass parent context) |
| 8 | Damage payload text: EN skips the dice prefix if text starts with gain/add/deal/take/plus; ES never does | Phase 3d (`damage.extra`) |
| 9 | `damageReduction` placement in predicate lists | Phase 3d |
| 10 | Predicate joining (Oxford comma vs none; ES possessive fix-ups) | Language grammar, keep |
| 11 | Light-weapon attack naming via translation table (ES only) | Keep |
| 12 | Teleport: EN special-cases text starting with a subject | Phase 3d |
| 13 | ES appends condition location/text and stat-modifier end rules; EN drops them | EN is losing information: align EN to ES (visible EN change) |
| 14 | ES evaluates summary/description in the translated activity's scope | Keep |
