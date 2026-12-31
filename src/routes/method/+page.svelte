<script lang="ts">
  // «كيف كُتب الشرح» (D18a): the books come from books.ts, so the list can never drift from the content. Every claim
  // here is checked against what the content and the pipeline really do (research «method-audit» Part 1): the
  // deliberate omissions are listed, no human review is claimed, and the majaz position is stated with its dissent.
  import { appName, appNamePlain, repoUrl } from '#lib/config.ts';
  import AppBar from '#lib/components/AppBar.svelte';
  import { AI_DIFFERENCE } from '#lib/content/ai-difference.ts';
  import { bookById, books, type Book } from '#lib/content/books.ts';
  import { rolesText } from '#lib/content/roles.ts';
  import { ibnHazmProof, sectsProof, standings, standingWho, type Standing } from '#lib/content/standings.ts';
  import { ar, volPage } from '#lib/text/arabic.ts';

  // the books that only define the device labels, or answer the cards' general questions, have their own heading:
  // they explain no verse (a book with no role, quoted only for a standing, is not one of them)
  const defining = (b: Book) => b.roles.length > 0 && b.roles.every((r) => r === 'definitions' || r === 'questions');
  const definers = books.filter(defining);
  const explained = books.filter((b) => !defining(b));
  /** a book's full title, between «», where the sentence already names its author */
  const title = (id: string) => `«${bookById.get(id)?.title ?? id}»`;
  // Ibn Kathir is quoted from «اليسير في اختصار تفسير ابن كثير» (D32): the rules say so first, by its full title and
  // what it is, before any rule leans on it; the title is never shortened (the maintainer's rule), and leads to its entry.
  const yasir = bookById.get('ibn-kathir')!;

  // Books of one group (books.ts `group`: one author, one use, one rule) are one entry: ten cards repeating the
  // same author, role and note would bury the rest of the list.
  type Item = { book: Book } | { group: string; books: Book[] };
  function items(shown: Book[]): Item[] {
    const out: Item[] = [];
    for (const book of shown) {
      const last = out.at(-1);
      if (book.group && last && 'group' in last && last.group === book.group) last.books.push(book);
      else out.push(book.group ? { group: book.group, books: [book] } : { book });
    }
    return out;
  }
  // The claim that the authors are of Ahl al-Sunna names whom it covers: the books with a standing (standings.ts),
  // the scholars first, then the committees; each standing is shown with its book below.
  const proven = books.filter((b) => standings[b.id]);
  const covered = [...proven.filter((b) => b.died), ...proven.filter((b) => !b.died)]
    .map(standingWho)
    .map((name, i) => (i ? `و${name}` : name))
    .join('، ');
  /**
   * Where a standing's words are printed, in the form of the explanation's sheet (ExSheet `defSource`): «ابن باز،
   * «مجموع فتاوى ومقالات متنوعة»، المجلد ٥، الصفحة ٢٧٠»; a book by a committee by its title alone; front matter
   * numbered apart by its part, and a lettered page by its letter: «المقدمة، الصفحة ز».
   */
  function source(s: Standing): string {
    const b = bookById.get(s.book);
    const at = s.vol && !/^\d+$/.test(s.vol) ? `${s.vol}، الصفحة ${s.printed ?? ar(s.page)}` : s.printed ? `الصفحة ${s.printed}` : volPage(s.vol, s.page);
    return `${b?.by ? `${b.by}، ` : ''}«${b?.title ?? s.book}»، ${at}`;
  }
  /** What a book with no role (quoted only for the standings) gives: its author's words on whom they are about. */
  function quotedFrom(b: Book): string {
    const on = [
      ...Object.entries(standings)
        .filter(([, s]) => s.book === b.id)
        .map(([id]) => standingWho(bookById.get(id)!)),
      ...(ibnHazmProof.book === b.id ? [ibnHazmProof.who!] : []),
    ];
    return `يُنقل منه كلامه في ${on.join(' وفي ')} وحده، ولا يُنقل منه شيء في شرح آية.`;
  }
  /** The text source most of a group's books share: said once, and only the others say their own. */
  function usual(list: Book[]): string {
    const counts = new Map<string, number>();
    for (const b of list) counts.set(b.via, (counts.get(b.via) ?? 0) + 1);
    return [...counts].toSorted((x, y) => y[1] - x[1])[0]![0];
  }
