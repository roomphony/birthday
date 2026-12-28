// 생일 노래 만들기 페이지
// 1. 무대(stage.js), 무대의 틀(specials.js), 영상 만들기(clip.js)는 오카 앱의 것이다. 바로 아래는 그것들이 앱에서 받던 값을 대신 준다
// 2. 서버가 없다. 이름은 어디에도 적어 두지 않고 보내지 않는다. 링크에 실을 때는 서버로 가지 않는 # 뒤에 둔다
// 3. 링크로 받은 이름은 남이 적은 글이다. 한글 다섯 자(영문 열 자)로 자르고, 글자로만 그린다(innerHTML 에 넣지 않는다)
// 5. 말이 둘이다(2026-12-28). 영어가 기본이고 한국어는 ko/ 아래에 있다. 글은 tr('한국어', 'English')로 나란히 적는다. 주소가 말을 정하고, 단추로 건너가면 적은 이름이 # 뒤로 따라간다
// 4. 무대가 둘이다(2026-12-28). 소리는 같고 그림만 다르다. 2027/ 은 같은 화면을 양 무대로 여는 문이다. 링크의 미리보기 그림을 따로 두려고 주소를 나눴다
const $ = (id) => document.getElementById(id), audioEl = $('main-audio'), SONG = window.BIRTHDAY_SONG, ROOT = window.PAGE_ROOT;
const LOOKS = { animals: { file: 'birthday-animals-maru.mid', at: '', head: tr('동물 악단이 생일 노래를 불러요', 'an animal band plays Happy Birthday'), alt: tr('동물 악단 무대', 'The animal band stage') }, sheep: { file: 'birthday-sheep-maru.mid', at: '2027/', head: tr('양 2027마리가 생일 노래를 불러요', '2027 sheep sing Happy Birthday'), alt: tr('2027 붉은 양의 해 무대', 'The 2027 sheep stage') } };
const state = { scoreName: LOOKS.animals.file, parsed: { durationSec: SONG.seconds, notes: SONG.notes.map(([i, start, end, note, vel]) => ({ inst: SONG.inst[i][0], start, end, note, vel })) }, syncedNotes: null, sync: null, playing: false, mode: 'orchestra', preset: '', layout: '' };
const spec = { on: true }, full = { on: false }, scene = { key: '', obj: null }, held = null, PKG = { sound: (f) => f }, metaOf = () => ({ synthFile: 'audio/small.m4a' });
const lanes = { list: SONG.inst.map(([id, short, tone, row, , , ord]) => ({ id, short, tone, row, ord })), range: new Map(SONG.inst.map(([id, , , , lo, hi]) => [id, [lo, hi]])) };
const S = window.Specials, specialHere = () => S.of(state.scoreName, state.parsed.notes); let def = specialHere(), Q = def.ask[0], look = 'animals';
window.Ask = { open() { $('to').focus(); } };

