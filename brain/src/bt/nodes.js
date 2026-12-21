// Nana's nodes for the Behavior3 runtime (vendor/behavior3.mjs = npm `behavior3`, the runtime of the Behavior3 Editor).
// The library brings the core (Selector with priority conditions, Sequence, Parallel, Repeat, Invert, AlwaysRunning…);
// these are only Nana's leaves, conditions and three small composites the library has no equivalent of (Weighted,
// Shuffle, Loop). The leaves talk to the body only through the layer (src/bt/layer.js): heavy commands (goto, act) one
// at a time, waiting for the game's `done`; light commands (say, face, activity, music) at once.
// A tree's owner is { layer, job?, side? }. A node keeps what it needs between ticks with tree.setState (cleared by the
// library when the node ends or is aborted).
import { Node } from '../../vendor/behavior3.mjs';
import { actLabel } from '../scene/vocab.js';
import { pickThing } from './things.js';
import { StudyBeat, DiaryLeft, SongShowNode } from './live/nodes.js';

const L = (tree) => tree.owner.layer;
const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
const S = 'success';
const F = 'failure';
const R = 'running';
const def = (name, type, desc, extra = {}) => ({ name, type, group: ['Nana'], desc, ...extra });
const arg = (name, type, desc) => ({ name, type, desc });

// ---------- body (heavy) ----------

// The body was moved by someone else since this leaf sent its command (a dance cut in, the job was suspended and
// resumed): the leaf sends again, so a job goes on where it was.
const movedByOther = (lay, st) => st.gen !== lay.bodyGen;

export class Goto extends Node {
  onTick(tree) {
    const lay = L(tree);
    const now = lay.now();
    let st = tree.getState(this);
    if (!st) {
      const spot = lay.spotOf(String(this.args.spot).includes('{') ? lay.fill(this.args.spot, tree.owner) : this.args.spot);
      if (!spot || lay.isAt(spot)) return S;
      st = { spot, tries: 0, id: null };
    }
    if (!st.id || (movedByOther(lay, st) && !lay.doneOf(st.id))) {
      st.id = lay.heavy('goto', { spot: st.spot });
      st.gen = lay.bodyGen;
      st.sentAt = now;
      tree.setState(this, st);
      return R; // (no link: id null, tried again next tick)
    }
    let d = lay.doneOf(st.id);
    if (!d) {
      if (now - st.sentAt < lay.timeoutMs('goto', st.sentAt)) { tree.setState(this, st); return R; }
      // (the walk did not end by the ceiling: she is stuck somewhere on the way) never go on as if she had arrived: the same
      // road as a walk the page says failed (the nearest other spot, then the job ends here)
      lay.log(`goto ${st.spot} timed out`);
      d = { ok: false, why: 'timeout' };
    }
    if (!d.ok && d.why !== 'replaced') {
      const alt = st.tries < 2 ? lay.alternativeSpot(st.spot, d.why) : null;
      lay.fix({ spot: st.spot, alt, why: d.why || null });
      if (alt) { tree.setState(this, { spot: alt, tries: st.tries + 1, id: null }); return R; }
    } else if (!d.ok) { tree.setState(this, { ...st, id: null }); return R; } // replaced by another command: walk again
    if (!d.ok && !lay.isAt(st.spot)) return F; // a walk that failed: not there, so the next step (fishing, feeding) must not start here
    return S; // there
  }

  static get descriptor() {
    return def('Goto', 'Action', 'Đi tới chỗ (spot; {thingSpot}: chỗ của đồ PickThing vừa chọn). Đã ở đó: xong ngay. Chỗ hỏng: thử chỗ gần nhất (2 lần) rồi đứng tại chỗ. Bị lệnh khác chen: đi lại.', { args: [arg('spot', 'string', 'porch, stove, teaNorth, bedSide, doorInside, coop, wellFront, bedPumpkin…')], status: ['success', 'running'] });
  }
}

