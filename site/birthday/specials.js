// 스페셜 무대: 특정 곡에서만 고를 수 있는 무대.
// 1. 기본 무대가 늘 기본값이다. 앱(app.js 의 spec)은 이 무대를 골랐다는 사실을 저장하지 않는다
// 2. 무대는 초를 모른다. 여기서 초를 박으로 바꿔 넘긴다. 0박이 첫 마디 첫 박이고, 50마디 첫 박은 (50-1)*4 = 196박이다
// 3. 소리와 악보는 건드리지 않는다. 그리다가 오류가 나면 앱이 fail 을 부르고 기본 무대로 돌아간다
// 4. 움직임 줄이기를 켠 기기에서는 still 에 적힌 박의 그림 한 장만 보인다
//
// 새 무대는 파일 하나로 만들어 Specials.add 로 더한다:
//   { id, fits(악보 파일 이름), beats, ruler:[{ insts:[악기 id…], at:[그 악기 음표의 악보 위치(박)…] }], still(d), make(d,W,H) → { spots(), draw(g,박,고른 악기) } }
//   d = { N:[{ t, e (박), i 악기 번호, n 음높이, v 세기, s 씨앗 }], inst:[[id, 이름, 색, 줄, 낮은음, 높은음, 순서]], calm, look, ask, given }
//   그림이 여럿이면 look(악보 파일 이름) → 그림 이름. 무대는 d.look 을 본다
//   사용자에게 묻는 무대(2026-12-27, 생일)는 ask:[{ key, label, max, default, at, from, say }], fonts:[{ look, family, weight, file }], load(그림, given) 을 더하고 make 가 answer(답, given) 도 돌려준다
//   영상으로 받을 수 있는 무대(2026-12-27, 동물 악단)는 clip:{ look, poster(박), font, name(답), title(답), parts:[{ key, label, say, from, card, to (박) }] } 을 더한다. 곡의 끝까지 담는 대목은 card, to 대신 after(끝 카드의 초)를 적는다. 만드는 일은 clip.js 가 하고, 그때 d.clip 이 참이다(guide 를 적은 대목은 평소처럼 그린다)
//   답은 이 기기의 localStorage 에만 둔다. 서버로 보내지 않는다. 묻는 화면은 ask.js
// 무대의 코드(special-<파일>.js)는 첫 화면에서 받지 않고, 그 무대가 있는 곡을 열 때 받는다(2026-12-27). 새 무대는 아래 FILES 에도 한 줄 적는다. 받지 못하면 무대 단추가 없을 뿐 음악은 그대로 간다
window.Specials = (() => {
  const FILES = [['king', /^grieg-mountain-king/], ['sugarplum', /^tchaikovsky-sugarplum/], ['birthday', /^birthday-(animals|garden)-maru/], ['birthday-2027', /^birthday-sheep-maru/, 'birthday']], V = (((typeof document === 'object' && document.currentScript || {}).src || '').match(/\?v=.*$/) || [''])[0], going = new Map(), here = new Set(); // 파일의 이름과 무대의 id 는 다를 수 있다. 셋째 칸은 한집 무대: 적은 이름과 따로 넣어 둔 글귀를 그 무대와 함께 쓰고, 버전을 바꿔도 무대가 켜진 채 이어진다(이때 파일 이름과 무대 id 가 같아야 한다)
  const idOf = (file) => (FILES.find(([, re]) => re.test((file || '').normalize('NFC'))) || [])[0], url = (id) => `/special-${id}.js${V}`, homeOf = (id) => (FILES.find(([x]) => x === id) || [])[2] || id;
  function want(file) { // 그 곡의 무대를 받는다. 받았거나 없는 곡이면 true. 받지 못했으면 false 이고, 다음에 곡을 열거나 연결이 돌아오면 다시 받는다
    const id = idOf(file); if (!id || here.has(id)) return Promise.resolve(true); if (going.has(id)) return going.get(id);
    const p = new Promise((ok) => { const s = document.createElement('script'); s.src = url(id); s.onload = () => { here.add(id); ok(true); }; s.onerror = () => { s.remove(); ok(false); }; document.head.append(s); }).then((ok) => { going.delete(id); if (ok) window.dispatchEvent(new Event('special-here')); return ok; });
    going.set(id, p); return p;
  }
  const list = [], dead = new Set(), memo = new WeakMap(), frac = (x) => x - Math.floor(x);
  const calm = () => (window.Settings && window.Settings.calm()) || typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 박자 자: 악보 위치를 아는 악기의 음표를 차례로 맞대어 그 연주의 빠르기를 읽는다. 지휘가 달라도 악보가 같으면 맞는다. 음표 수가 다르면 다른 악보로 보고 무대를 내놓지 않는다
  function measure(def, notes) {
    const M = new Map();
    def.ruler.forEach((r) => { const L = r.insts.map((id) => notes.filter((n) => n.inst === id)).find((x) => x.length === r.at.length); if (!L) return; const T = L.map((n) => n.start).sort((a, b) => a - b); r.at.forEach((p, i) => { if (!M.has(p) || T[i] < M.get(p)) M.set(p, T[i]); }); });
    const K = [...M].sort((a, b) => a[0] - b[0]), n = K.length; if (n < 8) return null;
    for (let i = 1; i < n; i++) { const pace = (K[i][1] - K[i - 1][1]) / (K[i][0] - K[i - 1][0]); if (!(pace > 0.08 && pace < 4)) return null; }
    const head = (K[4][1] - K[0][1]) / (K[4][0] - K[0][0]), j = Math.min(n - 2, K.findIndex((x) => x[0] >= K[n - 1][0] - 24)), tail = (K[n - 1][1] - K[j][1]) / (K[n - 1][0] - K[j][0]);
    return (t) => { if (t <= K[0][1]) return K[0][0] + (t - K[0][1]) / head; if (t >= K[n - 1][1]) return K[n - 1][0] + (t - K[n - 1][1]) / tail; let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (K[m][1] <= t) a = m; else b = m; } return K[a][0] + (t - K[a][1]) / (K[b][1] - K[a][1]) * (K[b][0] - K[a][0]); };
  }
  const beatOf = (def, notes) => { let m = memo.get(notes); if (!m) memo.set(notes, m = {}); if (!(def.id in m)) m[def.id] = measure(def, notes); return m[def.id]; };

  // ----- 묻는 글 -----
  const KEY = 'orchestra-ask', kits = new Map(), faces = new Map(), last = new Map();
  const saved = () => { try { const x = JSON.parse(window.PAGE_MEMORY.getItem(KEY)); return x && typeof x === 'object' ? x : {}; } catch (e) { return {}; } };
  // 빈칸, 보이지 않는 글자, 앞 글자에 붙는 부호(이모지의 모양 지정 포함)는 뺀다. 한 글자로 세어지는데 그릴 것이 없다
  // 길이는 폭으로 센다: 한글은 1, 로마자와 숫자는 반. max 5 는 한글 다섯 자, 영문 열 자
  // 영어 화면에서는 이름 속 빈칸 하나를 남기고(Mary Ann), 휴대폰 글자판이 넣는 둥근 따옴표를 곧은 것으로 바꾼다(O'Neil)
  const EN = typeof tr === 'function' && tr.en, half = (c) => c < '\u0250', size = (s) => Math.ceil([...s].reduce((a, c) => a + (half(c) ? 0.5 : 1), 0));
  const clean = (q, s) => { let out = '', w = String(s ?? '').normalize('NFC'); w = EN ? w.replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').replace(/[\p{C}\p{M}\u3164\u2800]/gu, '').trim() : w.replace(/[\s\p{C}\p{M}\u3164\u2800]/gu, ''); for (const c of w) { if (size(out + c) > q.max) break; out += c; } return out.trim(); };
  // 큰 이름의 글자 자리. g 에 글꼴(크기 px)이 정해져 있다. U: 온 폭(한글 한 자가 1), c: 가운데에서 잰 글자마다의 자리, turn: 글자가 피는 음(네 자까지는 한 자에 한 음, 넘으면 고르게 나눈다)
  const row = (name, g, px) => { const w = [...name].map((c) => (half(c) ? Math.min(1, Math.max(0.36, g.measureText(c).width / px + 0.1)) : 1)), U = w.reduce((a, b) => a + b, 0), n = w.length; let x = -U / 2; return { n, U, c: w.map((v) => (x += v) - v / 2), turn: (j, m) => (n <= m ? j : Math.floor(j * m / n)) }; };
  const answers = (def) => { const own = saved()[homeOf(def.id)] || {}; return Object.fromEntries((def.ask || []).map((q) => [q.key, clean(q, own[q.key])]).filter((x) => x[1])); };
  function keep(def, a) { // 비운 답은 지운다. 적지 못해도(저장이 막힌 창) 지금 화면에서는 쓴다
    const all = saved(), own = Object.fromEntries((def.ask || []).map((q) => [q.key, clean(q, a[q.key])]).filter((x) => x[1])); if (Object.keys(own).length) all[homeOf(def.id)] = own; else delete all[homeOf(def.id)];
    try { if (Object.keys(all).length) window.PAGE_MEMORY.setItem(KEY, JSON.stringify(all)); else window.PAGE_MEMORY.removeItem(KEY); return true; } catch (e) { return false; }
  }
  const lookOf = (def, file) => (def.look ? def.look((file || '').normalize('NFC')) : '');
  // 이 앱에 따로 넣어 둔 글귀(special-<무대>.local.js, 저장소에 없음)와 무대의 글꼴. 없으면 없는 대로 간다
  function kit(def, look) {
    let k = kits.get(def.id); if (!k) kits.set(def.id, k = { given: null, done: false, p: null });
    if (!k.p) k.p = new Promise((ok) => { ok(); })
      .then(() => { k.given = window[`${homeOf(def.id).toUpperCase()}_LOCAL`] || null; return def.load && def.load(look, k.given); }).catch(() => {}).then(() => { k.done = true; });
    else if (k.done && def.load && k.look !== look) def.load(look, k.given);
    k.look = look; return k;
  }
  // 적은 글자를 그릴 글꼴. 답이 있을 때만 받는다. 받지 못하면(인터넷 없음) 기기 글꼴로 그리고 다음에 다시 받는다
  const face = (f) => { if (!faces.has(f.file)) { const x = new FontFace(f.family, `url(${window.PAGE_ROOT}fonts/${f.file})`, { weight: f.weight }); faces.set(f.file, x.load().then(() => { document.fonts.add(x); }, () => { faces.delete(f.file); })); } return faces.get(f.file); };
  const letters = (def, look) => Promise.all((def.fonts || []).filter((f) => f.look === look).map(face));
  // 주아체의 라틴 글자. 원래 글꼴에 없는 é, ñ 같은 유럽 글자를 더한 조각이다(tools/birthday_latin.py). 영어 화면의 무대는 정해진 글귀도 이것으로 쓰므로 늘 받는다
  const latin = () => face({ family: 'BirthdayJua', weight: '400', file: 'birthday-jua-latin.woff2' });

  return {
    want, urls: (file) => { const id = idOf(file); return id ? [url(id), ...(homeOf(id) === 'birthday' ? ['/special-birthday.local.js?v=2'] : [])] : []; }, // urls: 기기에 저장한 곡과 함께 둘 것
    list, home: (x) => homeOf(typeof x === 'string' ? idOf(x) : x.id), answers, keep, clean, size, row, latin, look: lookOf, letters, given: (def) => (kits.get(def.id) || {}).given || null,
    secOf(def, notes, beat) { const at = beatOf(def, notes); let a = 0, b = Math.max(...notes.map((n) => n.end)); for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (at(m) < beat) a = m; else b = m; } return a; }, // 박 → 이 연주의 초
    add(def) { if (!list.some((d) => d.id === def.id)) list.push(def); },
    of(file, notes) { const d = list.find((x) => !dead.has(x.id) && x.fits((file || '').normalize('NFC'))); if (!d || !beatOf(d, notes)) return null; last.set(d.id, file); if (d.ask) kit(d, lookOf(d, file)); return d; },
    beatOf, calm,
    fail(def) { dead.add(def.id); }, // 앱을 다시 열 때까지 이 무대는 고를 수 없다
    open(def, notes, inst, W, H, file = last.get(def.id), more = {}) { // file: 악보 파일 이름. 없으면 of 에서 마지막으로 본 것 // inst: 화면에 앉힐 차례대로 [id, 이름, 색, 줄, 낮은음, 높은음, 순서]
      const beat = beatOf(def, notes), ix = new Map(inst.map((c, i) => [c[0], i])), still = calm(), N = [];
      notes.forEach((n) => { const i = ix.get(n.inst); if (i !== undefined) N.push({ t: beat(n.start), e: beat(n.end), i, n: n.note, v: n.vel, s: frac((N.length + 1) * 0.6180339887) }); }); N.sort((a, b) => a.t - b.t);
      const look = lookOf(def, file), k = def.ask ? kit(def, look) : null, d = { N, inst, calm: still, look, ask: answers(def), given: k && k.given, ...more }, stage = def.make(d, W, H), fixed = still ? def.still(d) : 0;
      const answer = (a) => { if (stage.answer) stage.answer(a || answers(def), k && k.given); };
      if (k) { const late = () => { answer(); window.dispatchEvent(new Event('special-ready')); }; if (!k.done) k.p.then(late); if (Object.keys(d.ask).length) k.p.then(() => letters(def, look)).then(late); }
      return { spots: () => stage.spots(), answer, draw: (g, sec, f, at) => stage.draw(g, at ?? (still ? fixed : beat(sec)), f) }; // at: 적는 동안 보여 줄 박
    }
  };
})();
