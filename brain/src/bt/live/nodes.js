// The one node of the live-content features: StudyBeat (a beat of the pomodoro: walk to its spot, the card, the act),
// chosen from bt-live.json study.beats by the phase the session is in (focus or break). The beats are DATA; the tree
// (trees/study.json) only repeats this node. Nothing here calls the model.
import { Node } from '../../../vendor/behavior3.mjs';

const S = 'success';
const R = 'running';
const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);

export class StudyBeat extends Node {
  onTick(tree) {
    const lay = tree.owner.layer;
    const now = lay.now();
    let st = tree.getState(this);
    if (!st) {
      const beat = lay.live?.study?.beat();
      if (!beat) return S;
      const a = num(beat.sec, 8); const b = num(beat.secMax, a);
      st = { beat, stage: 'goto', sec: lay.clampSec(a + (b - a) * lay.rand()), id: null, gen: -1 };
    }
    const b = st.beat;
    if (st.stage === 'goto') {
      const spot = b.spot ? lay.spotOf(b.spot) : null;
      if (!spot || lay.isAt(spot)) { st.stage = 'act'; st.id = null; st.gen = -1; }
      else {
        if (!st.id || (st.gen !== lay.bodyGen && !lay.doneOf(st.id))) { st.id = lay.heavy('goto', { spot }); st.gen = lay.bodyGen; st.sentAt = now; tree.setState(this, st); return R; }
        const d = lay.doneOf(st.id);
        if (!d && now - st.sentAt < lay.timeoutMs('goto', st.sentAt)) { tree.setState(this, st); return R; }
        if (d && !d.ok && d.why === 'replaced') { st.id = null; tree.setState(this, st); return R; }
        st.stage = 'act'; st.id = null; st.gen = -1;
      }
    }
    if (!st.id || (st.gen !== lay.bodyGen && !lay.doneOf(st.id))) {
      if (lay.ensurePlace?.()) { tree.setState(this, st); return R; } // (after a reload: the place of the beat first)
      if (!st.id) lay.activity(b.text, b.cam || null, 'calm');
      const sec = st.id ? Math.max(2, (st.until - now) / 1000) : st.sec;
      st.id = lay.heavy('act', { name: b.act, sec });
      if (!st.id) { tree.setState(this, st); return R; }
      st.gen = lay.bodyGen; st.sentAt = now; st.until = now + sec * 1000;
      lay.curAct = { busy: false, until: st.until, name: b.act };
      tree.setState(this, st);
      return R;
    }
    if (now >= st.until && (lay.doneOf(st.id) || now - st.sentAt >= lay.timeoutMs('act') + st.sec * 1000)) return S;
    tree.setState(this, st);
    return R;
  }

  static get descriptor() {
    return { name: 'StudyBeat', type: 'Action', group: ['Nana'], desc: 'Một nhịp của buổi học cùng Nana (bt-live.json study.beats): đi tới chỗ, thẻ, động tác của pha hiện tại (tập trung hoặc giải lao). Không có buổi học: xong ngay.', status: ['success', 'running'] };
  }
}

// (the song show, show.js) she is held by the show from the writing to the thanks: its states are there
export class SongShowNode extends Node {
  onTick(tree) { const s = tree.owner.layer.live?.show; return s ? s.tick() : S; }
  static get descriptor() { return { name: 'SongShow', type: 'Action', group: ['Nana'], desc: 'Màn hát (live/show.js): viết bài, đi tới chỗ hát, lời mở đầu, hát, cảm ơn. Chạy tới khi màn hát xong hay bị dừng.', status: ['success', 'running'] }; }
}

// (owner 20/12) the diary read aloud (diary.js): a line of tonight's diary is left to read (else the slot is skipped)
export class DiaryLeft extends Node {
  onTick(tree) { return tree.owner.layer.live?.diary?.left() ? S : 'failure'; }
  static get descriptor() {
    return { name: 'DiaryLeft', type: 'Condition', group: ['Nana'], desc: 'Còn dòng nhật ký tối nay để đọc (bt-diary.json, diary.js). Hết: thất bại (bỏ qua nhịp đọc).', status: ['success', 'failure'] };
  }
}
