# EN/ES mechanic drift (found in Phase 3a)

The legacy EN and ES formatters interpreted some mechanics differently. Phase 3a reproduces both exactly through the shared IR, so none of this changes visible text today. Each item is a candidate for unification, which changes Spanish (or English) output and needs owner approval. Natural moment: Phase 3d, when the affected payloads are re-rendered anyway.

| # | Drift | Likely right answer |
|---|---|---|
| 1 | Named succession blocks: ES renders `> **Title**: …` lines (with optional Desencadenante/Respuesta), EN joins inline as `**Name.** …` | Owner's layout choice |
| 2 | `pattern: text` blocks: ES treats as `automatic`, EN prints bare text | Align to EN |
| 3 | Top-level trigger on a choice: EN distinguishes reaction (Trigger/Response) from condition; ES always Desencadenante/Efecto | Align ES to EN distinction |
| 4 | ES omits the space before `_Crítico:_` | Bug: fix ES |
| 5 | ES collapses unknown attack classifications to "Cuerpo a Cuerpo" | Align to EN |
| 6 | ES capitalizes and adds a period to trailing text on attack/save blocks | Pick one |
| 7 | Choice options: ES passes parent clause context, EN uses empty context | ES is likely right |
| 8 | Damage payload text: EN skips the dice prefix if text starts with gain/add/deal/take/plus; ES never does | Disappears with schema v2 `damage.extra` |
| 9 | `damageReduction` placement in predicate lists | Disappears with schema v2 |
| 10 | Predicate joining (Oxford comma vs none; ES possessive fix-ups) | Language grammar, keep |
| 11 | Light-weapon attack naming via translation table (ES only) | Keep |
| 12 | Teleport: EN special-cases text starting with a subject | Disappears with schema v2 |
| 13 | ES appends condition location/text and stat-modifier end rules; EN drops them | EN is losing information: align EN to ES (visible EN change) |
| 14 | ES evaluates summary/description in the translated activity's scope | Keep |
