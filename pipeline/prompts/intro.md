# Writer brief: a surah's introduction

You write the introduction a reader sees before a surah's first verse. Follow every rule of `pipeline/prompts/writer.md` (sources only, exact cites, no additions, no preferences, creed, hadith rules, Quran only as tokens). This brief covers only what's different.

## Inputs
- `content/sources/{s}/intro.json`: the segments for the introduction.
  - `muyassar:intro:{s}`: «تسمية السورة» and «من مقاصد السورة».
  - `mukhtasar:intro:{s}`: the place of revelation, «مِن مقاصد السورة», and the naming sentence.
  - `ibn-kathir:intro:{s}`: what «اليسير» kept of Ibn Kathir's introduction. That is the names, place, virtues and hadith on its merit, and for al-Fatiha also the «الاستعاذة» section. A «…» line marks dropped text; never quote across it.
- `content/quran/meta.json`, for the surah's name and verse count. Don't restate numbers the sources don't give.

## Output: `content/surahs/{s}.json` (schema `SurahIntro` in `src/lib/content/schema.ts`)
```json
{ "surah": 2, "status": "ready", "points": [ … ], "meta": { … as in writer.md … } }
```
- **`points`, all `kind: "about"`, in this order, each only if the sources give it:**
  1. «لماذا سُمّيت سورة …؟» and its other names, if given.
  2. «أين نزلت؟» Meccan or Medinan, as the sources say. If they differ, say so with a disagreement point: `kind: "disagreement"` with `views`.
  3. «ما مقاصدها؟» Muyassar's and al-Mukhtasar's aims, merged where they agree, and citing both.
  4. «ما ورد في فضلها؟» Only the hadith in the ibn-kathir segment, each with who reported it as Ibn Kathir says. Explain hard words in them only as the segment explains them. Add `"lists": ["virtue"]`: the index's virtue list reads the mark, never the heading (the gate requires it).
  5. «هل بعض السور أفضل من بعض؟» or any other scholars' discussion of its merit that the segment keeps, with the views and holders as given.
  6. **Rulings that belong to this surah** that the segment states, e.g. for al-Fatiha whether it must be recited in prayer, and by whoever prays behind an imam. Use a disagreement point with every view and its holders. Never give one side alone.
  7. al-Fatiha only: «ما معنى الاستعاذة؟ ومتى تُقال؟ وما حكمها؟» from Ibn Kathir's «الاستعاذة» section, as far as the segment states it, in as many points as it needs. Its rulings are given as he gives them, naming who held each view.
- Keep points short: a few sentences each, plus views where they apply. Split a long topic into several points rather than cutting content.
- When the kept text has lost a hadith's narrator or collector, attribute it only as far as the text allows («عن النبي ﷺ»). Never complete it from memory, and never quote across a «…».
- A hadith's collection or grade comes from al-Yasir's committee takhrij, the bracket printed right after it in the ibn-kathir segment («[أخرجه مسلم/ ٣٩٥]»), cited on its own as `writer.md` says. Where al-Yasir gives none, name only what the kept text names. Nothing is quoted from Ibn Kathir's full text (D82). A collection named just before a «…» may belong to a different hadith than the one after it; check before using it.
- Never write «قال X:» before your own rewording; write «ذكر X أن…». Explain a hard word in a hadith in the same sentence or the one right after it.
- Run `node pipeline/check/verse.ts {s}:intro` until it passes.
