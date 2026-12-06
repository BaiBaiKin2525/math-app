// おおきい かずの ひきざん（3けた − 2けた）
//   ひっさん：いちの くらいから じゅんに 1つずつ こたえる。ひけない ときは となりから 10 かりる（くりさがり）。
//     かりた くらいは もとの すうじに せんを ひいて、うえに あたらしい かずを ちいさく かく（352 → 5 が 4、2 が 12）
//     じゅうの くらいが 0 の ときは ひゃくの くらいから かりて くる（305 − 48：0 が 10 → 9）
//   あんざん：こたえ だけ。ポイントが おおい（rewards.js の pointRuleFor）。こたえた あとに くふうの しかたを みせる

// くらいごとの けいさん：[{ place, top, bot, use, val, from, marks }]
//   use：かりた あとの うえの かず、from：どこから かりたか（-1：かりて いない）、marks：この くらいまで やった ときの うえの かず
function subColumns(a, b) {
  const n = lenOf(a);
  const top = [...Array(n)].map((_, p) => digitAt(a, p));
  const bot = [...Array(n)].map((_, p) => (p < lenOf(b) ? digitAt(b, p) : null));
  const eff = top.slice();
  const cols = [];
  for (let p = 0; p < n; p++) {
    const d = bot[p] ?? 0;
    let from = -1;
    if (eff[p] < d) {
      from = p + 1;
      while (eff[from] === 0) from++;       // 0 の くらいは とばして、もっと ひだりから かりる
      eff[from]--;
      for (let j = from - 1; j > p; j--) eff[j] = 9;   // 10 かりて きて、すぐ 1 かすので 9
      eff[p] += 10;
    }
    cols.push({ place: p, top: top[p], bot: bot[p], use: eff[p], val: eff[p] - d, from, marks: eff.slice() });
  }
  return cols;
}

const subBorrows = (a, b) => subColumns(a, b).filter((c) => c.from >= 0).length;
const subZero = (a, b) => subColumns(a, b).some((c) => c.from > c.place + 1);

// kind：none（くりさがり なし）／one（1かい）／two（2かい）／zero（0 を またぐ）
function subKind(a, b) {
  if (subZero(a, b)) return 'zero';
  return ['none', 'one', 'two'][subBorrows(a, b)];
}

function subMake(kind, maxA = 999) {
  for (let t = 0; t < 5000; t++) {
    let a = rand(101, maxA);
    if (kind === 'zero' && Math.random() < 0.35) a = rand(1, Math.floor(maxA / 100)) * 100;   // 300 − 47 など
    const b = rand(11, 99);
    if (b % 10 === 0 && Math.random() < 0.8) continue;
    if (subKind(a, b) === kind) return { a, b, label: `${a} − ${b}` };
  }
  return { a: 352, b: 78, label: '352 − 78' };
}

function subSet(kinds, count, maxA) {
  const bag = [];
  const out = [];
  let guard = 0;
  while (out.length < count && guard++ < 500) {
    if (!bag.length) bag.push(...shuffle(kinds));
    const q = subMake(bag.pop(), maxA);
    if (out.some((x) => x.a === q.a && x.b === q.b)) continue;
    out.push(q);
  }
  return shuffle(out);
}

// あんざんの くふう（こたえた あとに みせる）
function subTip(a, b) {
  const ones = b % 10;
  const tens = b - ones;
  if (ones >= 6) {
    const c = tens + 10;
    return {
      hint: `${b} を ${c} と かんがえて、まず ${a} − ${c} を けいさん しよう`,
      lines: [`${b} は ${c} より ${c - b} すくない`, `${a} − ${c} = ${a - c}`, `ひきすぎた ${c - b} を もどして ${a - c} + ${c - b} = <b>${a - b}</b>`],
    };
  }
  if (ones === 0) {
    return { hint: `${a} から ${tens / 10}つの 10 を ひこう`, lines: [`${a} − ${b} = <b>${a - b}</b>`] };
  }
  return {
    hint: `${b} を ${tens} と ${ones} に わけて、まず ${a} − ${tens}`,
    lines: [`${b} を ${tens} と ${ones} に わける`, `${a} − ${tens} = ${a - tens}`, `${a - tens} − ${ones} = <b>${a - b}</b>`],
  };
}