let name = '', mode = 'show', raf = 0, fit = 0, slow = 16, last = 0, sharp = 1; // mode: show(이름이 핀 장면을 보여 줌) 또는 song(노래의 자리)
const tell = (s, ms = 3400) => { const t = $('toast'); t.textContent = s; t.hidden = false; clearTimeout(tell.t); tell.t = setTimeout(() => { t.hidden = true; }, ms); };
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ----- 무대 -----
function renderFrame() {
  const c = $('stream'), r = $('stage').getBoundingClientRect(), W = Math.round(r.width), H = Math.round(r.height), d = Math.min(2, window.devicePixelRatio || 1) * sharp; if (!W || !H) return; const key = `${W}|${H}|${d}`;
  if (scene.key !== key) { c.width = Math.round(W * d); c.height = Math.round(H * d); scene.obj = S.open(def, state.parsed.notes, SONG.inst, W, H, state.scoreName); scene.key = key; }
  const g = c.getContext('2d', { alpha: false }); g.setTransform(d, 0, 0, d, 0, 0); g.save(); g.imageSmoothingQuality = /Chrome\//.test(navigator.userAgent) ? 'medium' : 'high'; scene.obj.draw(g, audioEl.currentTime || 0, -1, mode === 'show' ? Q.at : undefined); g.restore();
}
function clock() { const t = audioEl.currentTime || 0, D = audioEl.duration || SONG.seconds; $('clock').textContent = mmss(t); if (!$('seek').matches(':active')) $('seek').value = Math.round(t / D * 1000); $('seek').setAttribute('aria-valuetext', mmss(t)); }
function loop(now) { // 느린 기기에서는 그림을 조금 덜 촘촘하게 그려 끊김을 줄인다
  raf = 0; if (!state.playing) return; const dt = now - last; last = now; if (dt > 0 && dt < 250) { slow = slow * .95 + dt * .05; if (slow > 25 && sharp > .55) { sharp = Math.max(.5, sharp - .17); slow = 16; } }
  renderFrame(); clock(); raf = requestAnimationFrame(loop);
}
function mark() {
  state.playing = !audioEl.paused; $('play').hidden = state.playing; $('bar').hidden = mode === 'show'; $('play').querySelector('span').textContent = mode === 'song' && audioEl.currentTime > 1 && !audioEl.ended ? tr('이어 듣기', 'Continue') : tr('노래 듣기', 'Play the song');
  if (state.playing && !raf) { last = performance.now(); slow = 16; raf = requestAnimationFrame(loop); }
}
// 노래는 통째로 받아 이 화면 안의 주소(blob)로 튼다. 자리만 골라 받기(Range)를 모르는 곳에 올려도 아이폰에서 소리가 나고, 자리를 옮길 수 있다
let song = null;
const load = () => song || (song = fetch(`${ROOT}audio/small.m4a`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => { audioEl.src = URL.createObjectURL(new Blob([b], { type: 'audio/mp4' })); }).catch((e) => { song = null; throw e; }));
async function togglePlay(e, from) { // from: 그 자리부터(초)
  if (!audioEl.paused && from === undefined) { audioEl.pause(); return; } const late = !audioEl.src; if (late) tell(tr('노래를 받고 있습니다.', 'Loading the song.'), 20000);
  try { await load(); if (late) $('toast').hidden = true; if (audioEl.ended) audioEl.currentTime = 0; if (from !== undefined) audioEl.currentTime = from; mode = 'song'; await audioEl.play(); quiet(); } catch (e) { if (e.name === 'NotAllowedError') tell(tr('준비됐습니다. 한 번 더 눌러 주세요.', 'Ready. Please tap once more.')); else if (e.name !== 'AbortError') tell(tr('노래를 받지 못했습니다. 인터넷 연결을 확인해 주세요.', 'Could not load the song. Please check your connection.')); }
}
// 휴대폰에서 처음 틀 때 한 번, 2초 동안 알린다
let told = false; const quiet = () => { if (told) return; told = true; if (matchMedia('(pointer:coarse)').matches) tell(/iPhone|iPad|Macintosh/.test(navigator.userAgent) ? tr('소리가 안 들리면 기기 옆면 무음 스위치와 음량을 확인해 주세요.', 'No sound? Check silent mode and the volume.') : tr('소리가 안 들리면 음량을 확인해 주세요.', 'No sound? Check the volume.'), 2000); };
['play', 'pause', 'ended'].forEach((n) => audioEl.addEventListener(n, () => { mark(); clock(); renderFrame(); }));
$('play').addEventListener('click', togglePlay); $('pause').addEventListener('click', togglePlay); $('stream').addEventListener('click', togglePlay);
$('seek').addEventListener('input', () => { if (!audioEl.src) return; mode = 'song'; audioEl.currentTime = $('seek').value / 1000 * (audioEl.duration || SONG.seconds); clock(); if (audioEl.paused) renderFrame(); });
audioEl.addEventListener('seeked', () => { if (audioEl.paused) renderFrame(); });
new ResizeObserver(() => { cancelAnimationFrame(fit); fit = requestAnimationFrame(renderFrame); }).observe($('stage'));
window.addEventListener('special-ready', renderFrame);