export class Act extends Node {
  onTick(tree) {
    const lay = L(tree);
    const now = lay.now();
    let st = tree.getState(this);
    if (!st || movedByOther(lay, st)) {
      if (lay.ensurePlace?.()) return R; // (after a reload: the place of the step first, then the act)
      const a = num(this.args.sec, lay.cfg.limits.actSecDefault);
      const b = num(this.args.secMax, a);
      const sec = lay.clampSec(st ? Math.max(2, (st.until - now) / 1000) : a + (b - a) * lay.rand());
      if (this.args.face && !st) lay.light({ op: 'face', name: this.args.face, sec: Math.max(4, Math.round(sec)) });
      const name = lay.fill(this.args.name, tree.owner);
      // (polish-1) a second work act under the same card: the card says what she does now (its own short line)
      if (!st) { if (lay.cardUsed && actLabel(name)) lay.activity(actLabel(name), null, lay.cardMood || null); lay.cardUsed = true; }
      // (owner 20/12 "nhảy ra ngồi lại xích đu") beat: what she does IN the seat when the same seat act comes again (the page keeps
      // her seated and plays it: sky / point / wave / nod / lean), so a short-beat tree never re-mounts the swing
      const beat = this.args.beat ? String(this.args.beat) : null;
      const id = lay.heavy('act', { name, sec, ...(beat ? { beat } : {}) });
      if (!id) return R;
      st = { id, gen: lay.bodyGen, sec, sentAt: now, until: now + sec * 1000 };
      lay.curAct = { busy: !!this.args.busy, until: st.until, name }; // hands busy (pouring, a knife, a pot): a chat waits for the end of the beat
      tree.setState(this, st);
      return R;
    }
    if (now >= st.until && (lay.doneOf(st.id) || now - st.sentAt >= lay.timeoutMs('act') + st.sec * 1000)) return S;
    tree.setState(this, st);
    return R;
  }

  static get descriptor() {
    return def('Act', 'Action', 'Động tác name trong sec giây (ngẫu nhiên tới secMax). Ban ngày ≤ 15 s, ngủ ≤ 60 s. name có thể là {act} (từ lời nhờ). Bị lệnh khác chen: làm lại phần còn lại. busy: tay bận, không bị chen ngang giữa nhịp.', { args: [arg('name', 'string', 'home_* / life_* / sit_chair / sleep / dance'), arg('sec', 'float', 'giây'), arg('secMax', 'float?', 'giây tối đa'), arg('face', 'string?', 'mặt kèm theo'), arg('busy', 'bool?', 'tay bận (rót, dao, nồi): lời nhờ chờ hết nhịp này'), arg('beat', 'string?', 'ngồi yên trên ghế/xích đu (cùng act lặp lại): sky (ngước nhìn trời) / point (chỉ tay) / wave (vẫy) / nod / lean (ngả lưng)')], status: ['success', 'running'] });
  }
}

// ---------- light ----------

export class Face extends Node {
  onTick(tree) { L(tree).light({ op: 'face', name: this.args.name, sec: num(this.args.sec, 8) }); return S; }
  static get descriptor() { return def('Face', 'Action', 'Đổi mặt (neutral happy angry sad love scared sleepy).', { args: [arg('name', 'string', 'mặt'), arg('sec', 'float?', 'giây')], status: ['success'] }); }
}

// (brain-decide §3) a sticker over her head (1.5–3 s): a game feeling (happy loving laugh puzzled sleepy hungry startled …)
export class Sticker extends Node {
  onTick(tree) { const lay = L(tree); if (lay.director) lay.director.sticker(this.args.kind, lay.now(), true); else lay.sticker(this.args.kind); return S; }
  static get descriptor() { return def('Sticker', 'Action', 'Bong bóng cảm xúc của game trên đầu Nana 1,5–3 s (happy loving laugh puzzled sleepy hungry startled smug mischievous sad cross …). Thân cũ bỏ qua.', { args: [arg('kind', 'string', 'loại sticker')], status: ['success'] }); }
}

export class Say extends Node {
  onTick(tree) {
    const lay = L(tree);
    if (lay.rand() >= num(this.args.chance, 1)) return S;
    const list = this.args.key ? lay.lines(this.args.key) : [].concat(this.args.text || []);
    const kind = this.args.kind || (this.args.reply ? 'reply' : 'own');
    // (brain-lines) a line not said in the last 2 hours, not opening like the last one (none left: she stays quiet)
    const text = list.length ? (lay.pickLine ? lay.pickLine(list, { fill: (x) => lay.fill(x, tree.owner), kind }) : lay.fill(list[Math.floor(lay.rand() * list.length)], tree.owner)) : null;
    // (i18n) a plan's line brings its English; a line for a viewer (a side tree's) is in their language
    if (text) lay.say(text, { kind, en: this.args.en ? lay.fill(this.args.en, tree.owner) : null, langWho: tree.owner.side?.who || (tree.owner.visitor?.who ?? null) });
    return S;
  }

