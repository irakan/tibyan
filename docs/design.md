# Tibyan's design identity: «الضبط»

Tibyan's look comes from one idea. Abu al-Aswad al-Du'ali marked the vowels of the Quran with red dots, in a colour
unlike the black ink, so the text became easier to read without a single letter being changed. Tibyan does the same
for meaning: it clarifies, and it never changes anything. So in Tibyan **red means one thing only: "tap this to have
it explained."**

The values below are the ones the app uses. The source of truth is the code: the colours and sizes in
`src/app.css`, the logo in `src/lib/components/Logo.svelte`, the app icons in `static/icons/`.

## The name and the logo

- **The name:** «تِبْيَان», "a making clear". Written plain as «تبيان» where the vowels would only add noise.
- **The wordmark** (`brand/`): the letters in ink, with two vowel dots in red, the kasra under the ت and the fatha
  over the ي, placed as Abu al-Aswad placed his dots. There is no sukun, which his system never marked. The letters are
  set in Fustat and kept as outlines, so no font file is needed.

| File | Use |
|---|---|
| `brand/wordmark.svg` | on light backgrounds |
| `brand/wordmark-dark.svg` | on dark backgrounds |
| `brand/wordmark-mono.svg` | one ink: print, small sizes, forced colours |
| `brand/app-icon.svg` | the app icon |
| `static/og.png` | the picture a shared link shows, written by `node pipeline/tools/og-image.ts` |

- **The red dots at every size,** the app icons and the browser tab included. Use the one-ink wordmark only where
  one ink is all there is (one-colour print, and forced colours, where the browser removes the red). It draws
  al-Khalil's vowel strokes instead of the dots, so the vowels can never be read as the dots of letters.
- The wordmark files are written from the app's logo by `node pipeline/tools/brand.ts`. Change the logo in
  `Logo.svelte`, then run the tool; don't edit the files by hand.

## Colour

Neutral greys with no tint, and one red. There is no pure white and no pure black anywhere: both tire the eyes over
long reading.

| Token | Light | Dark | What it is for |
|---|---|---|---|
| `--paper` | `#f5f5f5` | `#161616` | the page |
| `--paper-up` | `#fafafa` | `#1f1f1f` | sheets and raised surfaces |
| `--ink` | `#1e1e1e` | `#d4d4d4` | the text |
| `--ink-2` | `#525252` | `#ababab` | quiet text (7:1 contrast or more) |
| `--line` | `#d9d9d9` | `#333333` | hairlines |
| `--line-strong` | `#7a7a7a` | `#6f6f6f` | the edges of controls |
| `--wash` | `#e6e6e6` | `#292929` | pressed, chosen, highlighted |
| `--red` | `#c52719` | `#e26c5e` | only what explains |

**Where red may appear:**
- the marks on terms, rhetoric names and names that open an explanation;
- the dot beside each word in the «معاني الكلمات» row;
- the rule beside a quotation of a book's exact words;
- the logo.

**Where it never appears:** progress, state, errors, focus, buttons, search matches. Those are drawn in ink. Focus is
an ink ring, and an error is written in ink with a solid bar.

## Three voices, three faces

The reader should always know who is speaking. Each voice has its own typeface, and no voice borrows another's.

| Voice | Face | Where |
|---|---|---|
| Allah's words | Digital Khatt | the verse, and every verse quoted in the explanation |
| The scholars' exact words | Noto Naskh Arabic | the books' texts, quotations, glosses |
| Tibyan's own wording (by AI) | Noto Sans Arabic | the explanation and the whole interface |

- The mushaf pages use the King Fahd Complex's own page fonts (QCF V4), so each page looks as it does in print.
- Body text: 17 px on a line height of 1.85 on phones, and 18 px on 1.95 from 700 px wide. The reader can make it
  larger. In the dark theme the text is set slightly lighter in weight, because light text on dark looks heavier.

## The Quran text

- **Nothing is drawn on the Quran.** Hard words are listed in a row under the verse, and mushaf pages carry no
  marks until a verse is tapped.
- **A verse is never cut mid-word.** A long verse is shortened only at a pause mark (علامة وقف), and labelled «من
  الآية».
- **Tajweed colours are off by default,** like the Complex's standard print. A setting turns them on.
- **The verse is not coloured.** It stays in ink, large, and the red stays for what explains it.

## Easy on the eyes

- A comfortable line length and line height, and the reader's own text size.
- A dark theme tuned for night reading, with a softer red.
- Motion only where it helps: a short crossfade between screens and a fade when a page turns. There is none at all
  when the device asks for reduced motion.
- Every icon has a visible word beside it, except where the room is too small; there the word stays for screen
  readers.
- The buttons in the bars, and the rows of lists, are at least 44 px tall.

## Plain words

The interface and the explanations follow one rule: assume nothing. The reader is an adult who reads Arabic and has
studied nothing. There is no term without an explanation, no shorthand, and no name or story assumed known. A book is
always named by its full title.