// ----- 이름 -----
async function call(v) { // 무대의 이름을 바꾼다. 글꼴이 늦으면 기기 글꼴로 먼저 그리고, 온 뒤에 다시 그린다
  name = v; S.keep(def, { [Q.key]: v }); const draw = () => { if (name !== v) return; if (scene.obj) scene.obj.answer({ [Q.key]: v }); renderFrame(); }; draw(); if (v) { await S.letters(def, S.look(def, state.scoreName)); draw(); }
}
function wear(k) { // 무대를 바꾼다. 이름과 노래의 자리는 그대로 이어진다. 그 무대의 코드를 받지 못했으면 동물 악단으로 남는다
  state.scoreName = LOOKS[k].file; const d = specialHere(); if (!d) { document.querySelector(`#looks [value=${k}]`).disabled = true; if (k !== 'animals') wear('animals'); return; }
  look = k; def = d; Q = def.ask[0]; scene.key = ''; $('head').lastElementChild.textContent = LOOKS[k].head; $('stream').setAttribute('aria-label', LOOKS[k].alt); document.querySelector(`#looks [value=${k}]`).checked = true; call(name);
}
$('looks').addEventListener('change', (e) => wear(e.target.value));
const letters = () => [...name].reduce((n, c) => n + S.size(c + c), 0); // 영어 화면은 글자 수로 센다. 로마자 하나가 1, 한글 하나가 2
function hint() { $('count').textContent = tr(`${S.size(name)}/${Q.max}`, `${letters()}/${Q.max * 2}`); $('tip').textContent = name ? tr('노래에서 이름을 부르는 장면입니다.', 'This is the moment the song reaches the name.') : tr('이름을 적으면 무대의 글자가 바뀝니다.', 'Type a name and watch it appear on the stage.'); inapp(); }
function typed(fixed) { // fixed: 한글을 짓는 중이 아니다. 짓는 동안에는 칸을 건드리지 않는다
  $('toast').hidden = true; const f = $('to'), v = S.clean(Q, f.value); if (fixed && v !== (tr.en ? f.value.trimEnd() : f.value)) f.value = v; if (v !== name) { if (!audioEl.paused) audioEl.pause(); mode = 'show'; mark(); call(v); } hint();
}
$('to').addEventListener('input', (e) => typed(!e.isComposing)); $('to').addEventListener('compositionend', () => typed(true));
const ready = () => { typed(true); if (name) return true; $('to').focus(); tell(tr('받는 사람 이름을 먼저 적어 주세요.', 'Please type a name first.')); return false; };
const make = () => { if (!ready()) return; $('to').blur(); window.Clip.open(); };
$('make').addEventListener('click', make); $('who').addEventListener('submit', (e) => { e.preventDefault(); typed(true); $('to').blur(); }); // 글자판의 완료를 누르면 글자판만 닫는다
$('clip-box').addEventListener('close', () => { mark(); $('make').focus({ preventScroll: true }); });

