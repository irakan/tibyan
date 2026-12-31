// The honorific ligatures (U+FD40–FD4F, Unicode 14: ﵀ «رحمه الله», ﵁ «رضي الله عنه» and their kin) that the books'
// texts carry, as Shamela and the other sources serve them. They are drawn in the quote font, Naskh, and each costs it
// about 1 KB, so its subset keeps only these (pipeline/build/assets.ts), never the whole block, and Sans, preloaded on
// every page and never used for a book's words, keeps none. A unit test (tests/unit/fonts.test.ts) fails when the
// content holds one that is not here: add it, then rebuild the font (node pipeline/build/assets.ts naskh).
export const HONORIFIC_LIGATURES = [0xfd40, 0xfd41, 0xfd43, 0xfd44, 0xfd47, 0xfd48, 0xfd4a, 0xfd4e, 0xfd4f];

/** Whether a code point is in the honorific ligatures' block. */
export const isHonorific = (cp: number) => cp >= 0xfd40 && cp <= 0xfd4f;