  static get descriptor() {
    return def('Say', 'Action', 'Nói một câu của bảng key (bt-lines.json: cook.open, hens.mid…) hoặc trong text; chọn câu chưa nói trong 2 giờ, không cùng mở đầu với câu trước ({topic} {title} {who}; thẻ [mùa thời tiết buổi]). chance: chỉ thỉnh thoảng nói. Ngân sách câu nói ở layer (≤ 3 câu/phút, cách ≥ 10 s; câu tự nói ≤ 1 câu / 4 phút; ngủ: im). Không bao giờ thất bại.', { args: [arg('text', 'string[]?', 'các câu'), arg('key', 'string?', 'bảng câu: greet, rainOut, sleepyNo…'), arg('chance', 'float?', '0..1, mặc định 1'), arg('kind', 'string?', 'own (câu tự nói: ≤ 1 câu / 4 phút) | event (mưa, chúc ngủ ngon…) | reply (đáp người xem) | sleep (nói mớ)')], status: ['success'] });
  }
}

// (fun picks) the cat says a line of a bank key (pet_say: the cat lifts its head, its line as a subtitle); {who} {pick}
export class PetSay extends Node {
  onTick(tree) { const lay = L(tree); if (lay.petSay) lay.petSay(this.args.key, tree.owner); return S; }
  static get descriptor() { return def('PetSay', 'Action', 'Mèo nói một câu của bảng key (pet_say: mèo ngẩng đầu, câu hiện phụ đề "Mèo"). {who} {pick}.', { args: [arg('key', 'string', 'bảng câu, ví dụ pick.cat')], status: ['success'] }); }
}

export class Activity extends Node {
  onTick(tree) { const lay = L(tree); lay.activity(lay.fill(this.args.text || '{title}', tree.owner), this.args.cam || null, this.args.mood || null); return S; }
  static get descriptor() { return def('Activity', 'Action', 'Thẻ "Nana đang…" + gợi ý máy quay (EST WIDE MED CLOSE INSERT OTS FOLLOW) + không khí (calm happy emotional). Thẻ giống hệt thẻ trước thì không gửi lại.', { args: [arg('text', 'string', 'chữ trên thẻ, {title} {topic}'), arg('cam', 'string?', 'góc máy'), arg('mood', 'string?', 'calm | happy | emotional')], status: ['success'] }); }
}

export class Music extends Node {
  onTick(tree) { L(tree).music(this.args.mood || 'calm'); return S; }
  static get descriptor() { return def('Music', 'Action', 'Nhạc theo không khí (calm rain night bright focus); luật nhạc của nhà chọn bài.', { args: [arg('mood', 'string', 'calm | rain | night | bright | focus')], status: ['success'] }); }
}

// (lively-1) after a feed: a hint for the page, about 1 in 4 (p) the fed animals jostle or one snaps the food (op feed_react)
export class FeedReact extends Node {
  onTick(tree) { const lay = L(tree); lay.live?.feedReact(String(this.args.animal || 'hen'), num(this.args.p, 0.25)); return S; }
  static get descriptor() { return def('FeedReact', 'Action', 'Sau khi cho ăn: khoảng 1/4 lần (p) gửi gợi ý cho trang: các bé chen nhau (jostle) hoặc một bé nhảy đớp (snap). animal = hen duck pig rabbit sheep cow capybara dog cat.', { args: [arg('animal', 'string', 'con vật'), arg('p', 'float?', 'xác suất, mặc định 0.25')], status: ['success'] }); }
}

// (donate) a step of a donation's show (live/donate.js): her words, a page op (fx / dance / wear / pet_slap), a dish to cook
export class DonateStep extends Node {
  onTick(tree) { const lay = L(tree); return lay.live?.donate ? lay.live.donate.runStep(tree.owner, num(this.args.i, 0)) : S; }
  static get descriptor() { return def('DonateStep', 'Action', 'Một bước của màn cảm ơn donate (live/donate.js): câu nói, lệnh cho trang (fx, dance, wear, pet_slap), món nấu tiếp. Chỉ trong cây donate do code dựng.', { args: [arg('i', 'int', 'số thứ tự bước')], status: ['success', 'running'] }); }
}

