# Third-party material

Tibyan includes material that is not its own. Each item keeps its owner's terms; this repository's licences
([MIT](LICENSE) and [CC BY-ND 4.0](LICENSE-CONTENT.md)) do not apply to it. The app's «كيف كُتب الشرح» page (`/method`)
names every book with its edition and where its text was taken from.

## The books

`content/sources/`, `content/books/` and `content/hardwords/` hold the texts of the books the explanations are taken
from, word for word. They belong to their authors and publishers. They are here so that every sentence in the app can
be checked against the book it came from, and they are shown in the app with the book's name and page.

The books, by their full titles:

- «التفسير الميسر»
- «اليسير في اختصار تفسير ابن كثير»
- «جامع البيان عن تأويل آي القرآن» by al-Tabari
- «تيسير الكريم الرحمن في تفسير كلام المنان» by al-Sa'di
- «تفسير القرآن الكريم», «شرح البلاغة من كتاب قواعد اللغة العربية» and «أصول في التفسير» by Ibn 'Uthaymin
- «مقدمة في أصول التفسير» by Ibn Taymiyya
- «دفع إيهام الاضطراب عن آيات الكتاب» by al-Shinqiti
- «المحرر في أسباب نزول القرآن من خلال الكتب التسعة» by Khalid al-Muzaini
- «السراج في بيان غريب القرآن» by al-Khudayri
- «الميسر في غريب القرآن»
- «المختصر في تفسير القرآن الكريم»
- the books of Fadil al-Samarra'i, used for word choice only: «معاني النحو», «التعبير القرآني», «على طريق التفسير
  البياني», «الجملة العربية والمعنى», «أسئلة بيانية في القرآن الكريم», «من أسرار البيان القرآني», «قبسات من البيان
  القرآني», «بلاغة الكلمة في التعبير القرآني», «مراعاة المقام في التعبير القرآني» and «لمسات بيانية في نصوص من
  التنزيل»

## The Quran

- **Text and page layout** (`content/quran/`): the King Fahd Glorious Quran Printing Complex (مجمع الملك فهد لطباعة
  المصحف الشريف), through the Quranic Universal Library (QUL). The text is shown exactly as published and must not be
  changed.
- **Page fonts** (`static/fonts/qcf/`, `content/quran/*.woff2`): QCF V4 (1441H edition), from Quran.com.
- **Search text** (`content/search/tanzil-simple-clean.txt`): Tanzil Quran Text (Simple Clean, version 1.1),
  copyright Tanzil Project, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), <https://tanzil.net>. Used
  verbatim; its copyright notice is kept at the end of the file.

## Recitation

- **Word timings** (`content/audio/`): Quran.com and QuranicAudio.
- **Audio:** played from `download.quranicaudio.com`; none of it is in this repository.

## Fonts

All under the [SIL Open Font License 1.1](https://openfontlicense.org); each licence file sits beside its font in
`static/fonts/`.

- Digital Khatt (الخط الرقمي): the verse text.
- Noto Sans Arabic: Tibyan's own wording and the interface.
- Noto Naskh Arabic: the books' exact words.
- Fustat: drawn as outlines in the wordmark only; no font file is included.