</script>

{#snippet proof(s: Standing)}
  <figure class="standing">
    <figcaption>{s.said}:</figcaption>
    <blockquote>«{s.quote}»</blockquote>
    <p class="src">{source(s)}</p>
  </figure>
{/snippet}

{#snippet list(shown: Book[])}
  <ul class="books">
    {#each items(shown) as item ('group' in item ? item.group : item.book.id)}
      {#if 'group' in item}
        {@const first = item.books[0]!}
        {@const via = usual(item.books)}
        <li class="card" id={item.group}>
          <h3>كتب {first.author}</h3>
          {#if first.note}<p class="about">{first.note}</p>{/if}
          <dl>
            <dt>يُؤخذ منه</dt>
            <dd>{rolesText(first.roles)}</dd>
            <dt>مصدر النص</dt>
            <dd>
              {via}{#if item.books.some((b) => b.via !== via)}، إلا ما ذُكر مع عنوانه{/if}
            </dd>
          </dl>
          <ul class="titles">
            {#each item.books as b (b.id)}
              <li>
                <span class="title">{b.title}</span>
                <span class="edition">{b.edition}</span>
                {#if b.via !== via}<span class="via">مصدر النص: {b.via}</span>{/if}
                {#if standings[b.id]}{@render proof(standings[b.id]!)}{/if}
              </li>
            {/each}
          </ul>
        </li>
      {:else}
        {@const b = item.book}
        <li class="card" id={b.id}>
          <h3>{b.title}</h3>
          <p class="about">{b.about}</p>
          <dl>
            <dt>المؤلف</dt>
            <dd>
              {b.author}{#if b.died}<span class="died">{`، توفي سنة ${ar(b.died)} للهجرة`}</span>{/if}
            </dd>
            {#if b.abridgedBy}
              <dt>اختصره</dt>
              <dd>{b.abridgedBy}</dd>
            {/if}
            {#if b.roles.length}
              <dt>يُؤخذ منه</dt>
              <dd>
                {rolesText(b.roles)}{#each b.sections ?? [] as part (part.id)}<span class="part">ومن قسم «{part.name}»: {rolesText(part.roles)}</span>{/each}
              </dd>
            {/if}
            <dt>الطبعة</dt>
            <dd>
              {b.edition}{#if b.editionNote}<span class="ed-note" data-edition-note>{' '}{b.editionNote}</span>{/if}
            </dd>
            <dt>مصدر النص</dt>
            <dd>{b.via}</dd>
          </dl>
          {#if b.note}<p class="note">{b.note}</p>{:else if !b.roles.length}<p class="note">{quotedFrom(b)}</p>{/if}
          {#if standings[b.id]}{@render proof(standings[b.id]!)}{/if}
        </li>
      {/if}
    {/each}
  </ul>
{/snippet}

<svelte:head><title>كيف كُتب الشرح · {appName}</title></svelte:head>

<AppBar back={{ href: '/', label: 'الرئيسية' }} title="كيف كُتب الشرح" />

<div class="method">
  <main id="main">
    <h1>كيف كُتب الشرح</h1>
    <p class="lead">
      يشرح {appName} في هذا الإصدار سورتي الفاتحة والبقرة، آيةً بعد آية. كتب الذكاء الاصطناعي عبارة الشرح، وأخذ معانيها من كتب علماء نذكر أسماءهم، ولم يأخذ من غيرها.
      وتحت كل جملة نصوص الكتب التي أُخذت منها بحروفها، فترى مصدرها بنفسك.
    </p>
    <p class="lead vs">{AI_DIFFERENCE}</p>

    <section>
      <h2>القواعد</h2>
      <ul class="rules">
        <li>
          نص القرآن لا يكتبه أحد بيده، ولا يكتبه الذكاء الاصطناعي. بل يُؤخذ من بيانات المصحف نفسها: «مصحف المدينة» برواية حفص عن عاصم، وهي القراءة المكتوبة في
          أكثر المصاحف اليوم.
        </li>
        <li>
          كل جملة في الشرح مأخوذة من نصوص في كتب العلماء، منقولة بحروفها. وإذا ضغطت على الجملة ظهرت تلك النصوص، مع اسم الكتاب ورقم المجلد والصفحة. وإن كانت
          الجملة تشرح كلمات بعينها من الآية، ظهرت تلك الكلمات أيضًا.
        </li>
        <li>
          يُنقل كلام ابن كثير من كتاب «<a href="#ibn-kathir">{yasir.title}</a>». وهو {yasir.about}
        </li>
        <li>
          مؤلفو الكتب التي يُؤخذ منها المعنى والأحكام والعقيدة من أهل السنة والجماعة على منهج السلف (الصحابة ومن تبعهم في القرون الأولى). وهؤلاء المؤلفون: {covered}.
          ومع كتاب كلٍّ منهم <a href="#books">أدناه</a> كلامُ عالمٍ فيه أو في منهج كتابه، بحروفه ومع صفحته. أما كتب فاضل صالح السامرائي فهي في بيان ألفاظ القرآن
          وأسلوبه، فيُؤخذ منها ما يذكره في اختيار هذه الكلمة أو هذا الترتيب، والتفصيل مع <a href="#samarrai">كتبه</a> أدناه.
        </li>
        <li>
          لا يُسمّى في الشرح عالمٌ من الأشاعرة أو الماتريدية أو المعتزلة، وهي فِرَقٌ خالفت السلفَ في صفات الله. وإذا ذكر الشرح قولًا لهذه الفرق، فمع ردّ علماء أهل السنة
          عليه، من كتبهم. وما تنقله الكتب عن عالمٍ خالف منهج السلف في صفات الله لا يُستعمل في الشرح، إلا ما قاله مؤلف الكتاب نفسه بكلامه، فيُنسب إلى المؤلف. أما
          نصوص الكتب تحت الشرح فتُعرض بحروفها، وقد تنقل عنهم.
          {#each sectsProof as s (s.page)}{@render proof(s)}{/each}
        </li>
        <li>
          ما وصف الله به نفسه نُثبته كما جاء، بما يليق بجلاله، من غير تكييف ولا تمثيل: فلا نقول كيف هي صفته، ولا نشبّهها بصفات المخلوقين. ولا نصرف لفظها إلى معنى
          آخر، ولا نضع مكانها ما ينتج عنها، فلا نقول: غضب الله هو عقوبته.
        </li>
        <li>
          لا يُوصف شيء في القرآن بأنه مجاز أو استعارة (أي: كلمة استُعملت في غير معناها الأصلي). ويتبع {appNamePlain} في ذلك ابن تيمية وابن القيم والشنقيطي وابن عثيمين،
          وهم علماء نفوا المجاز في القرآن. ومن علماء السنة من أثبته، كأبي يعلى وابن عقيل وابن قدامة. ويُبيَّن المعنى بكلام العلماء كما هو.
        </li>
        <li>
          في «ما قاله العلماء في ألفاظ الآية» يُذكر أحيانًا اسم الأسلوب: الاسم الذي يسمّي به علماء البلاغة طريقة التعبير في الآية. ولا يُذكر إلا حيث يسمّيه العالم
          الذي نُقل كلامه، في النص المنقول نفسه، بهذا الاسم أو باسم آخر له في كتب العلماء (فالقصر والحصر اسمان لشيء واحد). إلا اسمين يدلّان على ما يسأل عنه السؤال
          نفسه: «مناسبة ختام الآية» لسؤال عن آخر كلمات الآية، و«اختيار اللفظ» لسؤال عن سبب اختيار كلمة دون كلمة قريبة منها في المعنى. ويُشرح الاسم بعبارة الذكاء
          الاصطناعي، ثم يُنقل تعريفه من كلام العلماء بحروفه إن وُجد.
        </li>
        <li>
          عناوين الأسئلة، وترتيب الأسئلة والجمل، وتوزيع الأحكام في «الفهرس» على أبوابها (الصلاة، والصيام، وغيرهما): من وضع {appNamePlain}، كما يضع محقق الكتاب
          عناوين فصوله. أما الحكم نفسه فلا يُذكر إلا بكلام العالم: فإذا قرّر العنوان حكمًا (واجب، حرام، باطل، كفر، بدعة، وغيرها) فلا بد أن يقوله النص المنقول تحته
          بكلمة من كلمات العلماء فيه، وإلا كُتب العنوان سؤالًا.
        </li>
      </ul>
    </section>

    <section id="ai">
      <h2>ما يفعله الذكاء الاصطناعي وما لا يفعله</h2>
      <div class="two">
        <div class="card">
          <h3>يجوز له</h3>
          <ul>
            <li>أن يعيد الصياغة بعربية فصيحة سهلة.</li>
            <li>أن يجمع أقوال العلماء إذا اتفقت.</li>
            <li>أن يكتب أسئلة عن الآية، ويرتّب الجمل تحتها.</li>
            <li>أن يترك سلاسل الرواة (الأسانيد)، والشعر، وشرح قواعد النحو، والمكرر، وقراءات الآية الأخرى التي لا تغيّر معناها.</li>
            <li>
              أن يذكر اسم العالم حين يفيد ذكره: إذا كان القول قوله، أو كان هو الذي اختاره، أو كان من الصحابة أو التابعين (الذين تعلّموا من الصحابة). ولا يكتب
              «قال فلان:» إلا قبل كلامه بحروفه.
            </li>
          </ul>
        </div>
        <div class="card">
          <h3>لا يجوز له</h3>
          <ul>
            <li>
              أن يترك قولًا آخر في معنى الآية، إلا ما يُترك عمدًا (أدناه). وإذا اختلف العلماء كُتب ذلك فوق الجواب: «للعلماء فيها قولان» أو «للعلماء فيها ثلاثة
              أقوال».
            </li>
            <li>أن يضيف معنى أو مثالًا أو تعليلًا من عنده.</li>
            <li>أن يختار قولًا من الأقوال بنفسه. وإذا اختار عالمٌ قولًا، ذُكر اسمه معه: «اختاره الطبري».</li>
            <li>
              أن يذكر حديثًا عن النبي ﷺ إلا في حالة من هذه:
              <ul class="cases">
                <li>أن يكون الحديث في «{yasir.title}»، ولم يقل ابن كثير إنه ضعيف.</li>
                <li>أن يحكم خالد المزيني على صحته في كتابه عن أسباب النزول.</li>
                <li>أن يقول الكتاب الذي نُقل منه إن البخاري أو مسلمًا رواه، أو يحكم مؤلفه على صحته.</li>
              </ul>
              ويُذكر مع الحديث مَن رواه، أو ما قاله العالم في صحته.
            </li>
          </ul>
        </div>
      </div>
    </section>

    <section id="omitted">
      <h2>ما يُترك عمدًا ولماذا</h2>
      <ul class="rules">
        <li>صرف صفات الله وأفعاله عن معناها إلى معنى آخر (ويسمى التأويل)، كقول من قال: غضب الله عقوبته.</li>
        <li>قولٌ لم يقله إلا مؤلف خالف منهج السلف في صفات الله، كابن حزم.{@render proof(ibnHazmProof)}</li>
        <li>
          كل معنى لا دليل عليه إلا حديث لم تتحقق فيه الشروط المذكورة أعلاه. والأخبار الضعيفة (التي لا يُعتمد على نقلها)، ولو بقيت في «{yasir.title}».
        </li>
        <li>كل قراءة للآية ليست من القراءات العشر التي قبلها العلماء، وكل قراءة ردّها كتاب من هذه الكتب. وتُترك أيضًا القراءات التي لا تغيّر المعنى.</li>
        <li>
          تفاصيل الأخبار المنقولة عن كتب اليهود والنصارى التي لا يُعرف صدقها (وتسمى الإسرائيليات). إلا ما ذكره القرآن نفسه، وما بقي منها في «{yasir.title}» ومعه
          حكم ابن كثير عليه.
        </li>
      </ul>
      <p class="muted">
        وتحت كل شرح نصوص الكتب بحروفها، وفيها ما تركه الشرح عمدًا: الأخبار المنقولة عن كتب اليهود والنصارى، والأحاديث الضعيفة، وغيرها. ويُعرض كلام ابن كثير كما في
        «{yasir.title}»، وفي مكان ما حذفه منه علامة «…». ولا تُعرض تعليقات الذين أعدّوا الكتب للطبع.
      </p>
    </section>

    <section>
      <h2>الفحوص قبل النشر</h2>
      <ol class="checks">
        <li>
          <strong>فحص النقل بالحروف:</strong> برنامج يتحقق أن كل نص منسوب إلى كتاب موجود فيه بحروفه. ويتحقق أيضًا أن ألفاظ القرآن مأخوذة من بيانات المصحف لا مكتوبة،
          وأن معاني الكلمات منقولة من كتبها بحروفها.
        </li>
        <li>
          <strong>فحص العناوين والأسماء:</strong> برنامج يتحقق أن كل عنوان يقرّر حكمًا، وكل اسم أسلوب، وكل دعاء في قائمة الأدعية، يقوله النص المنقول تحته بلفظ من ألفاظ
          العلماء فيه.
        </li>
        <li>
          <strong>فحص الاستناد:</strong> ذكاء اصطناعي ثانٍ، بتعليمات مختلفة، يتحقق أن النص المنقول تحت كل جملة يقول ما تقوله الجملة. ويُعاد على كل جملة تتغيّر عبارتها
          أو نصوصها بعد ذلك.
        </li>
        <li><strong>فحص الاكتمال:</strong> ذكاء اصطناعي ثانٍ يتحقق أن الشرح لم يترك شيئًا مما قالته الكتب في المعنى، إلا ما يُترك عمدًا.</li>
        <li>
          <strong>فحص العقيدة:</strong> ذكاء اصطناعي ثانٍ يتحقق أن صفات الله أُثبتت كما جاءت، وأن الشرح لم يصرف لفظها إلى معنى آخر. ويُجرى على كل آية فيها صفة لله أو
          فعل من أفعاله، أيًّا كان الكتاب الذي نُقل منه.
        </li>
        <li>
          <strong>المقابلة بكتب العقيدة:</strong> ذكاء اصطناعي يقابل كل جملة في العقيدة، وكل حكم بالكفر أو الشرك أو النفاق أو البدعة أو الخلود في النار، بما قرّرته
          كتب عقيدة أهل السنة بنصوصها وصفحاتها، ويتحقق أن الحكم ذُكر بشروطه التي ذكرها كتابه. والكتب: «شرح العقيدة الواسطية» و«تعليق مختصر على كتاب لمعة الاعتقاد»
          و«القواعد المثلى في صفات الله وأسمائه الحسنى» و«القول المفيد على كتاب التوحيد» و«شرح كشف الشبهات» و«شرح العقيدة السفارينية» و«شرح ثلاثة الأصول»، كلها لابن
          عثيمين، و«شرح العقيدة الطحاوية» لابن أبي العز.
        </li>
      </ol>
      <p class="muted strong">لا يراجع الشرحَ عالمٌ قبل نشره: يكتبه الذكاء الاصطناعي، ويفحصه البرنامج والذكاء الاصطناعي كما ذُكر هنا.</p>
      <p class="muted">وتحت شرح كل آية رابط «أبلغ عنه»: من رأى في الشرح خطأً، أو جملةً لا تقولها نصوص كتبها، أبلغ عنه في موقع GitHub (ويحتاج حسابًا فيه).</p>
      <p class="muted">
        إذا لم ينجح شرح آية في الفحوص، لا يُنشر، وتُعرض نصوص الكتب وحدها مع عبارة «لم يُعدّ الشرح بعد». ويشرح هذا الإصدار سورتي الفاتحة والبقرة وحدهما، ولا شرح ولا
        نصوص لغيرهما بعد.
      </p>
    </section>

    <section id="books">
      <h2>الكتب</h2>
      <p class="muted">
        لكل كتاب: ما هو ومن كتبه، وما يُؤخذ منه في الشرح، وطبعته التي تُذكر مجلداتها وصفحاتها، ومن أين نُقلت حروفه («مصدر النص»): من مواقع على الإنترنت، مثل
        tafsir.app و«الموسوعة القرآنية» و«المكتبة الشاملة»، أو من صور صفحات الكتاب المطبوع.
      </p>
      {@render list(explained)}
    </section>

    <section id="definitions">
      <h2>تعريف أسماء الأساليب، والأسئلة العامة عن القرآن</h2>
      <p class="muted">
        لكل اسم أسلوب شرح قصير بعبارة الذكاء الاصطناعي، ثم تعريفه من كلام ابن عثيمين في {title('sharh-balagha')} أو {title('usul-tafsir')}، بحروفه ومع صفحته.
        و«مناسبة ختام الآية» تعريفها من كلام السعدي في {title('qawaid-hisan')}، و«اختيار اللفظ» من كلام ابن تيمية في {title('muqaddima-usul')}. وما لم يُعرّف في
        هذه الكتب يُعرض بشرحه القصير وحده.
      </p>
      <p class="muted">
        وفي الشرح أجوبة عن أسئلة عامة يلقاها القارئ في آيات كثيرة، مثل «لماذا لا نبحث عمّا لم يسمّه القرآن؟»، وكل جملة فيها مبنية على كلام العلماء بحروفه ومع
        صفحته: ابن عثيمين في {title('usul-tafsir')}، وابن تيمية في {title('muqaddima-usul')}، وفي جواب «ما معنى أن يرفع الله حكم آية؟» تفسير السعدي وتفسير ابن
        عثيمين للآية ١٠٦ من سورة البقرة.
      </p>
      {@render list(definers)}
    </section>

    <section>
      <h2>المصحف والخطوط والتلاوة</h2>
      <ul class="rules">
        <li>
          نص المصحف وتقسيم صفحاته: مجمع الملك فهد لطباعة المصحف الشريف، عبر مكتبة Quranic Universal Library (QUL). وخطوط صفحاته من Quran.com، واسمها QCF V4
          (طبعة ١٤٤١هـ).
        </li>
        <li>
          خط الآيات في عرض «آيةً بعد آية»، وحيث تُذكر الآيات في الشرح والبحث: «الخط الرقمي» Digital Khatt (برخصة OFL المفتوحة)، ونص الآيات بهذا الخط من نسخته في
          مكتبة QUL.
        </li>
        <li>خط الشرح وبقية التطبيق: Noto Sans Arabic (برخصة OFL المفتوحة).</li>
        <li>خط نصوص الكتب المنقولة بحروفها: Noto Naskh Arabic (برخصة OFL المفتوحة).</li>
        <li>التلاوات وتوقيت كلماتها: Quran.com وQuranicAudio.</li>
        <li>نص القرآن بالإملاء المعتاد، للبحث: <a href="https://tanzil.net" rel="noopener">Tanzil.net</a> (Tanzil Quran Text، Simple Clean، CC BY 3.0).</li>
      </ul>
    </section>

    <section id="source">
      <h2>مصدر التطبيق</h2>
      <ul class="rules">
        <li>
          شيفرة التطبيق، والشروح، ونصوص الكتب، وأدوات الفحص كلها منشورة على <a href={repoUrl} rel="noopener">GitHub</a>، يقرؤها من شاء ويشغّل الفحوص بنفسه، إلا
          فحصين يحتاجان ملفات لم تُنشر معها: نص تفسير ابن كثير الكامل، وقراءة صور صفحات «{yasir.title}».
        </li>
      </ul>
    </section>

    <section id="privacy">
      <h2>الخصوصية</h2>
      <ul class="rules">
        <li>لا حسابات ولا إحصاءات، ولا يُرسل التطبيق عنك شيئًا.</li>
        <li>
          يُقدَّم التطبيق من خوادم Cloudflare، فترى عنوان جهازك والصفحات والملفات التي يطلبها متصفحك، كما يرى كل موقع زوّاره. وإذا تعذّر تحميل شيء منه، فقد يرسل
          متصفحك إلى Cloudflare تقريرًا بذلك.
        </li>
        <li>تقدّمك، والآيات المفضّلة، وإعداداتك، ومكان قراءتك: كلها على جهازك وحده.</li>
        <li>حين تشغّل التلاوة يُطلب صوتها من download.quranicaudio.com، فيعرف ذلك الخادم عنوان جهازك والسورة التي تسمعها.</li>
      </ul>
    </section>
  </main>
</div>

<style>
  /* design A: one reading column; sections parted by space, not rules; cards with a hairline edge */
  .method {
    container-type: inline-size;
    max-inline-size: 600px;
    margin-inline: auto;
    padding: 8px 20px 48px;
  }
  h1 {
    font-size: 1.5rem;
    font-weight: 700;
    line-height: 1.4;
  }
  .lead {
    margin-block-start: 10px;
    font-size: calc(1.0625rem * var(--r));
    line-height: 1.95;
  }
  section {
    margin-block-start: 32px;
    scroll-margin-block-start: calc(var(--bar) + 8px);
  }
  h2 {
    margin-block-end: 10px;
    color: var(--ink);
    font-size: 1.1875rem;
    font-weight: 700;
  }
  h3 {
    margin-block-end: 8px;
    font-size: 1rem;
    font-weight: 700;
  }
  /* bullets are a short ink dash at the line's start; a long address (download.quranicaudio.com) wraps */
  .rules,
  .card ul {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
    overflow-wrap: break-word;
  }
  .rules > li,
  .card ul > li {
    position: relative;
    padding-inline-start: 20px;
    font-size: calc(1.0625rem * var(--r));
    line-height: 1.85;
  }
  .rules > li::before,
  .card ul > li::before {
    content: '';
    position: absolute;
    inset-block-start: 0.95em;
    inset-inline-start: 2px;
    inline-size: 9px;
    block-size: 2px;
    background: var(--ink-2);
  }
  .card .titles > li {
    padding-inline-start: 0;
  }
  .card .titles > li::before {
    content: none;
  }
  .two {
    display: grid;
    gap: 12px;
  }
  .card {
    padding: 14px 16px;
    border-radius: var(--r-l);
    box-shadow: inset 0 0 0 1px var(--line);
  }
  .checks {
    display: grid;
    gap: 10px;
    counter-reset: c;
  }
  .checks > li {
    position: relative;
    padding-inline-start: 28px;
    counter-increment: c;
    font-size: calc(1.0625rem * var(--r));
    line-height: 1.85;
  }
  .checks > li::before {
    content: counter(c, arabic-indic);
    position: absolute;
    inset-inline-start: 2px;
    color: var(--ink-2);
    font-weight: 700;
  }
  .muted {
    margin-block-start: 12px;
    color: var(--ink-2);
    font-size: calc(0.9375rem * var(--r));
    line-height: 1.85;
  }
  .muted.strong {
    padding-inline-start: 12px;
    border-inline-start: 3px solid var(--ink);
    color: var(--ink);
    font-weight: 600;
  }
  .part {
    display: block;
    color: var(--ink-2);
  }
  .books {
    display: grid;
    gap: 12px;
  }
  .books h3 {
    font-size: calc(1.0625rem * var(--r));
    line-height: 1.6;
  }
  .died,
  .ed-note {
    color: var(--ink-2);
  }
  /* the hadith rule's cases, under its sentence, with the card's own dashes */
  .card ul.cases {
    gap: 4px;
    margin-block: 4px;
  }
  dl {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 4px 12px;
    margin: 10px 0 0;
    font-size: calc(0.875rem * var(--r));
    line-height: 1.7;
  }
  dt {
    color: var(--ink-2);
  }
  dd {
    margin: 0;
  }
  .about {
    margin-block-start: 4px;
    font-size: calc(1rem * var(--r));
    line-height: 1.85;
  }
  .titles {
    display: grid;
    gap: 10px;
    margin-block-start: 12px;
    padding-block-start: 10px;
    border-block-start: 1px solid var(--line);
    font-size: calc(0.9375rem * var(--r));
  }
  .titles li {
    display: grid;
  }
  .title {
    font-weight: 600;
  }
  .edition,
  .via {
    color: var(--ink-2);
  }
  .via {
    font-size: 0.875rem;
  }
  .note {
    margin-block-start: 8px;
    color: var(--ink-2);
    font-size: calc(0.875rem * var(--r));
    line-height: 1.7;
  }
  /* a scholar's words on the author (standings.ts): the lead, the words in the books' face, where they are printed */
  .standing {
    margin-block: 10px 0;
    font-size: calc(0.9375rem * var(--r));
  }
  .standing figcaption,
  .standing .src {
    color: var(--ink-2);
    line-height: 1.7;
  }
  .standing blockquote {
    margin-block: 4px;
    padding-inline-start: 12px;
    border-inline-start: 2px solid var(--line);
    font-family: var(--read);
    font-size: var(--read-size);
    line-height: 2;
  }
  .standing .src {
    font-size: calc(0.875rem * var(--r));
  }
  @media (min-width: 700px) {
    .rules > li,
    .card ul > li,
    .checks > li,
    .lead {
      font-size: calc(1.125rem * var(--r));
      line-height: 1.95;
    }
    .two {
      grid-template-columns: 1fr 1fr;
    }
  }
</style>
