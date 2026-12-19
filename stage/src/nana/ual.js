// Quaternius Universal Animation Library (free Standard, CC0: assets/ual/SOURCE.md) on Nana: which of its 43 clips
// come in, under which names. The rest of the library (guns, swords, swimming…) does not fit a cottage.
// act-map.js prefers these over the hand-made clips when they are loaded (LIBRARY_PREFER), the hand-made ones stay
// for everything UAL has no clip for (cooking, watering, reading, writing…).
import { loadMotionLibrary } from './retarget.js';

export const UAL_URL = new URL('../../assets/ual/UAL1_Standard.glb', import.meta.url).href;

// speed (m/s, walking clips): the stance foot's speed measured on Nana's skeleton (no skating)
export const UAL_PICK = {
  Idle_Loop: { name: 'ual_idle', vi: 'đứng chờ (UAL)', group: 'base' },
  Idle_Talking_Loop: { name: 'ual_idle_talk', vi: 'đứng nói chuyện, tay khua (UAL)', group: 'expr' },
  Walk_Loop: { name: 'ual_walk', vi: 'đi (UAL)', group: 'base', speed: 0.4 },
  Walk_Formal_Loop: { name: 'ual_walk_formal', vi: 'đi thẳng lưng (UAL)', group: 'base', speed: 0.4 },
  Jog_Fwd_Loop: { name: 'ual_jog', vi: 'chạy nhẹ (UAL)', group: 'base', speed: 1.7 },
  Crouch_Idle_Loop: { name: 'ual_crouch', vi: 'ngồi xổm chờ (UAL)', group: 'base' },
  Crouch_Fwd_Loop: { name: 'ual_crouch_walk', vi: 'đi khom (UAL)', group: 'base', speed: 0.2 },
  Fixing_Kneeling: { name: 'ual_fix_kneel', vi: 'quỳ sửa đồ dưới đất (UAL)', group: 'chore', loop: true },
  Interact: { name: 'ual_interact', vi: 'với tay chạm / bấm (UAL)', group: 'chore' },
  PickUp_Table: { name: 'ual_pickup', vi: 'nhặt đồ trên bàn (UAL)', group: 'chore' },
  Push_Loop: { name: 'ual_push', vi: 'đẩy (UAL)', group: 'chore' },
  Sitting_Enter: { name: 'ual_sit_enter', vi: 'ngồi xuống (UAL)', group: 'base', then: 'hold', next: 'ual_sit' },
  Sitting_Idle_Loop: { name: 'ual_sit', vi: 'ngồi (UAL)', group: 'base' },
  Sitting_Talking_Loop: { name: 'ual_sit_talk', vi: 'ngồi nói chuyện (UAL)', group: 'base' },
  Sitting_Exit: { name: 'ual_sit_exit', vi: 'đứng lên (UAL)', group: 'base', then: 'hold', next: 'idle' },
  Dance_Loop: { name: 'ual_dance', vi: 'múa (UAL)', group: 'expr' },
  Spell_Simple_Enter: { name: 'ual_raise', vi: 'giơ tay ra trước (UAL)', group: 'expr', then: 'hold', next: 'ual_raise_hold' },
  Spell_Simple_Idle_Loop: { name: 'ual_raise_hold', vi: 'giữ tay giơ (UAL)', group: 'expr' },
  Spell_Simple_Exit: { name: 'ual_raise_end', vi: 'hạ tay (UAL)', group: 'expr' },
};

// Loads the picked clips into CLIPS (names above). urlOrBuffer: the .glb (default: the one in assets/ual/).
export function loadUAL(urlOrBuffer = UAL_URL) {
  return loadMotionLibrary(urlOrBuffer, { pick: UAL_PICK });
}