const SUBN_PROMPT = (q) => `<span class="sn-q">${q.a} − ${q.b} ＝ ？</span>`;

UNITS.subn = {
  steps(q) {
    if (q.anzan) {
      const tip = subTip(q.a, q.b);
      return [{
        kind: 'answer', expected: q.a - q.b,
        prompt: `<div class="sn-big">${q.a} − ${q.b} ＝</div>`,
        say: '🧠 あたまの なかで けいさん しよう', hint: tip.hint, anzan: true,
      }];
    }
    const cols = subColumns(q.a, q.b);
    // うえの くらいで ひく かずが ない ときは：1 かした ときだけ こたえる（かして いなければ そのまま おろす）
    const need = cols.filter((c) => c.bot !== null || (c.use !== c.top && c.use > 0));
    const steps = need.map((c) => {
      const pn = PLACE_NAMES[c.place];
      if (c.bot === null) {
        return {
          kind: 'answer', expected: c.use, col: c.place, prompt: SUBN_PROMPT(q), before: `${c.top} − 1 =`,
          say: `${pn}の くらいは となりに 1 かした から、${c.top} − 1`,
          hint: `となりに 1 かしたので 1 へるよ`,
        };
      }
      let say = `${pn}の くらいを ひこう`;
      if (c.from === c.place + 1) say = `${c.use - 10} から ${c.bot} は ひけない！ ${PLACE_NAMES[c.from]}の くらいから 10 かりて <b>${c.use} − ${c.bot}</b>`;
      else if (c.from > c.place + 1) say = `${PLACE_NAMES[c.place + 1]}の くらいが 0 なので、${PLACE_NAMES[c.from]}の くらいから かりて くるよ。<b>${c.use} − ${c.bot}</b>`;
      return {
        kind: 'answer', expected: c.val, col: c.place, prompt: SUBN_PROMPT(q), before: `${c.use} − ${c.bot} =`,
        say,
        hint: c.from >= 0 ? `かりて きた 10 を たして ${c.use}。${c.use} − ${c.bot} は？` : `${c.use} − ${c.bot} を けいさん しよう`,
      };
    });
    steps[steps.length - 1].finalCol = true;   // さいごに のこりの くらいを おろして こたえを いう
    return steps;
  },

  view(box, q) {
    const cols = subColumns(q.a, q.b);
    const n = cols.length;
    const view = { active: -1, markCol: -1, written: {}, tip: null };

    view.hissanHTML = () => {
      const places = [...Array(n).keys()].reverse();
      const marks = view.markCol >= 0 ? cols[view.markCol].marks : cols.map((c) => c.top);
      const cell = (content, p, extra = '') => `<span class="h-cell${p === view.active ? ' act' : ''}${extra}">${content}</span>`;
      let h = `<div class="hissan sn" style="grid-template-columns: .9em repeat(${n}, 1.3em)">`;
      // かりた あとの かず（ちいさく あかで）
      h += '<span></span>' + places.map((p) => cell(marks[p] !== cols[p].top ? marks[p] : '&nbsp;', p, ' sn-mark')).join('');
      h += '<span></span>' + places.map((p) => cell(cols[p].top, p, ` h-a${marks[p] !== cols[p].top ? ' sn-strike' : ''}`)).join('');
      h += '<span class="h-op">−</span>' + places.map((p) => cell(cols[p].bot ?? '', p, ' h-b')).join('');
      h += '<span class="h-line"></span>' + places.map((p) => cell(view.written[p] ?? (p === view.active ? '?' : ''), p, ' h-ans')).join('');
      return h + '</div>';
    };

    view.draw = () => {
      if (q.anzan) {
        box.innerHTML = view.tip
          ? `<div class="sn-tip"><div class="sn-tip-title">💡 あんざんの くふう</div>${view.tip.map((l) => `<div>${l}</div>`).join('')}</div>`
          : '<div class="sn-think"><span>🧠</span><div>あたまの なかで けいさん！</div><small>ひっさんは かかないで、こたえ だけ いれよう</small></div>';
        return;
      }
      box.innerHTML = `<div class="hissan-big">${view.hissanHTML()}</div>`;
      fitHissan(box, box.clientWidth - 48, box.clientHeight - 28, 36, 130);
    };
    view.layout = () => view.draw();
    return view;
  },

  enter(view, step) {
    if (step.col === undefined) return;
    view.active = step.col;
    view.markCol = step.col;
  },

  after(view, step) {
    const q = unitApi.q();
    if (step.anzan) {
      view.tip = subTip(q.a, q.b).lines;
      view.draw();
      return;
    }
    view.written[step.col] = step.expected;
    if (step.finalCol) {
      // のこりの くらいを そのまま おろす（0 に なった ひゃくの くらいは かかない）
      for (const c of subColumns(q.a, q.b)) {
        if (view.written[c.place] === undefined && c.bot === null && c.use > 0) view.written[c.place] = c.use;
      }
      view.active = -1;
      unitApi.say(`こたえは ${q.a - q.b}`);
    }
    view.draw();
  },
};