// (owner 20/12) a page perform op (PERFORM-OPS.md): wear an item of her wardrobe, one of her 10 dances, an effect; hold = the
// seconds it takes (a dance: her body is the page's for that long)
export class PageOp extends Node {
  onTick(tree) {
    const lay = L(tree); const now = lay.now();
    const st = tree.getState(this);
    if (st) { if (now >= st.until) return S; tree.setState(this, st); return R; }
    const a = { ...this.args };
    if (a.id === '{dance}') a.id = tree.owner.side?.dance || null;
    lay.pageOp(a, tree.owner);
    const hold = a.hold === '{sec}' ? num(tree.owner.side?.sec, 0) : num(a.hold, 0); // ({sec}: the side request's own length, a visitor duo)
    if (hold <= 0) return S;
    tree.setState(this, { until: now + hold * 1000 });
    return R;
  }
  static get descriptor() { return def('PageOp', 'Action', 'Lệnh biểu diễn cho trang (PERFORM-OPS.md): op wear (item = id trong tủ đồ stage/data/perform.json, null = đồ quen), dance (id trong 10 điệu, {dance} = điệu người xem gọi, trống = ngẫu nhiên), fx (hearts confetti sparkles fireworks). hold: giây chờ.', { args: [arg('op', 'string', 'wear | dance | fx'), arg('item', 'string?', 'wear: id'), arg('id', 'string?', 'dance: id'), arg('kind', 'string?', 'fx: kind'), arg('sec', 'float?', 'giây'), arg('hold', 'float?', 'giây chờ')], status: ['success', 'running'] }); }
}

// (incidents) a step of an incident's show (live/incidents.js): her words, the page op `incident`, an ask to the chat, a wait
export class IncidentStep extends Node {
  onTick(tree) { const lay = L(tree); return lay.live?.incidents ? lay.live.incidents.runStep(tree.owner, num(this.args.i, 0)) : S; }
  static get descriptor() { return def('IncidentStep', 'Action', 'Một bước của chuyện bất ngờ (live/incidents.js): câu nói, lệnh incident cho trang, nhờ chat giúp, chờ. Chỉ trong cây incident do code dựng.', { args: [arg('i', 'int', 'số thứ tự bước')], status: ['success', 'running'] }); }
}

// ---------- decision nodes: the only places the model is called ----------

export class AskAI extends Node {
  onTick(tree) {
    const lay = L(tree);
    const k = this.args.kind || 'next';
    if (k === 'next') return lay.takeDecision() ? S : F;
    return lay.startAnswer(k) ? S : F;
  }

  static get descriptor() {
    return def('AskAI', 'Action', 'Nút quyết định (chỗ duy nhất gọi AI). kind=next: bắt đầu việc đã được chọn (AI Haiku chọn trong 5 ứng viên code chấm điểm; đêm và khi hết tiền thì code chọn). kind=question: đáp câu hỏi (Sonnet); kind=chatter: đáp chuyện phiếm (Haiku). Câu giữ chỗ nếu AI chậm quá 5 s.', { args: [arg('kind', 'string', 'next | question | chatter')], status: ['success', 'failure'] });
  }
}

// ---------- jobs, requests, reactions: their trees run in their own Tree instances ----------

export class RunJob extends Node {
  onTick(tree) { return L(tree).tickJob(); }
  static get descriptor() { return def('RunJob', 'Action', 'Chạy cây của việc hiện tại (Tree riêng). Bị nhánh trên giành quyền thì việc chỉ tạm dừng; quay lại thì chạy tiếp đúng chỗ dở.', { status: ['success', 'failure', 'running'] }); }
}

export class RunRequest extends Node {
  onTick(tree) { return L(tree).tickSide('request'); }
  onAbort(tree) { L(tree).haltSide('request'); }
  static get descriptor() { return def('RunRequest', 'Action', 'Chạy cây của lời nhờ ngắn đang chờ (múa, vẫy…; lúc ngủ: ngồi dậy dụi mắt rồi nằm lại).', { status: ['success', 'failure', 'running'] }); }
}

export class RunReaction extends Node {
  onTick(tree) { return L(tree).tickSide('reaction'); }
  onAbort(tree) { L(tree).haltSide('reaction'); }
  static get descriptor() { return def('RunReaction', 'Action', 'Chạy cây phản ứng đang chờ (khịa…).', { status: ['success', 'failure', 'running'] }); }
}