// ----- 링크: 이름은 # 뒤에만 둔다. 주소를 여는 서버의 기록에 남지 않는다 -----
const address = (key, ko = !tr.en) => `${new URL(`${ROOT || './'}${ko ? 'ko/' : ''}${LOOKS[look].at}`, location.href.split(/[?#]/)[0]).href}${name ? `#${key}=${encodeURIComponent(name)}` : ''}`; // to: 받는 화면, for: 이름이 적힌 만드는 화면
$('link').addEventListener('click', async () => {
  if (!ready()) return; const url = address('to');
  if (matchMedia('(pointer:coarse)').matches && navigator.share) { try { await navigator.share({ url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); tell(tr('링크를 복사했습니다. 카톡에 붙여 넣어 보내세요.', 'Link copied. Paste it into a message.')); } catch (e) { tell(tr('이 브라우저에서는 링크를 복사하지 못합니다. 영상으로 보내 주세요.', 'This browser cannot copy the link. Please send a video instead.')); }
});
$('lang').addEventListener('click', () => { $('lang').href = address(document.body.classList.contains('got') ? 'to' : 'for', tr.en); }); // 고른 무대와 적은 이름을 들고 다른 말로 건너간다
function arrive() { // 링크로 들어왔으면 받는 화면, 아니면 만드는 화면
  const h = new URLSearchParams(location.hash.slice(1)), to = S.clean(Q, h.get('to')), got = Boolean(to), v = to || S.clean(Q, h.get('for'));
  document.body.classList.toggle('got', got); $('who').hidden = $('looks').hidden = got; $('card').hidden = !got; $('head').hidden = got; $('got').hidden = !got; $('got').textContent = got ? tr(`${v}, 생일 축하해!`, `Happy birthday, ${v}!`) : '';
  if (!audioEl.paused) audioEl.pause(); mode = 'show'; $('to').value = got ? '' : v; call(v); hint(); mark();
}
$('hear').addEventListener('click', (e) => { togglePlay(e, S.secOf(def, state.parsed.notes, Q.from)); $('stage').scrollIntoView({ block: 'nearest' }); });
$('save').addEventListener('click', () => window.Clip.open());
$('mine').addEventListener('click', () => { history.replaceState(null, '', location.pathname); arrive(); window.scrollTo(0, 0); $('to').focus({ preventScroll: true }); });
window.addEventListener('hashchange', arrive);

// ----- 카톡 같은 앱 안의 브라우저는 만든 파일을 저장하지 못한다. 보는 것은 되고, 만들기는 밖에서 하게 안내한다 -----
function inapp() {
  const ua = navigator.userAgent, kakao = /KAKAOTALK/i.test(ua), other = /Instagram|FBAN|FBAV|NAVER\(inapp|Line\/|DaumApps|musical_ly|BytedanceWebview|Snapchat/i.test(ua), box = $('inapp'), a = $('out'), got = document.body.classList.contains('got'); box.hidden = !(kakao || other); $('save').hidden = kakao; if (box.hidden) return;
  box.querySelector('p').textContent = kakao ? tr(`카톡 안에서는 영상을 저장할 수 없습니다. 사파리나 크롬으로 열면 ${got ? '내 축하 영상을 저장할' : '만들'} 수 있습니다.`, `Videos cannot be saved inside KakaoTalk. Open this page in Safari or Chrome to ${got ? 'save your birthday video' : 'make one'}.`) : tr('이 앱 안에서는 영상을 저장하지 못할 수 있습니다. 메뉴에서 ‘브라우저로 열기’를 골라 주세요.', 'Videos may not save inside this app. Choose “Open in browser” from the menu.');
  a.hidden = !kakao; if (kakao) a.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(address(got ? 'to' : 'for'))}`;
}

// ----- 영상의 소리: 대목마다 미리 옮겨 둔 것. 소리 인코더가 없는 브라우저(iOS 26 이전)에서도 영상을 만들 수 있다 -----
window.READY_SOUND = async (from, len, signal) => {
  const C = SONG.sounds.find((x) => Math.abs(x.from - from) < .01 && Math.abs(x.seconds - len) < .01); if (!C) throw new Error(tr('맞는 소리가 없습니다', 'No matching sound'));
  const r = await fetch(ROOT + C.file, { signal }); if (!r.ok) throw new Error(tr('소리를 받지 못했습니다', 'Could not load the sound')); const raw = new Uint8Array(await r.arrayBuffer()); let p = 0;
  const list = C.sizes.map((n) => ({ data: raw.slice(p, p += n), key: true, pts: 0 })); if (p !== raw.length) throw new Error(tr('소리 파일이 잘렸습니다', 'The sound file is incomplete'));
  return { video: false, scale: 48000, step: 1024, conf: Uint8Array.from(C.conf), list, len: Math.round(C.seconds * 48000), skip: C.skip };
};
wear(document.documentElement.dataset.look); arrive(); ['play', 'make', 'link', 'hear', 'save'].forEach((id) => { $(id).disabled = false; }); load().catch(() => {}); // 노래는 미리 받아 둔다. 못 받았으면 누를 때 다시 받는다