// ---------- メニュー（おおきい かずの たしざん の すぐ あと） ----------

const SUBN_GROUP = 'おおきい かずの ひきざん';
const SUBN_LEVELS = [
  {
    id: 'subn1', title: 'くりさがり 1かい', desc: '3けた − 2けた（352 − 27・325 − 72 など）',
    make: () => subSet(['one'], QUESTIONS_PER_SET),
  },
  {
    id: 'subn2', title: 'くりさがり 2かい', desc: 'いちも じゅうも かりる（352 − 78 など）',
    make: () => subSet(['two'], QUESTIONS_PER_SET),
  },
  {
    id: 'subn3', title: '0 を またぐ', desc: '305 − 48・400 − 67 など',
    make: () => subSet(['zero'], QUESTIONS_PER_SET),
  },
  {
    id: 'subnmix', title: 'ごちゃまぜ', desc: 'くりさがり なし〜0 を またぐ まで',
    make: () => subSet(['none', 'one', 'one', 'two', 'two', 'zero'], QUESTIONS_PER_SET),
  },
  {
    id: 'anz1', title: '🧠 あんざん ①', desc: 'くりさがり 1かい・こたえ だけ（ポイント アップ）', anzan: true,
    make: () => subSet(['one'], QUESTIONS_PER_SET, 499),
  },
  {
    id: 'anz2', title: '🧠 あんざん ②', desc: 'くりさがり 2かい・こたえ だけ（ポイント アップ）', anzan: true,
    make: () => subSet(['two'], QUESTIONS_PER_SET),
  },
  {
    id: 'anz3', title: '🧠 あんざん ③', desc: 'ごちゃまぜ・0 を またぐ も（ポイント アップ）', anzan: true,
    make: () => subSet(['none', 'one', 'two', 'two', 'zero', 'zero'], QUESTIONS_PER_SET),
  },
].map((l) => ({
  ...l, type: 'subn', group: SUBN_GROUP,
  make: l.anzan ? () => l.make().map((q) => ({ ...q, anzan: true })) : l.make,
}));
{
  const lastAdd = LEVELS.map((l) => l.group).lastIndexOf('おおきい かずの たしざん');
  LEVELS.splice(lastAdd < 0 ? LEVELS.length : lastAdd + 1, 0, ...SUBN_LEVELS);
}