export class EndJob extends Node {
  onTick(tree) { L(tree).endJob(this.args.why || 'stopped'); return S; }
  static get descriptor() { return def('EndJob', 'Action', 'Kết thúc việc hiện tại ngay (why).', { args: [arg('why', 'string?', 'lý do')], status: ['success'] }); }
}

export class Clear extends Node {
  onTick(tree) { L(tree).clear(this.args.what); return S; }
  static get descriptor() { return def('Clear', 'Action', 'Xoá sự kiện đã xử lý (what=visitor).', { args: [arg('what', 'string', 'visitor')], status: ['success'] }); }
}

// The step of a multi-day project the job carries today (NANA-SCRIPT §4): its own tree project-<id>.json.
export class RunProject extends Node {
  onTick(tree) { return L(tree).tickProject(tree.owner); }
  static get descriptor() { return def('RunProject', 'Action', 'Bước dự án nhiều ngày của hôm nay (luống hoa, bí đỏ…) nếu việc này mang một bước: chạy cây project-<id> (chọn ngày bằng ProjectDay). Không mang bước: xong ngay. Tiến độ lưu trong memory.', { status: ['success', 'running'] }); }
}

// The diary line of the game day (NANA-SCRIPT §3.12, §7.5): one model call a game day (Haiku), else a line by code.
export class Diary extends Node {
  onTick(tree) { L(tree).diary(tree.owner); return S; }
  static get descriptor() { return def('Diary', 'Action', 'Dòng nhật ký hôm nay: AI viết 1–2 câu về ngày (1 lần / ngày game), hiện trên thẻ khi INSERT trang giấy; không nói ra.', { status: ['success'] }); }
}

// ---------- small composites the library has no equivalent of ----------

// Picks one child by weight (args.weights) and runs it; the child just played weighs x args.repeatFactor (default
// 0.25) next time, so the same motion rarely comes twice in a row.
export class Weighted extends Node {
  lastPick = new WeakMap(); // tree -> the child played last (kept across runs, unlike the node's state)

  onTick(tree) {
    let pick = tree.getState(this);
    if (pick == null) {
      const last = this.lastPick.get(tree);
      const w = this.children.map((_, i) => num(this.args.weights?.[i], 1) * (i === last ? num(this.args.repeatFactor, 0.25) : 1));
      pick = weightedIndex(w, L(tree).rand);
    }
    const s = this.children[pick].tick(tree);
    if (s === R) { tree.setState(this, pick); return R; }
    this.lastPick.set(tree, pick);
    return s;
  }

  static get descriptor() {
    return def('Weighted', 'Composite', 'Chọn một con theo trọng số và chạy nó; con vừa chạy bị giảm trọng số lần sau (ít lặp liền). Cử động nhỏ xen ngẫu nhiên.', { children: -1, args: [arg('weights', 'float[]?', 'trọng số từng con (mặc định 1)'), arg('repeatFactor', 'float?', 'nhân trọng số con vừa chạy (mặc định 0.25)')], status: ['|success', '|failure', '|running'] });
  }
}

// A Sequence in a random order (shuffled on every start).
export class Shuffle extends Node {
  onTick(tree) {
    const lay = L(tree);
    const st = tree.getState(this) || { order: shuffle(this.children.map((_, i) => i), lay.rand), i: 0, child: false };
    for (; st.i < st.order.length; st.i += 1) {
      // a group of a job's loop: between two beats, stop when the job wraps up or the loop's time is over
      if (this.args.wrap && !st.child && (lay.wrapUp(tree.owner) || (tree.owner.loopUntil && lay.now() >= tree.owner.loopUntil))) return S;
      const s = this.children[st.order[st.i]].tick(tree);
      st.child = s === R;
      if (s === R) { tree.setState(this, st); return R; }
      if (s !== S) return s;
    }
    return S;
  }

  static get descriptor() { return def('Shuffle', 'Composite', 'Như Sequence nhưng thứ tự ngẫu nhiên mỗi lần bắt đầu (một nhóm A/B/W của bảng nhịp). wrap: giữa hai nhịp, dừng (thành công) khi việc phải kết thúc gọn hoặc vòng lặp đã hết giờ.', { children: -1, args: [arg('wrap', 'bool?', 'dừng giữa hai nhịp khi việc kết thúc / hết giờ vòng lặp')], status: ['|success', '|failure', '|running'] }); }
}

// The middle of a job: repeats its child until a random time between args.minMin and args.maxMin real minutes has
// passed, or the layer asks the job to wrap up (a viewer's request waits, the part of the game day is over). Then
// success, and the job's closing part runs. Tells the layer, so the next job is chosen while the closing part plays.
export class Loop extends Node {
  onTick(tree) {
    const lay = L(tree);
    const now = lay.now();
    const k = tree.owner.job && lay.realClock?.() ? num(lay.S.loopScale, 1) : 1; // (interaction-first: a job's loop on the 24-hour live day: bt.loopScale)
    const night = tree.owner.job && lay.realClock?.() && (() => { const h = lay.hour(); return h >= 1 && h < 5.5; })() ? num(lay.S.nightLoopScale, 1) : 1; // (lively-1: the slow small hours: longer jobs, fewer repeats)
    const st = tree.getState(this) || { until: now + k * night * num(tree.owner.job?.loopX, 1) * (num(this.args.minMin, 5) + (num(this.args.maxMin, 5) - num(this.args.minMin, 5)) * lay.rand()) * 60e3, child: false };
    const job = tree.owner.job;
    if (job && job === lay.job && job.until !== st.until) { // (owner 21/12: the job's end is on the real clock and on disk: a restart goes on to the same end)
      if (job.again) st.until = job.until; else { job.until = st.until; lay.keepJob(job); }
    }
    tree.owner.loopUntil = st.until;
    for (let guard = 0; guard < 50; guard += 1) {
      if (!st.child && (now >= st.until || lay.wrapUp(tree.owner))) { tree.owner.loopUntil = null; lay.prefetchNext(); return S; }
      const s = this.children[0].tick(tree);
      if (s === R) { st.child = true; tree.setState(this, st); return R; }
      if (s === 'error') return s;
      st.child = false;
    }
    tree.setState(this, st);
    return R;
  }

  static get descriptor() {
    return def('Loop', 'Decorator', 'Phần chính của một việc: lặp con tới khi hết thời gian ngẫu nhiên [minMin, maxMin] phút thật, hoặc khi việc phải kết thúc gọn (lời nhờ đang chờ, đã sang buổi khác của ngày game). Khi xong thì bắt đầu chọn việc tiếp.', { children: 1, args: [arg('minMin', 'float', 'ít nhất (phút)'), arg('maxMin', 'float', 'nhiều nhất (phút)')], status: ['success', 'running'] });
  }
}

// ---------- conditions ----------

const inHours = (h, a, b) => (a <= b ? h >= a && h < b : h >= a || h < b);
const cond = (name, desc, fn, args = []) => class extends Node {
  onTick(tree) { return fn(this.args, L(tree), tree) ? S : F; }
  static get descriptor() { return def(name, 'Condition', desc, { args, status: ['success', 'failure'] }); }
};

export const Hour = cond('Hour', 'Giờ trong game trong [from, to) (to < from: qua nửa đêm).', (a, lay) => inHours(lay.hour(), num(a.from, 0), num(a.to, 24)), [arg('from', 'float', 'giờ'), arg('to', 'float', 'giờ')]);
export const Weather = cond('Weather', 'Thời tiết: is = rain | storm | snow | clear.', (a, lay) => lay.weatherIs(a.is || 'clear'), [arg('is', 'string', 'rain | storm | snow | clear')]);
export const IsNight = cond('IsNight', 'Đang là đêm (theo game).', (a, lay) => lay.night());
export const Asleep = cond('Asleep', 'Nana đang ngủ (việc hiện tại là cây sleep*).', (a, lay) => lay.asleep());
export const HasChat = cond('HasChat', 'Có chat chờ đáp: kind = question (câu hỏi / gọi tên) | chatter (chuyện phiếm, gom đủ 20 s).', (a, lay) => lay.hasChat(a.kind || 'question'), [arg('kind', 'string?', 'question | chatter')]);
export const HasRequest = cond('HasRequest', 'Có lời nhờ ngắn đang chờ và tay không bận (nhịp tay bận còn > 3 s thì chờ hết nhịp).', (a, lay) => lay.hasSide('request') && lay.canCut());
export const HasReaction = cond('HasReaction', 'Có phản ứng đang chờ (khịa…).', (a, lay) => lay.hasSide('reaction'));
export const HasVisitor = cond('HasVisitor', 'Có khách mới tới (chưa chào trong 10 phút).', (a, lay) => !!lay.visitor);
export const HasJob = cond('HasJob', 'Đang có việc.', (a, lay) => !!lay.job);
export const DecisionReady = cond('DecisionReady', 'Không có việc và việc tiếp đã được chọn xong.', (a, lay) => !lay.job && !!lay.decision.ready);
export const RainOnJob = cond('RainOnJob', 'Trời mưa khi việc hiện tại ở ngoài trời (hết nhịp tay bận trước).', (a, lay) => lay.rainOnJob() && lay.canCut());
export const Near = cond('Near', 'Đang đứng ở chỗ spot.', (a, lay) => lay.isAt(lay.spotOf(a.spot)), [arg('spot', 'string', 'chỗ')]);
export const Crisis = cond('Crisis', 'Đang tạm dừng vì có người nói lời nguy hiểm (an toàn).', (a, lay) => lay.crisis());
export const CrisisStart = cond('CrisisStart', 'Lần đầu thấy khủng hoảng (chỉ đúng một lần mỗi lần khủng hoảng).', (a, lay) => lay.takeCrisisStart());
export const JobIs = cond('JobIs', 'Việc hiện tại là cây tree.', (a, lay) => lay.job?.tree === a.tree, [arg('tree', 'string', 'tên cây việc')]);
export const Variant = cond('Variant', 'Biến thể của việc này (catalog bt-jobs.json: variant), ví dụ eggs, collect, bed.', (a, lay, tree) => (tree.owner.job?.variant || null) === a.is, [arg('is', 'string', 'tên biến thể')]);
export const SideIs = cond('SideIs', 'Lời nhờ đang chạy là động tác act.', (a, lay, tree) => tree.owner.side?.act === a.act, [arg('act', 'string', 'life_dance…')]);
export const ProjectDay = cond('ProjectDay', 'Bước dự án hôm nay là ngày day.', (a, lay, tree) => tree.owner.job?.project?.day === num(a.day, 0), [arg('day', 'int', 'ngày thứ mấy của dự án')]);
export const Chance = cond('Chance', 'Thành công với xác suất p.', (a, lay) => lay.rand() < num(a.p, 0.5), [arg('p', 'float', '0..1')]);

// (brain-decide, the home's things: things.js) one of the home's things (state.things): {thingSpot} {thingAct}
// {thingTitle} for the nodes after it (Goto, Act, Activity). None that fits: failure (a Selector then does the old way).
export class PickThing extends Node {
  onTick(tree) {
    const t = pickThing(L(tree), { kinds: this.args.kinds || '', act: this.args.act || null, near: !!this.args.near, use: this.args.use || '' });
    if (!t) return F;
    tree.owner.thing = t;
    return S;
  }
  static get descriptor() { return def('PickThing', 'Condition', 'Chọn một đồ trong nhà (state.things), đồ lâu chưa dùng trước: {thingSpot} {thingAct} {thingTitle} cho các nút sau. Không có đồ hợp: thất bại.', { args: [arg('kinds', 'string?', 'loại, cách nhau dấu phẩy (swing,carousel…); trống: mọi đồ'), arg('act', 'string?', 'chỉ đồ có act này'), arg('near', 'bool?', 'chỉ đồ ngay chỗ cô đang đứng'), arg('use', 'string?', "play: đồ chơi, ghế nghỉ (xích đu, bập bênh, ghế bập bênh…); visit: đồ không việc nào dùng (ghé qua khi đi dạo)")], status: ['success', 'failure'] }); }
}

export const NANA_NODES = [Goto, Act, Face, Sticker, FeedReact, DonateStep, IncidentStep, PageOp, PickThing, StudyBeat, DiaryLeft, SongShowNode, Say, PetSay, Activity, Music, AskAI, RunJob, RunRequest, RunReaction, EndJob, Clear, RunProject, Diary, Weighted, Shuffle, Loop,
  Hour, Weather, IsNight, Asleep, HasChat, HasRequest, HasReaction, HasVisitor, HasJob, DecisionReady, RainOnJob, Near, Crisis, CrisisStart, JobIs, Variant, SideIs, ProjectDay, Chance];

// ---------- helpers ----------

export function shuffle(arr, rand = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function weightedIndex(w, rand = Math.random) {
  const sum = w.reduce((s, x) => s + Math.max(0, x), 0);
  if (sum <= 0) return 0;
  let r = rand() * sum;
  for (let i = 0; i < w.length; i += 1) { r -= Math.max(0, w[i]); if (r < 0) return i; }
  return w.length - 1;
}
