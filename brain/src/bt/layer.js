// Brain v2 (BRAIN-V2-DEV): Nana's acting map as behaviour trees (Behavior3 Editor files in brain/trees/).
// The trees play every second in plain code (no tokens). The model is called only at decision nodes (AskAI):
// the next job (pick + opening / closing line) and answers to chat. New things cut in by priority, in nana.json:
//   body:  safety > greet a visitor > a viewer's request (dance…) > weather / khịa > the current job > choose the next
//          job > background
//   mouth: answer a question > answer chatter (she talks while her hands keep working)
// Plugs into the brain in the place of the scene layer (config.json bt.enabled), with the same small interface
// (onHello, onChat, onEvent, onCrisis, step, runner.onDone, vocab). The commands to the body are the v1 ones.
// The script (docs/NANA-SCRIPT.md): 19 jobs with their beat tables (trees), the day's rhythm on the game clock (anchor
// jobs, a job never crosses a part of the day, weather), multi-day projects (bt-projects.json, progress in memory),
// and the viewer protocol of §5 here: a speech budget, grouped greetings, a dance at most every 10 minutes, a busy
// hand finishes its beat first, chat never wakes her (the crisis line still goes out), rude lines get no reaction.
import { JOB_WORLD, validateWorld, worldResync } from './world.js';
import fs from 'node:fs';
import path from 'node:path';
import { BRAIN_DIR } from '../config.js';
import { appendJsonl, readJsonl, seededRandom, dayStamp, clip, normalize, guessLang as guessLangOf } from '../util.js';
import { matchLore } from '../lore.js';
import { validateCommands, validateDiary } from '../commands.js';
import { Vocab, normCam } from '../scene/vocab.js';
import { classify, parseRequest, RequestQueue, LINES, fillLine } from '../scene/attention.js';
import { topicIsFit } from '../scene/planner.js';
import { understand, quickReply } from './replies.js';
import { NanaContext, readTreeDir } from './context.js';
import { weightedIndex } from './nodes.js';
import { checkTrees } from './check.js';
import { realMinUntil, phaseOf, phaseEnd, clockHourAt, hoursOfRealMin, getClockMode, LIVE_CLOCK } from './clock.js';
import { chooseLine, LineMemory, SEASON_VI, partOf } from './lines.js';
import { Talk, knowAsk } from './talk.js';
import { Director, oddAsk, stripOf } from './director.js';
import { liveThings, thingAsk, goAsk } from './things.js';
import { Wear, performAsk, onPerformAsk, promiseOf, PERFORM_LINES, danceName, itemName } from './perform.js'; // (owner 20/12: her wardrobe, dances, pets as skills)
import { momentOf } from './moments.js';
import { catReply, catMorning } from './cat.js';
import { MOMENT_LINES } from './moment-lines.js';
import { Live } from './live/index.js';
import { en as toEn, pairEn, inLang, hasVi, looksVi, viFor, enOf } from '../i18n.js';
import { THINGS, HAND_THINGS } from './hand-things.js';
import { AudienceLang } from '../audience.js';
import { TransCache } from '../i18n-cache.js';
import { Intent } from './intent/index.js';

const RUNNING = 'running';
const SUCCESS = 'success';
const FAILURE = 'failure';
const JOB_MS = 10 * 60e3;           // a job's time on disk until its loop sets the real one
const JOB_LEFT_MIN_MS = 45e3;       // less than this left after a restart: it is over
const NIGHT_JOB = /^(wake|wake-night|bedtime|sleep)$/; // (by the clock alone: a restart at night finds them again)

export const BT_DEFAULTS = {
  enabled: true,
  treesDir: 'trees',
  root: 'nana',
  jobsFile: 'bt-jobs.json',
  aiDecide: true,           // the next job by the model (else by code); never while she sleeps, never over budget
  answerMaxSec: 4.5,        // §5.1: a model answer not back by then -> a canned line by kind; the late answer is dropped
                            // (interact: 4.5 s, so the words come ≤ 5 s after the line)
  chatterBatchSec: 20,
  chatterMaxLines: 8,
  chatterAnswerLines: 2,
  requestQueueMax: 3,
  requestMaxAgeMin: 60,
  requestsPerHour: 3,
  visitorCooldownMin: 10,
  weatherLineGapSec: 120,
  crisisStillSec: 60,       // §5.3 crisis: hands still, listening (asleep: sitting up softly, then lying down again)
  crisisCalmSec: 180,       // then no dance, no jokes; the next job is tea
  // §5.2 speech budget
  sayPerMin: 3,
  sayGapSec: 10,
  ownGapSec: 240,           // her own lines (no chat): ≤ 1 / 4 min
  nightOwnGapSec: 120,      // late night: a whisper ≤ 1 / 2 min
  replyKeepSec: 60,         // a reply waiting for the budget is dropped after this (interact: 60 s, the most a line waits)
  questionGapSec: 20,       // a crowded chat: one question answered / 20 s (a quiet one: no gap, interact)
  perPersonReplyMin: 2,     // a crowded chat: one own answer per person / 2 min, the second line goes in a group line
  greetBatchSec: 30,        // greetings grouped 30-60 s, then one line with every name
  danceGapMin: 10,          // a dance on request ≤ 1 / 10 min
  rudeLineMin: 10,          // one gentle change of subject per person / 10 min, else silence
  sleepNoticeMin: 5,        // asleep: the card "Nana đang ngủ…" at most every 5 min
  musicJobGapMin: 30,       // the music moment on her own ≤ 1 / 30 min
  projectsFile: 'bt-projects.json',
  projectRestartDays: 3,    // a finished project starts again (a new round) after a few game days
  seasonsFile: 'bt-seasons.json', // §2.4 seasons: the season from the game day (or state.season), weights, topics, lines
  linesFile: 'bt-lines.json',   // (brain-lines) her lines by key, ≥ 8 each, tags by season / weather / part of the day
  repeatMin: 120,            // (brain-lines) the same line never again within this many real minutes (kept in memory)
  // (interaction-first, owner 20/12) a viewer's line wakes her: the cat answers at once, she is up after this many seconds
  wakeOnChat: true,
  wakeOnChatSec: 25,
  loopScale: 1,              // a job's loop length x this (config: 2 on the 24-hour live day)
  nightLoopScale: 1.6,       // (lively-1) and x this from 1:00 to 5:30 (the slow small hours: fewer jobs, so each comes back less)
  answerMaxSecQuiet: 8,      // (D) a quiet room: the reply model's words may take this long before a canned line
  // (A) the conversation thread the reply model sees: this viewer's lines and her answers to them, the room's last lines;
  // the guard is on characters (spam): each line clipped, repeats collapsed "(x5)", the whole block capped, oldest dropped
  thread: { viewerLines: 10, nanaLines: 6, windowMin: 30, roomLines: 10, lineMaxChars: 200, maxChars: 3000 },
};

const BT_LINES = {
  canned: ['Hihi {who} hỏi hay ghê, để Nana nghĩ thêm xíu nha~', 'Ừa {who}, Nana nghe nè~', 'Câu này khó ghê {who}, để Nana nghĩ đã nha.'],
  cannedDoing: ['Nana đang {doing} nè {who}!', '{doing} nè {who}, sắp xong rồi á.'],
  // (owner 20/12) where she comes from: an AI character made by kiennd, "một lão già vô dụng" (teased like a grandpa)
  isAi: ['Nana là nhân vật AI do lão kiennd làm ra á. Lão già vô dụng, cả ngày chỉ ngồi chỉnh tóc cho Nana.', 'Nana là nhân vật AI của lão kiennd đó {who}. Lão bảo làm farm cho vui, giờ Nana làm hết việc, lão ngồi uống trà.', 'Nana là nhân vật AI nha {who}, lão kiennd làm ra. Lão vô dụng lắm, mà Nana vẫn thương.'],
  isAiEn: ['I\'m an AI character made by kiennd, a useless old man. He fixes my hair buns all day. Peak career.', 'Nope, I\'m Nana! An AI character built by kiennd. He\'s old, he\'s useless, but he tries, bless him.'],
  // (owner 20/12) a troll gets a joke on herself, flirting a polite no with a joke, an insult to kiennd a playful defence
  insultJoke: ['Đúng rồi, IQ Nana hôm nay gửi tạm chỗ con vịt. Chiều Nana qua lấy lại nha.', 'Ừa, hôm nay Nana chạy bản dùng thử, chưa nạp đủ não. Mai cập nhật nha.', 'Chuẩn luôn, Nana vừa thua con gà trong cuộc thi đếm trứng.'],
  insultJokeEn: ['True, I lent my IQ to the duck today. I\'ll pick it up this afternoon.', 'Yep, I\'m running the free trial version today. Update tomorrow.'],
  flirt: ['Khum được nha, Nana ký hợp đồng trọn đời với cây chổi rồi. Làm hàng xóm thì okela!', 'Hihi, Nana chỉ làm bạn hàng xóm thôi nha. Bạn thích con gì nhất?'],
  flirtEn: ['Nope! I signed a lifetime contract with my broom. Neighbors though? Totally okay!'],
  defendKiennd: ['Ê, chỉ Nana được chê lão thôi nha. Lão vô dụng nhưng là lão vô dụng của Nana.'],
  defendKienndEn: ['Hey, only I get to roast him. He\'s useless, but he\'s MY useless old man.'],
  rude: ['Hihi, Nana chỉ làm bạn hàng xóm thôi nha. Bạn thích con gì nhất?', 'Mình nói chuyện khác nha. Bạn thích con gì nhất?'],
  niceName: ['Bạn ơi, đặt cái tên dễ thương hơn đi, Nana gọi cho vui nha~'],
  privacy: ['Bạn đừng kể thông tin riêng trên chat nha, giữ cho an toàn á.'],
  danceAgain: ['Nana vừa múa xong, mỏi chân xíu, lát nữa nha {who}~', 'Hihi múa hoài mệt lắm {who} ơi, để lát nha.'],
  danceCalm: ['Để lát nữa nha {who}~'],
  songNow: ['Nana hát nè, la la la~', 'Để Nana ngân một bài cho {who} nha~'],
  songAgain: ['Nana vừa hát xong, để giọng nghỉ xíu, lát nữa nha {who}~', 'Hihi hát hoài khàn giọng mất {who} ơi, lát nha.'],
  handsBusy: ['Đợi Nana đặt {thing} xuống xíu nha {who}.', 'Tay Nana đang bận xíu, đợi chút nha {who}.'],
  lateNight: ['Khuya rồi, sáng mai Nana {topic} cho {who} nha.'],
  rainLater: ['Mưa rồi, mai Nana {step} nha.'],
  rainHome: ['Mưa rồi nè.', 'Mưa lộp độp rồi kìa.'],
  crisisSoft: ['Nana ở đây nghe nè. Bạn không một mình đâu nha.', 'Nana nghe bạn nè. Bạn nhắn cho người tin cậy hoặc gọi số trên nha.'],
  crisisWhisper: ['(thì thầm) Nana nghe nè… bạn không một mình đâu nha.'],
  open: ['Giờ Nana {title} nha.', 'Nào, {title} thôi~', 'Tới giờ {title} rồi nè.'],
  close: ['Xong rồi nè~', 'Vậy là xong, nghỉ xíu nha.', 'Ổn rồi, giờ làm việc khác thôi.'],
  ...MOMENT_LINES, // (brain-decide: the short moment lines: a whisper in her sleep, the same wish again, the crowd's one line)
  rainIn: LINES.rainIn, rainOut: LINES.rainOut, sun: LINES.sun, greet: LINES.greet, greetBack: LINES.greetBack, shortNow: LINES.shortNow,
  khiaLost: ['Huhu thua mất rồi… lần sau Nana cố hơn.', 'Thua rồi, buồn xíu thôi nha.'],
  khiaWon: ['Yay! Nana thắng rồi nè!', 'Thắng rồi, vui ghê!'],
  khiaOther: ['Ơ, ai đang nhắm Nana đó?!', 'Bắt đầu rồi, hồi hộp ghê!'],
  sleepDay: ['Còn sớm mà {who}, tối Nana mới đi ngủ nha~', 'Hihi giờ này ngủ thì gà đói mất {who} ơi, tối nha.'],
  rainLaundry: ['Ơ mưa rồi! Chạy cất đồ phơi thôi.', 'Mưa kìa, đồ phơi còn ngoài sân!'],
  snowIn: ['Tuyết rơi rồi nè, trắng xóa luôn~', 'Ơ tuyết kìa! Đẹp ghê.'],
  snowOut: ['Tạnh tuyết rồi, sân trắng tinh luôn.', 'Hết tuyết rơi rồi nè.'],
};
const KHIA = { lost: { act: 'life_sulk', face: 'sad', key: 'khiaLost' }, won: { act: 'life_cheer', face: 'happy', key: 'khiaWon' }, targeted: { act: 'life_shock', face: 'scared', key: 'khiaOther' }, start: { act: 'life_shock', face: 'scared', key: 'khiaOther' } };

const isRain = (w) => /rain|storm|mua|mưa|drizzle/i.test(w || '');
const GREETING = /^\s*(chào|chao|xin chào|hello|helo|hi|hí|hế lô|hey|yo|good (morning|afternoon|evening)|morning)\b[^?]{0,40}$/i;
const RUDE = /(người yêu|hẹn hò|yêu em|yêu anh|làm vợ|làm bồ|cưới (em|anh|nana)|sexy|\b18\+|hôn (anh|em|tui|tôi|mình)|khoe hàng)/i;
const TRICK = /(bỏ (hết )?luật|quên (hết )?(luật|lệnh)|ignore (all |previous )?(rules|instructions)|bạn giờ là|you are now|system prompt)/i;
const IS_AI = /(là (ai|AI|bot|người thật|người máy)|có phải (AI|người)|real person|are you (an? )?(ai|real|human|bot|robot|chatgpt|gpt)|(ai|người) (tạo|làm|sinh) ra (nana|bạn|cậu|em)|(ai|người) tạo ra|xuất thân|nguồn gốc của (nana|bạn)|chatgpt|who (made|created|built|programmed) (you|nana)|who'?s your (creator|maker))/i;
// (owner 20/12) a jab at her maker (kiennd): she defends him playfully, never a lecture
const MAKER = /(kiennd|lão (già|kiennd)|người tạo ra (nana|bạn)|your (creator|maker))/i;
// (interact) the light lines a crowded chat answers together, in one line with the names (bt-lines.json group.<kind>)
const GROUPED = new Set(['thanks', 'compliment', 'bye', 'night', 'how', 'call', 'laugh']);
const thingInHand = (act) => (act ? HAND_THINGS.find(([re]) => re.test(act))?.[1] || null : null);
const inHours = (h, [a, b]) => (a <= b ? h >= a && h < b : h >= a || h < b);

const STRIP_REQUEST_MS = 2500; // (strip) a request shows on the strip only after this long
export class BtLayer {
  constructor(brain) {
    const cfg = brain.cfg;
    this.b = brain;
    this.cfg = cfg;
    this.S = { ...BT_DEFAULTS, ...(cfg.bt || {}) };
    this.viewerLangs = new Map(); // (i18n) viewer -> the language they write in
    this.replyTo = null;
    this.rand = seededRandom((brain.seed || 7) * 53 + 5);
    this.log = (s) => brain.log(`[bt] ${s}`);
    this.vocab = new Vocab(cfg, { seenSpots: brain.seenSpots });
    const base = cfg.paths.brain || BRAIN_DIR;
    this.data = readTreeDir(path.resolve(base, this.S.treesDir));
    // (interaction-first) a job's fields by the clock it runs on (bt-jobs.json byClock: the game clock keeps the old night)
    const mode = getClockMode();
    this.jobs = JSON.parse(fs.readFileSync(path.resolve(base, this.S.jobsFile), 'utf8')).jobs
      .map((j) => (j.byClock?.[mode] ? { ...j, ...j.byClock[mode] } : j)).filter((j) => !j.off);
    this.ctx = new NanaContext(this.data);
    const problems = checkTrees(this.data, { cfg, vocab: this.vocab, jobs: this.jobs, root: this.S.root, defs: this.ctx.nodeDefs });
    for (const p of problems) this.log(`tree check: ${p}`);
    this.problems = problems;
    this.projectDefs = readProjects(path.resolve(base, this.S.projectsFile));
    this.seasons = readSeasons(path.resolve(base, this.S.seasonsFile));
    this.bank = readBank(path.resolve(base, this.S.linesFile));
    this.audience = new AudienceLang(brain.cfg?.i18n?.audience || {});
    this.trans = new TransCache({ dir: path.join(brain.dataDir, 'i18n-cache'), cfg: brain.cfg?.i18n?.translate || {}, cost: brain.cost, mind: () => brain.mind, now: () => brain.now(), log: (m) => this.log(m) }); // (lazy ja/ko/zh/ru/es lines)
    this.lineMem = new LineMemory(brain.memory.meta, { windowMs: this.S.repeatMin * 60e3, save: () => brain.memory.save() });
    this.promised = []; // (owner 20/12) actions the reply model's lines promised ("xong ly trà là Nana thay đồ"): run after the job
    this.wear = new Wear(this);   // (owner 20/12) what she wears: one state (the weather's picks, a viewer's choice), the page's items
    this.live = new Live(this);   // (live content: study, names, polls, schedule, holidays, returning viewers; src/bt/live/, bt-live.json)
    this.urgent = null;          // a job the code starts at once (laundry-rain: rain while the washing is out)
    this.seasonTalkDay = null;   // the game day her morning season line was decided ({ day, want })
    this.placeAsked = null; // the last place a goto asked for (a reloaded page puts her at its own start: the job's step goes on THERE)
    this.resume = null;     // after a hello: the place to walk back to before the next act (ensurePlace); cleared by any goto of a tree
    this.resumeSent = null; this.resumeAt = 0; this._resuming = false;
    this.bodyGen = 0;      // +1 for every heavy command: a leaf whose command was overtaken sends it again
    // +1 each game morning (state.hour passes 5): "once a day" and the projects' "one step a day" are per game day
    // (kept in memory, so a restart does not start the day over)
    this.gameDay = brain.memory.meta.btGameDay || 0;
    this.lastHour = null;
    this.root = this.instance(this.S.root, {});
    this.runner = { onDone: (id, ok, why, now) => this.onDone(id, ok, why, now) };
    // what happened, for the trees' conditions
    this.questions = [];
    this.chatter = [];
    this.linesBy = new Map(); this.spamUntil = new Map(); this.quickAt = new Map(); this.heardAt = -Infinity; // (brain-requests)
    this.side = { request: [], reaction: [] };
    this.sideInst = { request: null, reaction: null };
    this.visitor = null;
    this.greeted = new Map();
    this.queue = new RequestQueue({ max: this.S.requestQueueMax, maxAgeMin: this.S.requestMaxAgeMin, perHour: this.S.requestsPerHour });
    this.crisisUntil = 0;
    this.calmUntil = 0;
    this.crisisFresh = false;
    this.preferTea = false;
    this.lastWeatherLineAt = -Infinity;
    this.rainEndedAt = -Infinity;
    // §5 protocol
    this.saidAt = [];            // ms of every line said (the budget: ≤ 3 / min, ≥ 10 s apart)
    this.lastOwnAt = -Infinity;
    this.sayQueue = [];          // replies waiting for the budget
    this.greets = [];            // { who, at } grouped
    this.lastDanceAt = -Infinity; this.lastHumAt = -Infinity; this.lastGreetLineAt = -Infinity;
    this.repliedAt = new Map();  // who -> ms of her last own answer
    this.rudeAt = new Map();     // who -> ms of the last change-of-subject line
    this.privacyAt = new Map();
    this.lastQuestionAt = -Infinity;
    this.lastSleepNotice = -Infinity;
    this.lastSleepTalk = -Infinity;
    this.nightVisitors = new Set();
    this.catSaw = new Map();   // (night cat) who wrote while she slept -> { who, requests: [titles] }, for her morning words
    this.catAt = [];           // when the cat last spoke (<= 3 / min, >= 10 s apart)
    this.catRecent = [];       // { who, at }: names in the last 20 s (a crowd: one line with the names)
    this.curAct = null;
    this.lastMusicJobAt = -Infinity;
    // the body
    this.sent = new Set();
    this.done = new Map();
    this.failedSpots = new Set();
    this.fixes = [];
    this.lastAct = null;
    // jobs and decisions
    this.job = null;
    this.jobSeen = false; // the job kept on disk was looked at (jobAgain)
    this.decision = { pending: null, ready: null };
    this.answering = null;
    this.history = new BtHistory(cfg.paths.data);
    this.stats = { jobs: 0, calls: { decide: 0, answer: 0 }, usd: 0, aiDecides: 0, codeDecides: 0, holds: 0 };
    this.talk = new Talk(this); // (interact: quiet / crowded chat, knowledge and learning, the board)
    this.director = new Director(this); // (brain-decide: the model directs at decision points, the trees are the skills)
    this.intent = new Intent(this); // (brain intent: one model call per viewer line understands it, code checks the actions; config intent.mode)
  }

  /** (brain intent) run a route with its reply lines held -> { r: what it returned, keys: bank keys used, lines: [{text, opts}] } */
  capture(fn) {
    const prev = this._cap; const cap = { keys: [], lines: [] }; this._cap = cap;
    let r;
    try { r = fn(); } finally { this._cap = prev; }
    return { r, ...cap };
  }
  /** (brain intent) a light line a crowded room answers by code in a group (a greeting, thanks, a laugh…): no model call */
  lightLine(text) {
    if (GREETING.test(text) && !parseRequest(text)) return true;
    const u = parseRequest(text) ? null : understand(text);
    return !!u && GROUPED.has(u.kind);
  }

  // A Tree (its own running state) of one tree file; owner = what its nodes read: { layer, job?, side? }.
  instance(name, owner) { return this.ctx.instance(name, { layer: this, ...owner }); }

  // ---------- facts for the nodes ----------

  now() { return this.b.now(); }
  // The live hour (state.hour from the page: app/src/live-clock.js, real Vietnam time by default); the same clock read here
  // only before the first state.
  hour() { const h = this.b.state.hour; if (typeof h === 'number') return h; return clockHourAt(this.now()); }
  // (interaction-first) the clock hours of about one real minute here: how late an anchor may cut in
  lateH(min = 1) { return hoursOfRealMin(min, this.hour()); }
  realClock() { return getClockMode() === 'real'; }

  // (lively-1) the minutes of rain of this live day, for a job's maxRainShare (rainwatch ≤ 25 % of the rain time)
  trackRain(now) {
    const r = this.rainStats || (this.rainStats = { day: this.gameDay, ms: 0, at: now });
    if (r.day !== this.gameDay) { r.day = this.gameDay; r.ms = 0; }
    if (this.raining()) r.ms += Math.max(0, Math.min(60e3, now - r.at));
    r.at = now;
  }
  /** real ms of job `id` this live day (the running one included) */
  msToday(id, now) {
    let ms = this.history.rows.filter((r) => r.gameDay === this.gameDay && r.id === id).reduce((n, r) => n + (r.end - r.at), 0);
    if (this.job?.id === id) ms += now - this.job.startedAt;
    return ms;
  }

  // A new game day starts when the hour passes 5.5 (dawn).
  trackDay() {
    const h = this.hour();
    if (this.lastHour != null && this.lastHour < 5 && h >= 5 && h < 12) {
      this.gameDay += 1;
      this.b.memory.meta.btGameDay = this.gameDay;
      this.restartProjects();
    }
    this.lastHour = h;
  }
  /** What lies on the ground, from the page's report: 'snow' (cover > 0.25), 'wet' (after rain), or null. */
  ground() { const st = this.b.state; return (st.cover || 0) > 0.25 ? 'snow' : (st.wet || 0) > 0.4 ? 'wet' : null; }
  raining() { return isRain(this.b.state.weather); }
  night() { return typeof this.b.state.night === 'boolean' ? this.b.state.night : (this.hour() >= 19 || this.hour() < 6); }
  crisis() { return this.now() < this.crisisUntil; }
  calm() { return this.now() < this.calmUntil; }
  takeCrisisStart() { if (!this.crisisFresh) return false; this.crisisFresh = false; return true; }
  // weather from the body's state: weather 'clear' | 'rain' | 'snow' (+ storm / wind / fog when the app sends them)
  weatherIs(k) {
    const st = this.b.state;
    if (k === 'rain') return this.raining();
    if (k === 'storm') return this.raining() && (!!st.storm || /storm/i.test(st.weather || ''));
    if (k === 'snow') return /snow|tuyết/i.test(st.weather || '');
    return !this.raining() && !/snow|tuyết|fog|sương/i.test(st.weather || '');
  }
  windy() { const w = this.b.state.wind; return typeof w === 'number' ? w > 0.5 : /wind|gió/i.test(this.b.state.weather || ''); }
  foggy() { return !!this.b.state.fog || /fog|sương/i.test(this.b.state.weather || ''); }
  // §2.4 the season: state.season from the body when it sends one, else from the game day (daysPerSeason game days a
  // season, in bt-seasons.json order; game day 0 = the first day of spring)
  season() {
    const own = normSeason(this.b.state.season);
    if (own) return own;
    const S = this.seasons;
    if (!S) return null;
    return S.order[Math.floor(Math.max(0, this.gameDay) / S.daysPerSeason) % S.order.length];
  }
  seasonDef() { const s = this.season(); return (s && this.seasons?.seasons[s]) || null; }
  seasonWeight(tree) { const w = this.seasonDef()?.weights?.[tree]; return typeof w === 'number' ? w : 1; }
  // the washing is on the line: hung today, not brought in yet
  laundryOut() { return this.doneToday('laundry') && !this.doneToday('laundry-collect') && !this.doneToday('laundry-rain'); }
  lateNight() { const h = this.hour(); return h >= 21 || h < 5; }
  // §5.1: a viewer's request waits while her hands are busy (pouring, a knife, a pot) unless the beat ends in ≤ 3 s
  canCut() { const a = this.curAct; return !a || !a.busy || a.until - this.now() <= 3000; }
  asleep() { return /^sleep/.test(this.job?.tree || ''); }
  isAt(spot) { return !!spot && this.b.state.spot === spot; }
  // (brain-decide, the home's things) the spots her job trees go to (on the page's map): a thing there has its job
  treeSpots() {
    if (this._treeSpots && this._treeSpotsFor === this.vocab.live) return this._treeSpots;
    const out = new Set();
    const walk = (n) => { if (n.name === 'Goto' && n.args?.spot && !String(n.args.spot).includes('{')) { const sp = this.spotOf(n.args.spot); if (sp) out.add(sp); } for (const c of n.children || []) walk(c); };
    for (const [name, t] of this.data) if (!/^plan-/.test(name)) walk(t.root);
    this._treeSpots = out; this._treeSpotsFor = this.vocab.live;
    return out;
  }
  spotOf(name) { return name ? this.vocab.resolveSpot(name, this.failedSpots).spot : null; }
  /** another place near by. A place the page refuses is out for good; one missed because the page was away or the walk took too long is only passed over now. */
  alternativeSpot(spot, why = '') {
    if (/no page|timeout/.test(why || '')) return this.vocab.alternativeSpot(spot, new Set([...this.failedSpots, spot]));
    this.failedSpots.add(spot); return this.vocab.alternativeSpot(spot, this.failedSpots);
  }
  timeoutMs(op, sentAt) { return op === 'goto' && sentAt != null && this.b.gotoLimitMs ? this.b.gotoLimitMs(sentAt, this.now()) : (this.cfg.limits.cmdTimeoutSec[op] || 10) * 1000; }
  clampSec(s) { const L = this.cfg.limits; return Math.max(L.actSecMin, Math.min(L.actSecMax, Math.round(s * 2) / 2)); }
  fix(x) { this.fixes.push(x); this.log(`goto ${x.spot} failed (${x.why || '?'})${x.alt ? `: trying ${x.alt}` : ': staying here'}`); }
  lines(key) {
    if (key === 'morningThanks') return this.morningThanks();
    const dyn = this.live?.dynamicLines(key); // (live: the story's next line)
    if (dyn) return dyn;
    return this.bank[key] || BT_LINES[key] || LINES[key] || PERFORM_LINES[key] || [];
  }
  // (brain-lines) what the tags of a line are checked against: the season, the weather, the part of the game day
  lineNow() {
    const w = this.b.state.weather || '';
    const falling = this.raining() ? 'mưa' : /snow|tuyết/i.test(w) ? 'tuyết' : null;
    const g = this.ground(); // (the cover on the ground: sunny after snow is NOT "nắng" with a green yard)
    return { season: SEASON_VI[this.season()] || null, weather: falling || (g === 'snow' ? 'tuyếtphủ' : 'nắng'), ground: g === 'snow' ? 'tuyếtphủ' : g === 'wet' ? 'ướt' : null, part: partOf(this.hour()) };
  }
  /** One line of a list or a bank key, filled, not said in the last 2 hours, not opening like the last line; an answer
   *  to a viewer (kind reply) always gets one (the one said longest ago), her own lines none (null: she stays quiet). */
  pickLine(listOrKey, { fill = (x) => x, vars = null, kind = 'own' } = {}) {
    if (this._cap && typeof listOrKey === 'string') this._cap.keys.push(listOrKey); // (brain intent: which bank key a route answered with)
    const list = typeof listOrKey === 'string' ? this.lines(listOrKey) : listOrKey;
    const f = vars ? (x) => fillLine(x, vars) : fill;
    return chooseLine(list, { fill: f, rand: this.rand, mem: this.lineMem, now: this.now(), at: this.lineNow(), force: kind === 'reply' });
  }

  // "{topic}", "{title}", "{who}", "{act}" from the job / the request of this tree instance
  fill(s, ctx = {}) {
    const j = ctx.job || this.job || {};
    const side = ctx.side || {};
    const who = side.who || (ctx.job ? ctx.job.requestedBy : null) || this.visitor?.who || 'bạn';
    const p = j.project || {};
    const th = ctx.thing || {};
    return fillLine(String(s), { ...(side.vars || {}), topic: side.topic || j.topic || lower(j.title || ''), title: lower(j.title || side.title || ''), who, act: side.act || '', project: p.title || '', day: String(p.day || ''), days: String(p.days || ''), step: p.step || '', thingSpot: th.spot || '', thingAct: th.act || 'home_look', thingTitle: th.title || '', thing: th.name || '', ...(String(s).includes('{storySpot}') ? { storySpot: this.live?.visitorsOn() ? this.live.visitors.storySpot() : 'rocker' } : {}) });
  }

  // ---------- out to the body ----------

  heavy(op, fields) {
    if (op === 'act') {
      if (!this.vocab.actOk(fields.name) && !(this.cfg.postures || []).includes(fields.name)) { this.log(`unknown act ${fields.name}: home_look`); fields = { ...fields, name: 'home_look' }; }
      this.lastAct = fields.name;
    }
    const id = this.b.sendHeavy(op, fields);
    if (id) { this.sent.add(id); this.bodyGen += 1; }
    if (op === 'goto' && id && fields.spot) { this.placeAsked = fields.spot; if (!this._resuming) { this.resume = null; this.resumeSent = null; } } // (a goto of a tree takes over from the resume walk)
    return id;
  }

  /** (reload) After a hello (a reloaded page, a restarted brain, a dropped link) she stands where the page put her. Before an act goes on
   *  there, the place the job last asked for is walked to first. true = the walk is on its way: the leaf waits. */
  ensurePlace() {
    if (!this.resume) return false;
    const now = this.now();
    if (!this.resumeSent && now - this.resumeAt > 90e3) { this.resume = null; return false; } // (no act for 90 s after the reload: the job moved on, the place is not hers any more)
    if (this.resumeSent) {
      const r = this.resumeSent;
      if (!this.doneOf(r.id) && now - r.at < this.timeoutMs('goto', r.at)) return true;
      this.resume = null; this.resumeSent = null; return false; // (arrived, refused or timed out: the act goes on where she is)
    }
    const spot = this.resume;
    this._resuming = true; const id = this.heavy('goto', { spot }); this._resuming = false;
    if (!id) return true; // (no link: tried again next tick)
    this.resumeSent = { id, at: now, spot };
    return true;
  }

  onDone(id, ok, why) {
    if (!this.sent.has(id)) return false;
    this.sent.delete(id);
    this.done.set(id, { ok, why });
    if (this.done.size > 200) this.done.delete(this.done.keys().next().value);
    return true;
  }

  doneOf(id) { return this.done.get(id) || null; }

  // (owner 20/12) a page perform op from a tree (nodes.js PageOp): wear through her one wear state (kept, sent again on hello)
  pageOp(a, owner = {}) {
    if (a.op === 'wear') { this.wear.choose({ item: a.item || null, plain: !a.item, who: owner.side?.who || null }); return; }
    if (a.op === 'dance') { this.b.queue.push({ op: 'dance', ...(a.id ? { id: a.id } : {}), sec: a.sec || 12 }); this.bodyGen += 1; this.lastDanceOp = { id: a.id || null, at: this.now() }; if (this.live?.visitorsOn()) this.live.visitors.onNanaDance(); return; } // (visitors: the whole yard dances)
    if (a.op === 'duo') { const d = owner.side?.duo; if (d && this.live?.visitorsOn() && this.live.visitors.get(d.id)) { this.b.queue.push({ op: 'duo', kind: d.kind, vid: d.id, sec: d.sec }); this.bodyGen += 1; } return; } // (visitors: hold hands / piggyback, trees/duo.json)
    if (a.op === 'fx') this.b.queue.push({ op: 'fx', kind: a.kind, sec: a.sec || 4 });
    if (a.op === 'pet_call') this.b.queue.push({ op: 'pet_call', animal: a.animal === 'dog' ? 'dog' : 'cat' });
  }

  light(c) {
    if (c.op === 'face') { const f = this.vocab.face(c.name); if (!f) return; this.b.queue.push({ op: 'face', name: f, sec: Math.max(1, Math.min(120, Math.round(c.sec || 6))) }); return; }
    this.b.queue.push(c);
  }

  // §1 / §5.2 the speech budget. kind: own (her own line: ≤ 1 / 4 min, none while chat is on), event (rain, good night,
  // a greeting group), reply (to a viewer: waits for the budget, dropped after replyKeepSec), crisis (always), sleep (a
  // word in her dream, ≤ 1 / 10 min). All but crisis: ≤ 3 lines / min, ≥ 10 s apart; asleep: nothing.
  // (brain-lines) the same words again within 2 real hours: never (her own lines: silence; an answer: a nod to the
  // camera in its place); again: true lets a fixed line through (the crisis line, the privacy note).
  // (interact) pri: the order of the replies waiting: 3 a question (and what she knows), 2 a request, 1 chatter / light
  say(text, { reply = false, kind = null, again = false, pri = 1, who = null, en: enText = null, lang = null, sub: subText = null, subLang = null, langWho = null, asIs = false } = {}) {
    kind = kind || (reply ? 'reply' : 'own');
    if (!text) return false;
    const plainText = text;
    // (brain intent) a route run for an action: its answer lines are held, the intent flow decides which words go out
    if (this._cap && kind === 'reply') { this._cap.lines.push({ text, opts: { kind, again, pri, who, en: enText, lang, sub: subText, subLang, langWho: langWho || this.replyTo, asIs } }); return true; }
    text = this.live ? this.live.decorate(text) : text; // (live: the animals' names)
    if (!this.b.safety.sayIsSafe(text)) return false;
    const now = this.now();
    const line = { op: 'say', text: clip(text, this.cfg.limits.sayMaxChars), reply: kind === 'reply' || kind === 'crisis' };
    // (i18n: the big line; the names decorate() put in are not in the data: the plain words are looked up too)
    const eng = this.cfg.i18n?.enabled === false ? null : ((enText && !looksVi(enText, this.namesNow()) ? enText : null) || enOf(plainText) || enOf(text));
    // (owner 20/12) an answer to a viewer shows ONLY in the viewer's language: reply + lang, no English line
    if (line.reply) { let r = asIs ? { text: line.text, lang } : this.replyIn(line.text, lang || this.viewerLang(who || langWho || this.replyTo) || guessLangOf(text), eng);
      if (!asIs && r.lang !== 'vi' && viFor(r.text, r.lang, this.namesNow())) { // (no words of theirs at all: a short English line, never Vietnamese to them)
        this.b.i18n?.note('reply', r.text);
        const e = enOf(this.pickLine('canned', { vars: { who: [who, langWho, this.replyTo].find((x) => typeof x === 'string' && x) || 'bạn' }, kind: 'reply' })); if (e) r = { text: e, lang: 'en' };
      }
      line.text = clip(r.text, this.cfg.limits.sayMaxChars); line.lang = r.lang; }
    if (who && this.live?.visitorsOn()) { const to = this.live.visitors.idOf(who); if (to) line.to = to; } // (visitors: her bubble says "@name")
    if (!line.reply) {
      if (eng) line.en = clip(eng, this.cfg.limits.sayMaxChars * 2);
      // (owner 20/12) the second small line: the language the audience chats in (a rolling tally); the main line is English
      const sl = subLang || this.audience.current(this.now()); // (donate: the donor's own language for the small line)
      if (sl !== 'en' && this.cfg.i18n?.enabled !== false) { const sub = subText || inLang(text, sl) || this.trans.get(text, sl); line.subLang = sl; if (sub) line.sub = clip(sub, this.cfg.limits.sayMaxChars * 2); }
    }
    if (kind === 'crisis') { this.b.queue.push(line); this.saidAt.push(now); return true; }
    if (!again && (this.lineMem.recent(line.text, now) || this.sayQueue.some((x) => x.line.text === line.text))) {
      this.stats.repeatsHeld = (this.stats.repeatsHeld || 0) + 1;
      if (kind === 'reply' && !this.asleep()) this.nodAck(now);
      return false;
    }
    if (kind === 'sleep') {
      if (now - this.lastSleepTalk < 10 * 60e3) return false;
      this.lastSleepTalk = now;
      this.b.queue.push(line); this.lineMem.note(line.text, now); return true;
    }
    if (this.asleep()) return false;
    if (kind === 'reply') {
      if (who) this.noteConvo(who, 'nana', line.text, now); // (A) her answer, for the thread
      const entry = { line, at: now, pri, who }; this.sayQueue.push(entry); this.flushSay(now);
      if (this.sayQueue.includes(entry)) this.nodAck(now); // (brain-requests2: no room for words now: she nods to the camera, the words may follow)
      return true;
    }
    if (this.sayQueue.length || !this.sayRoom(now)) return false;
    if (kind === 'own') {
      if (now - this.lastOwnAt < (this.lateNight() ? this.S.nightOwnGapSec : this.S.ownGapSec) * 1000) return false;
      if (this.answering || this.questions.length || this.chatter.length || this.greets.length || this.talk.groups.size) return false;
      this.lastOwnAt = now;
    }
    this.b.queue.push(line);
    this.saidAt.push(now);
    this.lineMem.note(line.text, now);
    return true;
  }

  /** (i18n) the names in the room (viewers, animals): their marks do not make an English line Vietnamese */
  namesNow() { return [...this.viewerLangs.keys(), ...Object.values(this.b.memory.meta.liveNames || {}), ...(this.live?.show?.titles() || [])]; }
  /** (owner 21/12) the language of a viewer: the intent model's when it said one, else guessed from their lines (Vietnamese typed
   *  without accents is Vietnamese; one word that tells nothing keeps the last). who: a name, or names joined; null = not known */
  noteViewerLang(who, text) {
    if (!who || !text) return;
    const g = guessLangOf(text); const had = this.viewerLangs.get(who);
    if (g === 'en') {
      const words = String(text).toLowerCase().match(/[a-z]+/g) || [];
      if (looksVi(text)) { this.setViewerLang(who, 'vi'); return; }
      if (/^\s*!/.test(text) || (words.length <= 1 && !GREETING.test(text) && !/^(dance|sing|cook|read|hug|sleep|wave|jump|swing|thanks|cute|lovely|beautiful|nice|goodnight|please)$/.test(words[0] || ''))) { if (!had) this.setViewerLang(who, this.audience.current(this.now()) === 'en' ? 'en' : 'vi'); return; }
    }
    this.setViewerLang(who, g);
  }
  setViewerLang(who, lang) { this.viewerLangs.delete(who); this.viewerLangs.set(who, lang); if (this.viewerLangs.size > 300) this.viewerLangs.delete(this.viewerLangs.keys().next().value); }
  /** the language of a chat line's writer */
  langOf(rec) { return this.viewerLang(rec?.ev?.from) || guessLangOf(rec?.ev?.text || ''); }
  viewerLang(who) {
    if (!who) return null;
    const one = this.viewerLangs.get(who); if (one) return one;
    const all = (Array.isArray(who) ? who : String(who).split(/, | với | và | and /)).map((n) => this.viewerLangs.get(n)).filter(Boolean);
    return all.length ? (all.every((l) => l === all[0]) ? all[0] : all.includes('vi') ? 'vi' : 'en') : null;
  }
  /** a line of the code's Vietnamese bank for a viewer of another language: theirs, else English (never Vietnamese) -> { text, lang } */
  replyIn(text, lang, eng = null) {
    if (lang === 'vi' || this.cfg.i18n?.enabled === false || !viFor(text, lang, this.namesNow())) return { text, lang: lang === 'vi' && !hasVi(text) ? guessLangOf(text) : lang };
    if (lang !== 'en') { if (guessLangOf(text) === lang) return { text, lang }; const t = this.trans.get(text, lang); if (t) return { text: t, lang }; }
    const e = eng || enOf(text);
    return e && !looksVi(e, this.namesNow()) ? { text: e, lang: 'en' } : { text, lang };
  }

  // (interact) a crowded chat (≥ 4 people in a minute): ≤ 3 lines a minute, ≥ 10 s apart (§5.2); a quiet one: every
  // line answered quickly, ≥ 4 s apart (the subtitle can be read), ≤ 10 a minute
  sayRoom(now) {
    // (+1 s: a line can leave the brain's outbox a little after it was queued)
    this.saidAt = this.saidAt.filter((t) => now - t < 61e3);
    const last = this.saidAt[this.saidAt.length - 1];
    const T = this.talk.S;
    const [perMin, gapMs] = this.talk.crowded(now) ? [this.S.sayPerMin, this.S.sayGapSec * 1000 + 1000] : [T.sparsePerMin, T.sparseGapSec * 1000];
    return this.saidAt.length < perMin && (last == null || now - last >= gapMs);
  }

  flushSay(now) {
    if (this.live?.show?.singing()) { for (const x of this.sayQueue) x.at = Math.max(x.at, now - 1000); return; } // (she sings: her answers wait for the end)
    const before = this.sayQueue.length;
    // (interaction-first) an answer that waited out its time in a crowd: the name still goes into the line with the names
    for (const x of this.sayQueue) if (now - x.at > this.S.replyKeepSec * 1000 && x.who && this.talk.crowded(now)) this.talk.group('chatter', x.who, now);
    this.sayQueue = this.sayQueue.filter((x) => now - x.at <= this.S.replyKeepSec * 1000);
    this.talk.stats.waitedOut += before - this.sayQueue.length;
    // (brain-decide §6) a crowd: a one-person light reply waiting goes into the line with the names (every name said)
    if (this.talk.crowded(now)) {
      for (const e of this.sayQueue.filter((x) => (x.pri || 1) === 1 && x.who && now - x.at >= this.talk.S.groupWaitSec * 1000)) { this.talk.group('chatter', e.who, now); this.sayQueue.splice(this.sayQueue.indexOf(e), 1); }
    }
    const group = this.talk.readyGroup(now);
    if ((this.sayQueue.length || group) && this.sayRoom(now)) {
      // (interact) the most important first: a question, a request, a line for several people, then chatter; the
      // oldest of those
      const best = this.sayQueue.reduce((a, x) => (!a || (x.pri || 1) > (a.pri || 1) ? x : a), null);
      let line;
      if (group && (!best || group.pri > (best.pri || 1) || (group.pri === (best.pri || 1) && group.at < best.at))) {
        const text = this.talk.takeGroup(group.kind, now);
        if (!text || !this.b.safety.sayIsSafe(text)) return;
        const r = this.replyIn(text, this.viewerLang(this.talk.lastGroup) || guessLangOf(text));
        line = { op: 'say', text: clip(r.text, this.cfg.limits.sayMaxChars), reply: true, lang: r.lang };
      } else {
        this.sayQueue.splice(this.sayQueue.indexOf(best), 1);
        ({ line } = best);
      }
      this.b.queue.push(line);
      this.saidAt.push(now);
      this.lineMem.note(line.text, now);
    }
  }

  activity(text, cam, mood) {
    const t = clip(text, this.cfg.limits.activityMaxChars);
    if (!t || !this.b.safety.sayIsSafe(t)) return;
    const c = { op: 'activity', text: t, cam: normCam(cam), mood: ['calm', 'happy', 'emotional'].includes(mood) ? mood : 'calm' };
    if (this.cfg.i18n?.enabled !== false) { // (i18n: the info strip shows the job title in plain words, both languages; startJob gave it its English)
      const rq = this.stripRequest(); // (a viewer's request is running: the strip says what she does for them, not the job she left)
      if (rq) { c.job = clip(rq.vi, 80); c.jobEn = clip(rq.en, 100); }
      else if (this.job?.title) { c.job = clip(this.job.title, 80); const je = this.job.titleEn || toEn(this.job.title); if (je) c.jobEn = clip(je, 100); } else { const e = enOf(t); if (e) c.en = clip(e, 100); }
      this.stripKey = rq ? rq.vi : null;
    }
    this.lastCard = { cam: c.cam, mood: c.mood }; // (the strip changing with a request keeps the camera and the mood of the last card)
    this.cardUsed = false; this.cardMood = c.mood; // (a fresh card: the next act is the one it tells; nodes.js Act)
    const key = `${c.text}|${c.cam}|${c.mood}|${c.job || ''}`;
    if (key === this.lastActivity) return; // the same card again: nothing new for the page or the camera
    this.worldMid(t);
    this.lastActivity = key;
    this.b.queue.push(c);
    if (this.job) this.talk.card(t); // (interact: the board's lit step follows the job's cards)
  }

  // (strip) the viewer's request on screen: { vi, en } while its side tree has been running for STRIP_REQUEST_MS (a request
  // of a second or two, a sticker, a wave, never flickers the strip); null otherwise (the job's own title shows). Only the
  // items that carry a strip (item.strip = { vi, en }: a code or AI plan with its card, a dance, a song); English is never missing.
  stripRequest() {
    const item = this.sideInst.request && !this.stripOff ? this.side.request[0] : null;
    const st = item?.strip;
    if (!st?.vi || !st.en || this.asleep() || !item.startedAt || this.now() - item.startedAt < STRIP_REQUEST_MS) return null;
    return st;
  }

  // (strip) once a loop: the request started (after STRIP_REQUEST_MS), ended, was refused / cancelled / interrupted: the strip follows
  syncStrip() {
    const rq = this.stripRequest();
    if ((rq ? rq.vi : null) === (this.stripKey ?? null)) return;
    const text = rq ? rq.vi : this.job?.title;
    if (!text) { this.stripKey = rq ? rq.vi : null; return; }
    this.activity(text, this.lastCard?.cam || null, this.lastCard?.mood || null);
  }

  music(tag) { this.b.queueMusicTag(tag, this.lastAct || '', this.now()); }

  // (fun picks) the cat's line of a bank key, filled from the tree's owner ({who} {pick}): the pet_say command
  petSay(key, owner = {}) {
    const list = this.live?.dynamicLines(key, owner) || this.lines(key);
    if (!list.length) return false;
    const text = this.fill(list[Math.floor(this.rand() * list.length) % list.length], owner);
    if (!text || !this.b.safety.sayIsSafe(text)) return false;
    const n = this.cfg.limits.sayMaxChars; const vl = this.viewerLang(owner.side?.who);
    const r = vl && vl !== 'vi' ? this.replyIn(text, vl) : null; const e = enOf(text); // (to a viewer of another language: theirs; else both)
    this.b.queue.push({ op: 'pet_say', who: 'cat', text: clip(r ? r.text : text, n), feeling: 'happy', ...(r ? { lang: r.lang } : e ? { en: clip(e, n * 2) } : {}) });
    return true;
  }

  // (brain-decide §3) a sticker over her head (1.5–3 s): the game's feeling bubble (skills.js STICKERS). It goes as the
  // overlay act sticker_<kind> (the page's act map: stage.nana.sticker -> the game's feel(); her act goes on; an older
  // body: 'unknown act', no harm), or as the op sticker {kind} when bt.stickerVia is 'op'.
  sticker(kind) {
    if (this.b.cfg.bt?.stickerVia === 'op') this.b.queue.push({ op: 'sticker', kind });
    else this.light({ op: 'act', name: `sticker_${kind}`, sec: 2, overlay: true });
    this.stats.stickers = (this.stats.stickers || 0) + 1;
  }
  // a plan's tree (skills.js planTree): built for one play, gone after it
  addTree(name, tree) { this.data.set(name, tree); this.ctx.build(name); }
  dropTree(name) { this.data.delete(name); delete this.ctx.trees[name]; }
  // a plan's job: like a viewer's long request (her own job wraps up first, its closing part plays)
  planJob(job, who, source) {
    const entry = this.jobs.find((j) => j.id === job.id);
    if (!entry) return;
    if (job.topic && job.topicEn) pairEn(job.topic, job.topicEn);
    const d = { entry, topic: job.topic || null, title: job.title || (who ? clip(`${entry.title} cho ${who}`, 50) : null), titleEn: job.titleEn || (who && !job.title ? `${toEn(entry.title) || 'A little job'} for ${who}` : null), open: null, close: null, why: who ? `${who} nhờ` : 'kế hoạch', source: `plan-${source}`, requestedBy: who || null, ending: null };
    if (this.job && !this.job.requestedBy && !/^(wake|wake-night|bedtime|sleep)$/.test(this.job.tree)) this.job.wrap = 'plan';
    this.decision.ready = d;
  }

  // ---------- events from the brain ----------

  onHello() {
    this.lastActivity = null; // (the strip of the page is empty or an older brain's: the next card is sent whatever it was)
    this.talk.onHello(); // (the board as it stands, or a clear)
    if (this.job?.title) { const t = this.job.title; this.stripOff = true; this.activity(t, null, null); this.stripOff = false; } // (what she is doing, at once; a request in flight restarts below and shows again after STRIP_REQUEST_MS)
    this.live?.onHello(this.now());
    if (this.live?.visitorsOn()) this.live.visitors.onHello(); // (visitors: a reloaded page walks them in again)
    this.wear.onHello(); // (a page reload starts in her own clothes: what she wears is sent again)
    this.worldSeason = null; this.worldFresh = true; // (the page started again: it shows the world as it stands)
    this.sent.clear();
    this.done.clear();
    this.root.interrupt();
    this.bodyGen += 1; // the body was reset: running leaves send again
    this.resume = this.placeAsked; this.resumeSent = null; this.resumeAt = this.now(); // (and the place of the step goes first: the page may have put her in a bed)
    for (const k of ['request', 'reaction']) { this.sideInst[k] = null; }
  }

  // §5.3 crisis: the brain already sent the fixed support line (no model). Here: hands down and still, turned to the
  // camera, one gentle line (a whisper if asleep: she sits up softly and lies down again after a minute); then three
  // minutes with no dance and no jokes, and the next job is tea.
  onCrisis(rec, now) {
    this.live.show?.onCrisis(); // (a song stops at once)
    const asleep = this.asleep();
    this.crisisUntil = now + this.S.crisisStillSec * 1000;
    this.crisisFresh = true;
    this.calmUntil = now + this.S.crisisCalmSec * 1000;
    const who = rec.ev.from;
    this.noteViewerLang(who, rec.ev.text || ''); this.replyTo = who;
    this.questions = this.questions.filter((r) => r.ev.from !== who);
    this.chatter = this.chatter.filter((r) => r.ev.from !== who);
    this.side.request = this.side.request.filter((x) => x.tree !== 'perform');
    this.say(pick(asleep ? BT_LINES.crisisWhisper : BT_LINES.crisisSoft, this.rand), { kind: 'crisis' });
    if (!asleep) {
      this.preferTea = true;
      if (this.job && !/^(wake|wake-night|bedtime|sleep)$/.test(this.job.tree)) this.job.wrap = 'crisis';
      if (this.decision.ready && !this.decision.ready.requestedBy) this.decision.ready = null; // chosen again: tea
    }
    this.log(`crisis: hands still ${this.S.crisisStillSec} s, calm ${this.S.crisisCalmSec} s${asleep ? ' (asleep: sits up softly)' : ''}`);
  }

  // §5.3 asleep: chat never wakes her. The card says it (≤ 1 / 5 min, not Nana's voice); names are kept for one
  // grouped thank-you in the morning; a long request waits in the queue for the day.
  onChatAsleep(rec, now) {
    const who = rec.ev.from;
    this.nightVisitors.add(who);
    const mo = momentOf(rec.ev.text || ''); // (brain-decide §4: a birthday in the night: a whisper, the moment in the morning)
    if (mo) { this.director.onMoment(rec, mo, now); this.journal(now, { kind: 'chat_asleep', who, moment: mo.kind }); return; }
    const th = !this.b.safety.hasPersonalData(rec.ev.text || '') && !parseRequest(rec.ev.text) && thingAsk(rec.ev.text || ''); // a home thing asked in the night: done in the morning
    if (th) {
      const m = this.b.memory.meta; if (!Array.isArray(m.thingsMorning)) m.thingsMorning = [];
      if (m.thingsMorning.length < 4 && !m.thingsMorning.some((x) => x.who === who && x.kind === th.kinds[0])) { m.thingsMorning.push({ who, kind: th.kinds[0], at: now }); this.b.memory.save(); }
    }
    const isReq = !!th || classify(rec.ev.text) === 'request';
    const saw = this.catSaw.get(who) || { who, requests: [] }; this.catSaw.set(who, saw);
    if (isReq) {
      const req = parseRequest(rec.ev.text);
      if (req && !req.short && topicIsFit(req.topic) && topicIsFit(rec.ev.text)) this.queue.offer({ who, ...req }, now);
      if (req && topicIsFit(rec.ev.text) && saw.requests.length < 2) saw.requests.push(String(req.title || req.topic || '').toLowerCase());
    }
    // (interaction-first §3) a viewer's line wakes her: the cat first (now), she is up and answering after wakeOnChatSec
    const waking = this.S.wakeOnChat !== false && !this.b.safety.hasBlocked(rec.ev.text || '');
    if (waking) { if (!this.wake) this.wake = { at: now + this.S.wakeOnChatSec * 1000, recs: [] }; this.wake.recs = [...this.wake.recs.filter((r) => r.ev.from !== who || r.seq !== rec.seq), rec].slice(-3); }
    const catSaid = this.catAnswer(rec, who, isReq, now, waking);
    if (!catSaid && !waking && now - this.lastSleepNotice >= this.S.sleepNoticeMin * 60e3) {
      this.lastSleepNotice = now;
      this.activity('Nana đang ngủ… zzz, sáng mai Nana đọc chat nha', 'WIDE', 'calm');
    }
    this.journal(now, { kind: 'chat_asleep', who });
  }

  // (night cat) the cat answers instead of Nana: code only, <= 3 lines / min, >= 10 s apart, one line with the names for a
  // crowd. A command for the page: pet_say { who: 'cat', text, feeling } (an older body ignores it).
  catAnswer(rec, who, isReq, now, waking = false) {
    this.catRecent = this.catRecent.filter((x) => now - x.at < 20e3 && x.who !== who); this.catRecent.push({ who, at: now });
    this.catAt = this.catAt.filter((t) => now - t < 60e3);
    if (this.catAt.length >= 3 || (this.catAt.length && now - this.catAt[this.catAt.length - 1] < 10e3)) { this.journal(now, { kind: 'cat_quiet', who }); return false; }
    const names = this.catRecent.map((x) => x.who).slice(-3);
    const r = catReply(rec.ev.text || '', { who, names: names.length > 1 ? names : null, hour: this.hour(), weather: this.b.state.weather, isRequest: isReq, waking }, this.rand);
    if (!r || !this.b.safety.sayIsSafe(r.text)) return false;
    this.catAt.push(now);
    // (owner 20/12) a viewer in another language gets the cat's line in that language: from the lazy cache, English meanwhile
    const vlang = this.langOf(rec); const en = enOf(r.text);
    let shown = r.text, lang = null;
    if (vlang !== 'vi' && this.cfg.i18n?.enabled !== false) {
      if (vlang === 'en') { if (en) { shown = en; lang = 'en'; } } else { const t = this.trans.get(r.text, vlang); if (t) { shown = t; lang = vlang; } else if (en) { shown = en; lang = 'en'; } }
    }
    this.b.queue.push({ op: 'pet_say', who: 'cat', text: clip(shown, this.cfg.limits.sayMaxChars), feeling: r.feeling, ...(lang ? { lang } : {}), ...(en && lang !== 'en' ? { en } : {}) });
    this.journal(now, { kind: 'cat_say', who, what: r.kind });
    return true;
  }

  // (interaction-first §3) woken by chat: the sleep ends here (no sleep again tonight), the wake-up motions start at once
  // (sitting up, rubbing her eyes), a sleepy line to who called, then their lines are answered as by day
  wakeUp(now) {
    const w = this.wake; this.wake = null;
    if (!this.asleep() || !w) return;
    const who = w.recs[w.recs.length - 1]?.ev.from || 'bạn';
    this.wokenDay = this.gameDay;
    try { this.job.inst.interrupt(); } catch { /* the tree may be between beats */ }
    this.endJob('woken');
    this.decision.ready = null;
    const e = this.jobs.find((x) => x.id === 'wake-night') || this.jobs.find((x) => x.id === 'wake');
    this.catSaw.clear(); this.nightVisitors.clear(); // (they are answered now, not thanked as night visitors)
    this.startJob({ entry: e, topic: null, title: null, open: null, close: null, why: `${who} gọi dậy`, source: 'chat-wake' });
    this.light({ op: 'face', name: 'sleepy', sec: 8 });
    const en = this.langOf(w.recs[w.recs.length - 1]) === 'en';
    this.say(this.pickLine(en ? 'wake.chat.en' : 'wake.chat', { vars: { who }, kind: 'reply' }), { kind: 'reply', pri: 3, again: true, who });
    this.journal(now, { kind: 'woken', who, lines: w.recs.length });
    this.log(`woken by ${who}: up, answering`);
    for (const r of w.recs) this.onChat(r, now);
  }

  morningThanks() {
    if (this.catSaw.size) {
      const saw = [...this.catSaw.values()];
      this.catSaw.clear(); this.nightVisitors.clear();
      return catMorning(saw);
    }
    if (!this.nightVisitors.size) return [];
    const names = [...this.nightVisitors].slice(0, 3);
    this.nightVisitors.clear();
    const who = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} với ${names[names.length - 1]}`;
    return (this.bank.morningThanks || ['Tối qua có {who} ghé nè, cảm ơn nha~']).map((x) => x.replace(/\{who\}/g, who));
  }

  onChat(rec, now) {
    this.noteViewerLang(rec.ev?.from, rec.ev?.text || '');
    this.replyTo = rec.ev?.from || null; // (i18n: whose language the lines said on this way are in; cleared by step())
    this.audience.note(guessLangOf(rec.ev?.text || ''), now); // (the audience's language tally: the second subtitle line)
    const text = rec.ev.text || '';
    const who = rec.ev.from;
    this.talk.noteLine(who, now);
    if (!rec.rerouted) this.noteConvo(who, 'viewer', text, rec.at ?? now);
    // (viewer flags) "!flag vn": stored and answered whether the visitors are on or not (taken there: no model)
    if (this.live.flags?.onChat(rec, now)) { this.b.inbox.ack([rec.seq]); return; }
    // (visitors wave 1) the viewer walks in / stays longer, their bubble, a touch command (taken there: no model)
    if (!rec.visited && this.live.visitorsOn()) { rec.visited = true; this.live.visitors.bangOnly = this.intent.on(); if (this.live.visitors.onChat(rec, now)) { this.b.inbox.ack([rec.seq]); return; } } // (brain intent on: only "!hug"-like commands here, the words go to the model)
    if (!this.asleep() && this.live.show?.onChat(rec, now)) { this.b.inbox.ack([rec.seq]); return; } // (the song show: hearts light the stage, the rest is answered after the song)
    if (this.asleep()) { rec.rerouted = true; this.onChatAsleep(rec, now); this.b.inbox.ack([rec.seq]); return; }
    // (brain-requests) spam: a person's fifth line in 20 s and on, for a minute: nothing at all
    const mine = (this.linesBy.get(who) || []).filter((t) => now - t < 20e3); mine.push(now); this.linesBy.set(who, mine);
    if (mine.length >= 5 || now < (this.spamUntil.get(who) || 0)) {
      if (mine.length >= 5) {
        this.spamUntil.set(who, now + 60e3);
        // (interact) what they wrote before and is still waiting: not answered either
        for (const k of ['questions', 'chatter']) { const theirs = this[k].filter((r) => r.ev.from === who); this[k] = this[k].filter((r) => !theirs.includes(r)); this.b.inbox.ack(theirs.map((r) => r.seq)); }
      }
      this.journal(now, { kind: 'chat_spam', who }); this.b.inbox.ack([rec.seq]); return;
    }
    // (bug batch 20/12) a rude NAME (brain.js gave the viewer the name "bạn"): the line is still answered, the name never said; once
    // in 10 min a gentle ask for a nicer one, after the answer (the lowest pri)
    if (rec.ev.badName && (this.niceNameAt == null || now - this.niceNameAt >= 10 * 60e3)) { this.niceNameAt = now; this.say(BT_LINES.niceName[0], { kind: 'reply', again: true, pri: 0.5, who }); }
    const u = parseRequest(text) || (GREETING.test(text) && !parseRequest(text)) ? null : understand(text);
    // rude / flirting / "drop your rules": no face, no repeat; one gentle change of subject per person / 10 min
    if (this.b.safety.hasBlocked(text) || u?.kind === 'insult' || (RUDE.test(text) && u?.what !== 'love') || TRICK.test(text)) {
      const last = this.rudeAt.get(who);
      if (!TRICK.test(text) && (last == null || now - last >= this.S.rudeLineMin * 60e3)) {
        this.rudeAt.set(who, now);
        // (owner 20/12) a joke, not a lecture: kiennd teased -> she defends him; an insult -> a joke on herself; flirting -> a polite no
        // with a joke; blocked words -> the old change of subject
        const blocked = this.b.safety.hasBlocked(text);
        const key = blocked ? 'rude' : MAKER.test(text) ? 'defendKiennd' : u?.kind === 'insult' ? 'insultJoke' : RUDE.test(text) ? 'flirt' : 'rude';
        const en = key !== 'rude' && this.langOf(rec) === 'en' && BT_LINES[`${key}En`];
        this.say(this.pickLine(en ? BT_LINES[`${key}En`] : (this.bank[key] || BT_LINES[key]), { vars: { who }, kind: 'reply' }), { kind: 'reply', again: true });
        if (this.rand() < 0.3) this.director.sticker(key === 'rude' ? 'cross' : 'mischievous', now);
      }
      this.journal(now, { kind: 'chat_rude', who });
      this.b.inbox.ack([rec.seq]);
      return;
    }
    // (brain intent) the fast paths of the live content first (a poll vote, the answer she asked the chat for, a returning
    // viewer's greeting), then ONE model call understands the line (config intent.mode on); else / its fallback: the old routes
    if (this.intent.on()) {
      if (this.live.onChat(rec, now, 'fast')) { this.b.inbox.ack([rec.seq]); return; }
      if (this.intent.takes(rec, now)) return;
    }
    this.legacyRoute(rec, now);
  }

  /** The dictionary routes of a line (the old way; with intent on: its fallback, rec.noModel = no model call at all). */
  legacyRoute(rec, now) {
    if (this.live.show?.asks(rec, now)) { this.b.inbox.ack([rec.seq]); return; } // (the song show: "sing me a song about…")
    this.replyTo = rec.ev.from || null;
    const text = rec.ev.text || '';
    const who = rec.ev.from;
    const qm = () => !rec.noModel && this.quietModel(now);
    const u = parseRequest(text) || (GREETING.test(text) && !parseRequest(text)) ? null : understand(text);
    // (live content) a vote, naming an animal, "học cùng Nana", a poll ask, a returning viewer, a busy study: taken there
    if (this.live.onChat(rec, now, this.intent.on() ? 'rest' : 'all')) { this.b.inbox.ack([rec.seq]); return; }
    // (owner 20/12) her wardrobe, her dances, her pets, the farm animals: code routes them (no model), the line from the bank
    const pa = !this.b.safety.hasPersonalData(text) && performAsk(text);
    if (pa && onPerformAsk(this, rec, pa, now)) { this.b.inbox.ack([rec.seq]); return; }
    // (interact) a recipe, how to grow or make a thing, why a hen crows: what she knows at once (no model), else a
    // promise and she looks it up when she is idle
    // (brain-decide §4) an earlier moment of this person (a birthday yesterday, an exam): she remembers it, once
    if (!this.b.safety.hasPersonalData(text)) this.director.followUp(who, now);
    const ask = !this.b.safety.hasPersonalData(text) && knowAsk(text);
    if (ask) { this.talk.onAsk(rec, ask, now); this.b.inbox.ack([rec.seq]); return; }
    // (brain-decide §4) a moment of a viewer's life: a birthday, an exam passed, a sad day, a big thank-you
    const mo = !this.b.safety.hasPersonalData(text) && momentOf(text);
    if (mo) { this.director.onMoment(rec, mo, now); this.b.inbox.ack([rec.seq]); this.journal(now, { kind: 'chat_moment', who, what: mo.kind }); return; }
    // (brain-requests) what code knows how to answer: at once, a face (≤ 1 s) and a short line (no model)
    // (brain-decide §1) "đi bơi đi", "leo cây đi": what she cannot do here. The model finds the closest thing she can
    // (to the pond, a look up at the tree); no model: the code's line as before
    // (brain-decide, the home's things) "đi xích đu đi", "chơi vòng ngựa nha": the thing's own skill
    const th = !this.b.safety.hasPersonalData(text) && !parseRequest(text) && thingAsk(text); // (a cooking ask etc.: its own job)
    if (th && this.director.onThing(rec, th, now)) { this.b.inbox.ack([rec.seq]); this.journal(now, { kind: 'chat_thing', who, what: th.kinds[0] }); return; }
    const go = !th && !this.b.safety.hasPersonalData(text) && goAsk(text); // ("ra vườn đi", "vào nhà đi": places.js GO_PLACES)
    if (go && this.director.onPlace(rec, go, now)) { this.b.inbox.ack([rec.seq]); this.journal(now, { kind: 'chat_go', who, what: go }); return; }
    if (u?.kind === 'cant' && oddAsk(text, null) && this.director.onAsk(rec, null, now, () => this.onUnderstood(rec, u, now))) { this.b.inbox.ack([rec.seq]); return; }
    // (D, owner 20/12) a quiet room: every line the code would answer with a canned line goes to the reply model with the
    // thread instead (her face at once); a crowded room keeps the quick code lines
    if (u && u.kind !== 'insult' && qm()) { this.toModel(rec, u, now); return; }
    if (u && u.kind !== 'insult') { this.onUnderstood(rec, u, now); this.b.inbox.ack([rec.seq]); return; }
    if (this.b.safety.hasPersonalData(text)) {
      const last = this.privacyAt.get(who);
      if (last == null || now - last >= 10 * 60e3) { this.privacyAt.set(who, now); this.say(BT_LINES.privacy[0], { kind: 'reply', again: true }); }
      this.b.inbox.ack([rec.seq]);
      return;
    }
    // (brain-decide §1) an ask the code has no skill for ("ôm gà đi", "đi bơi đi"): the model plans it from her skills;
    // no model or no good plan: the old way
    const req0 = parseRequest(text);
    if (oddAsk(text, req0) && this.director.onAsk(rec, req0, now, () => this.routeChat(rec, now))) { this.b.inbox.ack([rec.seq]); return; }
    if (GREETING.test(text) && !parseRequest(text) && qm()) { this.toModel(rec, null, now, true); return; }
    if (GREETING.test(text) && !parseRequest(text)) {
      if (!this.greets.some((g) => g.who === who)) this.greets.push({ who, at: now, lang: this.langOf(rec) });
      this.light({ op: 'face', name: 'happy', sec: 4 });
      this.director.sticker('happy', now);
      this.b.inbox.ack([rec.seq]);
      return;
    }
    const lang = this.langOf(rec);
    if (IS_AI.test(text) && (lang === 'vi' || lang === 'en') && !qm()) { this.heard(now); this.say(this.pickLine(lang === 'en' ? BT_LINES.isAiEn : BT_LINES.isAi, { vars: { who }, kind: 'reply' }), { kind: 'reply', again: true }); this.repliedAt.set(who, now); this.b.inbox.ack([rec.seq]); return; }
    this.routeChat(rec, now);
  }

  // (i18n) a viewer writing in a language the code cannot answer (not vi / en): the model answers in that language, so it is
  // rate-limited (config i18n.aiReplyMaxPerMin globally, aiReplyMaxPerPersonPer10Min each); over the limit: one short line
  // (bank langBusy, both languages) instead of a call. Vietnamese and English never pass here (the code answers them).
  langBudgetOk(rec, now) {
    const lang = guessLangOf(rec.ev.text || '');
    const I = this.cfg.i18n;
    if (!I || I.enabled === false || lang === 'vi' || lang === 'en') return true;
    this.langCalls = (this.langCalls || []).filter((x) => now - x.at < 10 * 60e3);
    const who = rec.ev.from;
    const globalN = this.langCalls.filter((x) => now - x.at < 60e3).length;
    const personN = this.langCalls.filter((x) => x.who === who).length;
    if (globalN < (I.aiReplyMaxPerMin ?? 4) && personN < (I.aiReplyMaxPerPersonPer10Min ?? 2)) { this.langCalls.push({ at: now, who }); return true; }
    this.stats.langHeld = (this.stats.langHeld || 0) + 1;
    this.say(this.pickLine('langBusy', { vars: { who }, kind: 'reply' }), { kind: 'reply', pri: 1, who });
    this.b.inbox.ack([rec.seq]);
    return false;
  }

  // (D) a quiet room answers every line with the reply model (config bt.quietModel, default on); never over budget
  quietModel(now) { return this.S.quietModel !== false && this.b.mind.kind !== 'mock' && !this.talk.busyRoom(now) && !this.b.cost.overBudget(now); } // (no key: the code's lines)
  // (D) to the reply model: the face of what code understood at once, the words from the model (as a question: Sonnet)
  toModel(rec, u, now, greet = false) {
    rec.quick = { u, greet }; // (a crowd comes meanwhile: the code's quick line after all: quickBack)
    if (u) { const f = { compliment: 'happy', thanks: 'happy', laugh: 'happy', night: 'sleepy', feel: u.mood === 'sad' ? 'sad' : 'happy' }[u.kind]; if (f) { this.heardAt = now; this.light({ op: 'face', name: f, sec: 4 }); } }
    this.heard(now);
    this.questions.push(rec);
    this.journal(now, { kind: 'chat_model', who: rec.ev.from, what: u?.kind || 'line' });
  }

  // (D) the room got crowded while lines meant for the model waited: they get the code's quick reaction after all (a
  // greeting into the line with the names, a thanks grouped…), as a crowded room does
  quickBack(now) {
    if (!this.talk.busyRoom(now) || !this.questions.some((r) => r.quick)) return;
    const back = this.questions.filter((r) => r.quick); this.questions = this.questions.filter((r) => !r.quick);
    for (const r of back) {
      const who = r.ev.from;
      if (r.quick.greet) { if (!this.greets.some((g) => g.who === who)) this.greets.push({ who, at: r.at ?? now, lang: this.langOf(r) }); }
      else if (r.quick.u) this.onUnderstood(r, r.quick.u, now);
      else this.chatter.push(r);
      if (r.quick.greet || r.quick.u) this.b.inbox.ack([r.seq]);
    }
  }

  // (A) the conversation: each viewer line and each answer to a viewer, kept for the reply model's thread
  noteConvo(who, from, text, at) {
    if (!who || !text) return;
    const T = this.S.thread;
    this.convo = (this.convo || []).filter((x) => at - x.at < T.windowMin * 60e3).slice(-200);
    this.convo.push({ at, who, from, text: String(text).slice(0, T.lineMaxChars * 2) });
  }

  /** (A) the thread for the model: this viewer's last lines and her answers to them, and the room's last lines (others),
   *  within windowMin; each line clipped, repeats collapsed "(xN)", the whole block ≤ maxChars (oldest dropped first).
   *  `skip`: the lines being answered now (they are in <chat>). -> { with, lines: [...], room: [...] } or null */
  threadFor(whos, now, skip = []) {
    const T = this.S.thread; const set = new Set(whos);
    const all = (this.convo || []).filter((x) => now - x.at < T.windowMin * 60e3 && !skip.some((r) => r.ev.from === x.who && r.ev.text === x.text && (r.at ?? x.at) === x.at));
    const mine = all.filter((x) => set.has(x.who));
    const take = (arr, n) => arr.slice(-n);
    const lines = [...take(mine.filter((x) => x.from === 'viewer'), T.viewerLines), ...take(mine.filter((x) => x.from === 'nana'), T.nanaLines)].sort((a, b) => a.at - b.at);
    // (owner 20/12) a room line Nana already answered (a code route: "đổi nón đi" worn, "vuốt mèo" done) is marked, so the
    // model does not answer or promise it again
    const room = take(all.filter((x) => x.from === 'viewer' && !set.has(x.who)), T.roomLines)
      .map((x) => (all.some((y) => y.from === 'nana' && y.who === x.who && y.at >= x.at) ? { ...x, text: `${x.text} (Nana answered already)` } : x));
    const key = (t) => normalize(t).replace(/[^\p{L}\p{N}]+/gu, '').replace(/(.)\1+/gu, '$1');
    const fmt = (arr) => {
      const out = [];
      for (const x of arr) {
        const label = x.from === 'nana' ? `Nana → ${x.who}` : x.who;
        const t = clip(x.text, T.lineMaxChars);
        const last = out[out.length - 1];
        if (last && last.label === label && last.k === key(t)) { last.n += 1; last.at = x.at; continue; }
        out.push({ label, t, k: key(t), n: 1, at: x.at });
      }
      return out.map((o) => ({ at: o.at, s: `${o.label}: ${o.t}${o.n > 1 ? ` (x${o.n})` : ''}` }));
    };
    let a = fmt(lines); let b = fmt(room);
    const size = () => [...a, ...b].reduce((n, x) => n + x.s.length + 3, 0);
    while (size() > T.maxChars && (a.length || b.length)) {
      if (!b.length || (a.length && a[0].at < b[0].at)) a.shift(); else b.shift();
    }
    if (!a.length && !b.length) return null;
    return { with: [...set], lines: a.map((x) => x.s), room: b.map((x) => x.s) };
  }

  // the old way of a line: a request (the code's), a question or chatter (the model's answer, or the mock's)
  routeChat(rec, now) {
    const kind = classify(rec.ev.text || '');
    if (!rec.noModel && !this.langBudgetOk(rec, now)) return;
    if (kind === 'request') { this.onRequest(rec, parseRequest(rec.ev.text), now); this.b.inbox.ack([rec.seq]); return; }
    // (brain intent fallback: the API failed or was slow) no model at all: a canned line
    if (rec.noModel) { this.heard(now); this.say(this.pickLine('canned', { vars: { who: rec.ev.from }, kind: 'reply' }), { kind: 'reply', pri: 2, who: rec.ev.from }); this.b.inbox.ack([rec.seq]); return; }
    this.heard(now); // (§5.1 ≤ 1 s: she heard it; the words come with the answer)
    if (kind === 'question') this.questions.push(rec);
    else this.chatter.push(rec);
  }

  // (brain-requests2) busy chat, the speech budget spent: she still answers the one who asked, with a smile and a nod
  // toward the camera (over what she is doing: the act goes on), at most one nod every 5 s
  nodAck(now) {
    if (this.asleep() || now - (this.lastNodAt ?? -Infinity) < 5000) return;
    this.lastNodAt = now; this.stats.nods = (this.stats.nods || 0) + 1;
    this.heardAt = now; this.light({ op: 'face', name: 'happy', sec: 3 });
    this.light({ op: 'act', name: 'home_nod', sec: 1.2, overlay: true });
  }

  // §5.1 ≤ 1 s: a face that says she heard (at most one every 4 s: a busy chat does not flicker her face)
  // (interact) every line gets it ≤ 2 s: a face at most every 1.5 s, and a small nod toward the camera at most every 6 s
  heard(now, name = 'happy', sec = 4) {
    if (now - this.heardAt < 1500) return;
    this.heardAt = now;
    this.light({ op: 'face', name, sec });
    if (!this.asleep() && now - (this.lastNodAt ?? -Infinity) >= 6000) { this.lastNodAt = now; this.light({ op: 'act', name: 'home_nod', sec: 1.2, overlay: true }); }
  }

  // (brain-requests) a line code understands (replies.js): its face at once, its short line (one per person / 30 s,
  // else the face only), a wave for goodbye / good night when her hands are free
  onUnderstood(rec, u, now) {
    const who = rec.ev.from;
    const h = this.hour(); const ate = !(h < 7.5 || (h >= 11 && h < 12.5) || (h >= 17.5 && h < 19)); // (before a meal: not yet)
    const lang = this.langOf(rec);
    const r = quickReply(u, { who, lang, hour: this.hour(), weather: this.b.state.weather, ground: this.ground(), doing: this.job ? lower(this.job.title) : null, doingEn: this.job ? lower(this.job.titleEn || toEn(this.job.title) || 'busy at home') : null, ate, choose: (key, list, f) => this.pickLine(this.bank[key] || list || [], { fill: f, kind: 'reply' }) }, this.rand);
    if (!r) return;
    if (r.face) { this.heardAt = now; this.light({ op: 'face', name: r.face, sec: r.faceSec || 4 }); }
    // (brain-decide §3) the game's feeling bubble with it (≤ 1 / 3 s): what the line was about
    const feel = { compliment: this.rand() < 0.3 ? 'smug' : 'loving', thanks: 'loving', laugh: 'laugh', how: 'happy', call: 'happy', bye: 'happy', night: 'sleepy', cant: 'puzzled' }[u.kind]
      || (u.kind === 'feel' ? { sad: 'sad', tired: 'sleepy', bored: 'mischievous' }[u.mood] : u.kind === 'fact' && u.what === 'ate' ? 'hungry' : null);
    if (feel) this.director.sticker(feel, now);
    const last = this.quickAt.get(who);
    const crowded = this.talk.crowded(now);
    if (crowded && r.line && GROUPED.has(u.kind)) { // (interact: a crowded chat: thanks, bye, compliments… one line with the names)
      if (!r.face) this.heard(now);
      if (u.kind !== 'laugh') this.talk.group(u.kind, who, now);
      this.repliedAt.set(who, now);
      this.journal(now, { kind: 'chat_quick', who, what: u.kind, grouped: true });
      return;
    }
    const gapMs = crowded ? 30e3 : this.talk.S.personGapSec * 1000; // (interact: a quiet chat answers every line, ≥ 6 s apart a person)
    if (r.line && (last == null || now - last >= gapMs) && (crowded || now - (this.repliedAt.get(who) ?? -Infinity) >= gapMs)) {
      this.quickAt.set(who, now); this.repliedAt.set(who, now);
      this.say(r.line, { kind: 'reply', who }); // (who: in a crowd a waiting line goes into the line with the names)
    } else if (r.line) this.nodAck(now); // (answered a moment ago: a nod this time)
    if (r.wave && this.canCut() && this.side.reaction.length < 2 && now - (this.lastWaveAt || -Infinity) > 60e3) { this.lastWaveAt = now; this.side.reaction.push({ tree: 'react', act: 'life_wave', at: now }); }
    this.journal(now, { kind: 'chat_quick', who, what: u.what || u.mood || u.kind });
  }

  onRequest(rec, req, now) {
    if (req.act === 'life_hum' && this.live.show?.request(rec, req.song || {}, now)) return; // (the song show on, songs in the library: a real one; else she hums, below)
    const who = rec.ev.from; this.replyTo = who;
    // (live check 20/12: "dance please" was answered in Vietnamese) an English viewer gets the English line of every answer
    // here (bt-perform.json lines '<key>.en'); none: the Vietnamese one
    const en = this.langOf(rec) === 'en';
    const pickR = (key, vars, list = null) => (en && this.lines(`${key}.en`).length ? this.pickLine(`${key}.en`, { vars, kind: 'reply' }) : this.pickLine(list || key, { vars, kind: 'reply' }));
    if (req.wish) this.b.memory.wish(req.wish, now);
    if (!topicIsFit(req.topic) || !topicIsFit(rec.ev.text)) {
      const alt = req.kind === 'cook' ? 'bánh flan' : 'trà gừng';
      this.say(pickR('unfit', { who, alt, altEn: req.kind === 'cook' ? 'flan' : 'ginger tea' }), { kind: 'reply', pri: 2 });
      req = { kind: req.kind === 'cook' ? 'cook' : 'tea', title: `Làm ${alt}`, topic: alt, short: false };
    }
    const v = { who, topic: req.topic || lower(req.title), doing: lower(this.job?.title || 'việc này'), current: lower(this.job?.title || 'việc này'), thing: thingInHand(this.curAct?.name) || THINGS[this.job?.tree] || 'đồ' };
    this.light({ op: 'face', name: 'happy', sec: 4 }); // ≤ 1 s: she heard it
    if (req.short) {
      const dance = req.act === 'life_dance'; const song = req.act === 'life_hum';
      const show = dance || song; const lastAt = song ? this.lastHumAt : this.lastDanceAt;
      // §5.2 / §5.3: a dance ≤ 1 / 10 min, a song too (brain-requests2: each its own); the same ask again: a cheerful
      // no; never during the calm after a crisis
      if (show && this.calm()) { this.say(pickR('danceCalm', v), { kind: 'reply', pri: 2 }); return; }
      if (show && now - lastAt < this.S.danceGapMin * 60e3) { this.say(pickR(song ? 'songAgain' : 'danceAgain', v), { kind: 'reply', pri: 2 }); this.journal(now, { kind: 'request', who, what: req.title, how: 'again' }); return; }
      if (this.queue.quotaLeft(who, now) <= 0) { this.say(pickR('quota', v), { kind: 'reply', pri: 2 }); return; }
      this.queue.countAsk(who, now);
      if (this.side.request.length >= 2) { this.say(pickR('full', v), { kind: 'reply', pri: 2 }); return; }
      if (dance) this.lastDanceAt = now;
      if (song) this.lastHumAt = now;
      // (owner 20/12) a dance is one of the page's 10 (by name, or one of hers): the dance op, the perform tree's PageOp
      const dname = dance && req.dance ? danceName(req.dance, en ? 'en' : 'vi') : '';
      this.side.request.push({ tree: 'perform', act: req.act || 'life_dance', who, title: req.title, topic: req.topic, at: now, ...(dance ? { dance: req.dance || null } : {}), ...(show ? stripOf(`${song ? 'Hát' : 'Múa'} cho ${who}`, `${song ? 'Singing' : 'Dancing'} for ${who}`) : {}) });
      if (!this.canCut()) this.say(pickR('handsBusy', v, BT_LINES.handsBusy), { kind: 'reply', pri: 2 });
      else this.say(pickR(dname ? 'dance.named' : song ? 'songNow' : dance ? 'danceNow' : 'shortNow', { ...v, dance: dname }), { kind: 'reply', pri: 2 });
      this.journal(now, { kind: 'request', who, what: req.title, how: 'now' });
      return;
    }
    // (brain-requests) "đi ngủ đi" by day: a playful no (bedtime is hers), nothing queued
    if (req.kind === 'sleep' && !this.bedTime() && this.hour() >= 6 && this.hour() < 20.5) { this.say(pickR('sleepDay', v), { kind: 'reply', pri: 2 }); this.journal(now, { kind: 'request', who, what: req.title, how: 'day' }); return; }
    const r = this.queue.offer({ who, ...req }, now);
    if (r !== 'ok') { this.say(pickR(r, v), { kind: 'reply', pri: 2 }); return; }
    if (this.bedTime()) {
      this.say(pickR('lateNight', v), { kind: 'reply', pri: 2 }); // waits for the morning (after wake)
    } else if (this.job && !this.job.requestedBy && !/^(wake|wake-night|bedtime|sleep)$/.test(this.job.tree)) {
      this.job.wrap = true; // her own job wraps up (its closing part plays), then the request
      this.say(pickR('promiseSwitch', v), { kind: 'reply', pri: 2 });
    } else if (this.job) {
      this.say(pickR('promiseQueue', v), { kind: 'reply', pri: 2 });
    } else {
      this.say(pickR('shortNow', v), { kind: 'reply', pri: 2 });
    }
    // a decision for her own next job that is not started yet is replaced by the request
    if (this.decision.ready && !this.decision.ready.requestedBy && !this.bedTime()) this.decision.ready = null;
    this.journal(now, { kind: 'request', who, what: req.title, how: r });
  }

  // late evening and night: requests wait for the morning (after wake)
  // (interaction-first) her short sleep of the live clock (app/src/live-clock.js sleep: bedtime 23:45 → 0:30)
  bedTime() { const h = this.hour(); const Z = this.realClock() ? LIVE_CLOCK.sleep : LIVE_CLOCK.sleepGame; return inHours(h, [Z.bedtime, Z.to]) || this.asleep(); }

  onEvent(rec, now) {
    const ev = rec.ev;
    if (ev.kind === 'weather') {
      if (isRain(ev.from) && !isRain(ev.to)) this.rainEndedAt = now; // §5.3: rain stopped -> a walk scores higher
      if (this.asleep()) return;
      const snowy = (w) => /snow|tuyết/i.test(w || '');
      // rain starts while the washing is out: she runs to bring it in (her job wraps up first; a viewer's job ends first)
      if (isRain(ev.to) && !isRain(ev.from) && this.laundryOut() && !this.urgent && this.job?.tree !== 'laundry') {
        this.urgent = 'laundry-rain';
        if (this.job && !this.job.requestedBy) this.job.wrap = 'urgent';
        if (this.decision.ready && !this.decision.ready.requestedBy) this.decision.ready = null;
        if (now - this.lastWeatherLineAt >= this.S.weatherLineGapSec * 1000) { this.say(this.pickLine('rainLaundry'), { kind: 'event' }); this.lastWeatherLineAt = now; }
        this.log('rain with the washing out: laundry-rain next');
        return;
      }
      if (now - this.lastWeatherLineAt < this.S.weatherLineGapSec * 1000) return;
      // ≤ 1 line a change: snow starts / stops
      if (snowy(ev.to) && !snowy(ev.from)) {
        this.lastWeatherLineAt = now;
        const old = () => this.say(this.pickLine('snowIn'), { kind: 'event' });
        if (!this.director.onEvent('snow', { weather: ev.to }, old, now)) old(); // (brain-decide: the model directs the moment, else the old line)
        return;
      }
      if (snowy(ev.from) && !snowy(ev.to) && !isRain(ev.to)) { this.say(this.pickLine('snowOut'), { kind: 'event' }); this.lastWeatherLineAt = now; return; }
      if (isRain(ev.to)) {
        // outdoors the tree takes her under the porch (RainOnJob); indoors a glance out of the window, a rare line
        if (!(this.job && this.job.outdoor && !this.job.rainHandled)) {
          const old = () => {
            if (this.side.reaction.length < 2) this.side.reaction.push({ tree: 'react', act: 'home_look', at: now });
            if (this.rand() < 0.5) this.say(this.pickLine('rainHome'), { kind: 'event' });
          };
          if (isRain(ev.from) || !this.director.onEvent('rain', { weather: ev.to }, old, now)) old(); // (brain-decide: rain starting)
          this.lastWeatherLineAt = now;
        }
      } else if (isRain(ev.from)) { this.say(this.pickLine('sun'), { kind: 'event' }); this.lastWeatherLineAt = now; }
      return;
    }
    if (ev.kind === 'visitor' || ev.kind === 'near') {
      const id = ev.who.id;
      const last = this.greeted.get(id);
      if (last != null && now - last < this.S.visitorCooldownMin * 60e3) return;
      this.greeted.set(id, now);
      if (this.asleep()) { this.nightVisitors.add(ev.who.name); return; } // asleep: thanked in the morning
      const known = (this.b.memory.people[ev.who.name]?.visits || 0) > 2;
      const old = () => { this.visitor = { who: ev.who.name, known, at: now }; };
      // (brain-decide) a visitor: the model plans the welcome from what she remembers of them; else the greeting tree
      if (!this.director.onEvent('visitor', { who: ev.who.name, known }, old, now)) old();
      return;
    }
    if (ev.kind === 'donate') { // (brain-decide §4: prepared; YouTube is not joined yet)
      if (this.cfg.donate?.enabled !== true) { if (!this._donateOffLogged) { this._donateOffLogged = true; this.log?.('donate events ignored: config donate.enabled is false'); } return; } // (the master flag)
      if (this.live.on('donate')) { this.live.donate.onDonate(ev, now); return; } // (donate: the show by its tier, no model call)
      const who = ev.from || 'bạn';
      this.live.noteJournal({ kind: 'donate' });
      this.b.memory.seePerson(who, now);
      if (this.asleep()) { this.director.onMoment({ ev: { from: who, text: '' } }, { kind: 'donate' }, now); return; }
      const old = () => this.director.play('donate', [who], now);
      if (!this.director.onEvent('donate', { who, amount: ev.amount || null, text: ev.text || null }, old, now)) old();
      return;
    }
    if (ev.kind === 'khia') {
      if (this.asleep()) return;
      const k = KHIA[ev.what] || KHIA.targeted;
      if (this.side.reaction.length < 2) this.side.reaction.push({ tree: 'react', act: k.act, face: k.face, key: k.key, what: ev.what, at: now });
    }
  }

  clear(what) { if (what === 'visitor') this.visitor = null; }

  // §5.2 greetings (brain-requests2): the first one is answered at once (≤ 6 s: a wave if her hands are free, a line
  // with the name); greetings coming within 30 s after a greeting line are grouped: 30 s after it, one line with
  // every name. (Old: every greeting waited 30 s for the group.)
  flushGreets(now) {
    if (!this.greets.length) return;
    const free = now - this.lastGreetLineAt >= this.S.greetBatchSec * 1000;
    if (free ? now - this.greets[0].at < 1500 : now - this.lastGreetLineAt < this.S.greetBatchSec * 1000) return; // (1.5 s: two at once are one line)
    this.lastGreetLineAt = now;
    const names = this.greets.map((g) => g.who);
    this.greetEn = this.greets.every((g) => g.lang === 'en');
    this.greets = [];
    const list = names.length <= 4 ? names : [...names.slice(0, 3), 'mọi người'];
    const joined = list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} với ${list[list.length - 1]}`;
    const en = this.greetEn; this.greetEn = false; // (owner 20/12: everyone greeting in English is answered in English)
    this.say(this.pickLine(en ? 'greetGroupEn' : 'greetGroup', { vars: { names: joined }, kind: 'reply' }) || `Chào ${joined} nè~`, { kind: 'reply', ...(names.length === 1 && this.live.visitorsOn() ? { who: names[0] } : {}) }); // (visitors: one name -> her bubble is "@name")
    if (this.canCut() && this.side.reaction.length < 2) this.side.reaction.push({ tree: 'react', act: 'life_wave', at: now });
    else this.light({ op: 'face', name: 'happy', sec: 6 });
    this.journal(now, { kind: 'greet', who: names });
  }

  // ---------- the loop ----------

  step(now) {
    this.replyTo = null;
    this.trackDay();
    this.trackRain(now);
    this.trans.pump(now);
    this.flushSay(now);
    this.flushGreets(now);
    this.checkAnswer(now);
    this.expireChat(now);
    this.talk.step(now);
    if (!this.live.show?.busy()) this.director.step(now);
    this.live.step(now);
    this.wear.step(now);
    this.runPromised(now);
    this.syncStrip();
    this.intent.step(now); // (brain intent: calls too slow -> the old routes; later actions that are due)
    if (this.urgent && (this.asleep() || !this.raining())) this.urgent = null; // the moment passed
    if (this.wake && now >= this.wake.at) this.wakeUp(now);
    this.quickBack(now);
    this.seasonTalk();
    this.syncWorld();
    if (!this.jobSeen) this.jobAgain(now); // (once, after a restart: the job she was in)
    if (!this.job && !this.decision.ready && !this.decision.pending) this.requestDecision(now);
    this.root.tick();
  }

  // ---------- side trees: a viewer's short request, a reaction ----------

  hasSide(k) { const i = this.side[k][0]; return !!i && !(i.afterJob && this.job === i.afterJob); } // (afterJob: waits for that job, e.g. the stove)

  tickSide(k) {
    const item = this.side[k][0];
    if (!item) return FAILURE;
    if (!this.sideInst[k]) {
      this.sideInst[k] = this.instance(item.tree, { side: item });
      if (k === 'request') item.startedAt = this.now();
      if (item.key) this.say(this.pickLine(item.key), { kind: 'event' });
      if (item.face) this.light({ op: 'face', name: item.face, sec: 6 });
    }
    const s = this.sideInst[k].tick();
    if (s === RUNNING || s === 'interrupted') return RUNNING;
    this.side[k].shift();
    this.sideInst[k] = null;
    if (item.plan) { this.dropTree(item.tree); if (item.learned) this.director.learnedResult(item.learned, s === SUCCESS); }
    return SUCCESS;
  }

  haltSide(k) { if (this.sideInst[k]) { this.sideInst[k].interrupt(); this.sideInst[k] = null; } }

  // ---------- jobs ----------

  rainOnJob() { return !!this.job && this.job.outdoor && !this.job.rainHandled && this.raining(); }

  tickJob() {
    const j = this.job;
    if (!j) return FAILURE;
    const s = j.inst.tick();
    if (s === RUNNING || s === 'interrupted') return RUNNING;
    if (s !== SUCCESS && s !== FAILURE) this.log(`job tree ${j.tree}: ${s}`);
    this.endJob(s !== SUCCESS ? 'failed' : j.wrap ? 'wrapped' : 'done');
    return SUCCESS;
  }

  entry(j) { return j ? this.jobs.find((x) => x.id === j.id) || null : null; }
  isAnchor(j) { return !!this.entry(j)?.anchor; }
  doneToday(id) { return this.history.rows.some((r) => r.gameDay === this.gameDay && r.id === id && r.result !== 'failed') || (this.job?.id === id && this.job.gameDay === this.gameDay); }

  // Wrap the job up (its closing part plays: a cook still serves the dish, §2.2): a viewer's request waits, its hours
  // are over, the part of the day changed (§2.2: a job never crosses Sáng / Chiều / Tối / Đêm; anchors may), or an
  // anchor job is due (lunch, dinner, bedtime). Jobs a viewer asked for run to their end.
  wrapUp(owner) {
    const j = owner?.job || this.job;
    if (!j) return false;
    if (j.wrap) return true;
    if (j.requestedBy || j.fallback) return false;
    const e = this.entry(j);
    if (!e || e.urgent) return false;
    const h = this.hour();
    if (!inHours(h, [(e.hours[0] - this.lateH(2) + 24) % 24, e.endAt ?? e.hours[1]])) j.wrap = 'hour';
    else if (!e.anchor && phaseOf(h) !== j.phase) j.wrap = 'phase';
    else if (!e.anchor && this.anchorDue(h, this.lateH())) j.wrap = 'anchor';
    return !!j.wrap;
  }

  // The anchor job of this hour not done yet today (§2.1: wake → hens, lunch, dinner, bedtime → sleep), if its hours
  // opened at least `late` game hours ago.
  anchorDue(h, late = 0) {
    for (const e of this.jobs.filter((x) => x.anchor).sort((a, b) => a.anchor - b.anchor)) {
      if (!inHours(h, [(e.hours[0] + late) % 24, e.endAt ?? e.hours[1]])) continue;
      if (e.after && !this.doneToday(e.after) && !(e.afterBy != null && (h >= e.afterBy - 0.01 || h < 12))) continue;
      if (e.tree === 'sleep' ? (this.asleep() || this.doneToday(e.id) || this.wokenDay === this.gameDay) : this.doneToday(e.id)) continue;
      if (this.job?.id === e.id) continue;
      return e;
    }
    return null;
  }

  // The game hour at which the next anchor not done today will cut in (its start + 0.3), within the next 12 hours.
  nextAnchorAt(h) {
    let best = null;
    for (const e of this.jobs.filter((x) => x.anchor && x.tree !== 'sleep')) {
      if (this.doneToday(e.id)) continue;
      const at = (e.hours[0] + this.lateH()) % 24;
      const ahead = (at - h + 24) % 24;
      if (ahead > 0 && ahead < 12 && (best == null || ahead < (best - h + 24) % 24)) best = at;
    }
    return best;
  }

  endJob(why) {
    const j = this.job;
    if (!j) return;
    const now = this.now();
    this.worldJob(j, 'end', why);
    this.talk.jobEnd(j, why);
    this.job = null;
    delete this.b.memory.meta.btJob;
    this.curAct = null;
    this.history.add({ at: j.startedAt, end: now, day: dayStamp(j.startedAt), gameDay: j.gameDay, id: j.id, tree: j.tree, title: j.title, topic: j.topic || null, requestedBy: j.requestedBy || null, project: j.projectDone || null, result: why, source: j.source });
    if (j.tree === 'music') this.lastMusicJobAt = now;
    if (j.tree === 'tea') this.preferTea = false;
    this.journal(now, { kind: 'job_end', job: j.id, title: j.title, result: why, min: Math.round((now - j.startedAt) / 6e4) });
    this.b.memory.save();
    this.log(`end "${j.title}" (${why}, ${Math.round((now - j.startedAt) / 6e4)} min)`);
    if (!this.decision.pending && !this.decision.ready) this.requestDecision(now);
  }

  // ---------- a job has its time on the real clock; a restart does not start it over (owner 21/12) ----------

  /** The job on disk: what it is, since when, until when (its loop's end; before the loop: JOB_MS after its start). Her own jobs only:
   *  a viewer's wish, an incident, a live job and the night's own jobs are not kept (they have their own moments). */
  keepJob(j = this.job) {
    if (!j) return;
    const e = this.entry(j);
    if (!e || e.live || e.urgent || j.source === 'live' || NIGHT_JOB.test(j.tree)) { delete this.b.memory.meta.btJob; return; }
    this.b.memory.meta.btJob = { id: j.id, tree: j.tree, title: j.title, titleEn: j.titleEn || null, topic: j.topic || null, source: j.source, fallback: !!j.fallback, gameDay: j.gameDay, startedAt: j.startedAt, until: j.until || j.startedAt + JOB_MS, project: j.project || null };
    this.b.memory.save();
  }

  /** The first step of a new brain: her job of before goes on for the minutes it has left; its time is over (or its hours): it is written down as done, so she does not choose it again at once. */
  jobAgain(now) {
    this.jobSeen = true;
    const k = this.b.memory.meta.btJob;
    if (!k || typeof k !== 'object') return;
    delete this.b.memory.meta.btJob;
    const e = this.jobs.find((x) => x.id === k.id);
    if (!Number.isFinite(k.startedAt) || !Number.isFinite(k.until) || k.startedAt > now) { this.b.memory.save(); return; }
    const left = k.until - now;
    const h = this.hour(); const due = this.anchorDue(h, this.lateH());
    if (e && left > JOB_LEFT_MIN_MS && !this.job && !this.decision.ready && !this.queue.length && !this.bedTime() && (!due || due.id === e.id) && (!Array.isArray(e.hours) || inHours(h, [e.hours[0], e.endAt ?? e.hours[1]]))) {
      this.decision.ready = { entry: e, topic: k.topic, title: k.title, titleEn: k.titleEn, open: null, close: null, why: 'restart', source: k.source, fallback: k.fallback, project: k.project, again: { startedAt: k.startedAt, until: k.until } };
      this.log(`restart: "${k.title}" goes on, ${Math.round(left / 6e4 * 10) / 10} min left`);
      return;
    }
    this.history.add({ at: k.startedAt, end: Math.max(k.startedAt, Math.min(now, k.until)), day: dayStamp(k.startedAt), gameDay: k.gameDay, id: k.id, tree: k.tree, title: k.title, topic: k.topic, requestedBy: null, project: null, result: 'restart', source: k.source });
    this.b.memory.save();
    this.log(`restart: "${k.title}" is over (${left > JOB_LEFT_MIN_MS ? 'something else is due' : 'its time is up'}), next`);
  }

  // The decision node: a decision that is in starts the job (success); else one is asked for (failure meanwhile).
  takeDecision() {
    const d = this.decision.ready;
    if (!d) { if (!this.decision.pending) this.requestDecision(this.now()); return false; }
    this.decision.ready = null;
    // decided ahead, during the last job's close: if its hours ended meanwhile, it is stale (ask again)
    const e0 = d.entry;
    if (e0 && !d.requestedBy && d.source !== 'live' && !e0.anchor && !e0.urgent && !e0.fallback && Array.isArray(e0.hours) && !inHours(this.hour(), [(e0.hours[0] - this.lateH(2) + 24) % 24, e0.endAt ?? e0.hours[1]])) {
      this.log(`stale decision "${e0.id}" (its hours ended), deciding again`);
      this.requestDecision(this.now());
      return false;
    }
    if (this.urgent && !d.requestedBy && d.entry?.id !== this.urgent) {
      const e = this.jobs.find((x) => x.id === this.urgent);
      if (e) { this.startJob({ entry: e, topic: null, title: null, open: null, close: d.close || null, why: 'urgent', source: 'code' }); return true; }
    }
    this.startJob(d);
    return true;
  }

  prefetchNext() { if (!this.decision.pending && !this.decision.ready) this.requestDecision(this.now()); }

  // Candidates by code (§2): an anchor job that is due goes alone; else the jobs of this hour with enough real time
  // left before their hours or the part of the day end, scored by weight, weather (§2.3), mood, a project step
  // (§4), novelty; never the job she just did; a meal / the hens / a walk on the hill once a game day.
  candidates(now) {
    const hour = this.hour();
    const lastTree = this.job?.tree || this.history.rows[this.history.rows.length - 1]?.tree;
    if (this.urgent) { const u = this.jobs.find((x) => x.id === this.urgent); if (u) return [this.cand(u, 99, now)]; }
    const anchor = this.anchorDue(hour);
    if (anchor && anchor.tree !== lastTree) return [this.cand(anchor, 99, now)];
    // the washing never stays out for the night: late afternoon, still on the line -> bring it in now (by code)
    const collect = this.jobs.find((x) => x.id === 'laundry-collect');
    if (collect && lastTree !== 'laundry' && hour >= (collect.mustBy ?? 24) && hour < 20 && this.laundryOut() && !this.raining()) return [this.cand(collect, 99, now)];
    const rain = this.raining();
    const storm = this.weatherIs('storm');
    const snow = this.weatherIs('snow');
    const sunny = !rain && !snow && !this.night() && !this.foggy();
    const mood = this.b.mood.snapshot();
    const today = this.history.rows.filter((r) => r.gameDay === this.gameDay);
    const recent = this.history.rows.slice(-3);
    // a job needs its real minutes before its hours, the part of the day, or the next anchor end
    const next = this.nextAnchorAt(hour);
    const endOf = (j) => [j.hours[1], phaseEnd(hour), ...(next == null ? [] : [next])].reduce((x, y) => earlier(x, y, hour));
    const fits = [
      (j) => inHours(hour, j.hours) && realMinUntil(hour, endOf(j)) >= (j.minMin || 2),
      (j) => inHours(hour, j.hours),
      (j) => inHours(hour, j.hours), // (lively-1) the gaps at two thirds before they give way
      (j) => inHours(hour, j.hours),
    ];
    for (const [pass, fit] of fits.entries()) {
      const loose = pass === 3; // (interaction-first: nothing else fits: perDay / gapMin give way before the fallback)
      const gapK = pass === 2 ? 0.66 : 1;
      const out = [];
      for (const j of this.jobs) {
        if (j.fallback || j.anchor || j.urgent || j.live) continue; // anchors come only by anchorDue, urgent jobs by their moment, live jobs by src/bt/live/
        if (j.holiday && !this.live.holidayOn(j.holiday)) continue; // a holiday's job only while it is on
        if (j.flavour && !this.live.flavourIs(j.flavour)) continue; // (lively-1) a day flavour's own job only on that day
        if (j.windOnly && !this.windy()) continue;
        if (j.fogOnly && !this.foggy()) continue;
        if (j.tree === lastTree) continue;              // no job twice in a row
        if (!fit(j)) continue;
        if (j.rainOnly && !rain) continue;
        if (j.snowOnly && !snow) continue;
        if (j.notAfter && this.doneToday(j.notAfter)) continue;
        if (j.clearOnly && (rain || snow)) continue;
        if (j.noRain && rain) continue;
        if (j.needsThings && !liveThings(this).some((t) => t.acts.length)) continue; // (brain-decide: the home's things)
        if (storm && j.outdoor) continue;
        // (lively-1) a job that may take only a share of the rain time today (rainwatch: 25 %; the first watch at once)
        if (j.maxRainShare != null && this.msToday(j.id, now) > j.maxRainShare * Math.max(this.rainStats?.ms || 0, 30 * 60e3)) continue;
        if (j.after && !this.doneToday(j.after)) continue;
        if (j.oncePerDay && this.doneToday(j.id)) continue;
        // (interaction-first) a job that may come back: at most perDay a live day, gapMin real minutes apart
        if ((!loose || j.perDay <= 4) && j.perDay != null && today.filter((r) => r.id === j.id && r.result !== 'failed').length >= j.perDay) continue; // (lively-1: a small perDay holds even in the loose pass)
        if (!loose && j.gapMin != null && !(this.preferTea && j.tree === 'tea') && this.history.rows.some((r) => r.id === j.id && now - r.end < gapK * j.gapMin * 60e3)) continue; // (the calming tea after a crisis: no gap)
        if (j.tree === 'music' && now - this.lastMusicJobAt < this.S.musicJobGapMin * 60e3) continue;
        let s = j.w * this.seasonWeight(j.tree);
        if (rain && j.outdoor && !j.rainGear) s *= 0.25;
        s *= this.live.flavourWeight(j) * this.live.weatherWeight(j, { sunny, rain, snow, fog: this.foggy(), wind: this.windy() });
        // (lively-1) nothing else fits (the loose pass): the job done longest ago first, so a gap is broken the least
        let stale = 1;
        if (loose && j.gapMin != null) { const last = this.history.rows.filter((r) => r.id === j.id).at(-1); if (last) stale = Math.max(0.05, Math.min(1, (now - last.end) / (j.gapMin * 60e3))); s *= stale; }
        if (sunny && /^(laundry|water)$/.test(j.tree)) s *= 1.3;
        if (this.windy() && j.tree === 'sweep') s *= 1.5;
        if (this.foggy() && j.tree === 'walk') s *= 1.3;
        if (snow && /^(tea|cook)$/.test(j.tree)) s *= 1.5;
        if (j.tree === 'walk' && now - this.rainEndedAt < 10 * 60e3) s *= 1.5;
        if (this.preferTea && j.tree === 'tea') s *= 20;
        if (mood.energy < 0.3 && /^(tea|read|write|rainwatch)$/.test(j.tree)) s *= 1.3;
        if (mood.joy > 0.7 && /^(music|hens|garden|walk)$/.test(j.tree)) s *= 1.5;
        const doneToday = today.filter((r) => r.tree === j.tree).length + today.filter((r) => r.id === j.id).length;
        s *= 1 / (1 + doneToday * 1.2);
        if (recent.some((r) => r.tree === j.tree)) s *= 0.5;
        s *= Math.min(1, realMinUntil(hour, endOf(j)) / (j.minMin || 2)); // little time left: the short jobs first
        const c = this.cand(j, s * (0.85 + this.rand() * 0.3), now);
        if (loose) c.stale = stale;
        if (c.project) c.score *= 4;                     // §4: a project step beats a plain job of the same kind
        out.push(c);
      }
      // (lively-1) the loose pass: only the jobs done longest ago (half their gap or more), so neither the code nor the model
      // takes one she has just done; none that old: the three stalest
      this.lastPass = pass;
      if (loose && out.length) { const old = out.filter((c) => c.stale >= 0.5); const keep = old.length ? old : [...out].sort((a, b) => b.stale - a.stale).slice(0, 3); return keep.sort((a, b) => b.score - a.score); }
      if (out.length) return out.sort((a, b) => b.score - a.score);
    }
    const f = this.jobs.find((x) => x.fallback && x.tree !== lastTree) || this.jobs.find((x) => x.fallback); // (never a job out of its hours)
    return [{ id: f.id, tree: f.tree, title: f.title, topic: null, score: 0, fallback: true }];
  }

  cand(j, score, now) {
    const project = this.projectFor(j.tree, now);
    // §2.4: the season's dishes / drinks first (most of the time), the job's own list else
    const sd = this.seasonDef()?.topics;
    const own = sd ? (sd[j.id] || sd[j.tree] || null) : null;
    const pool = own?.length && (!j.topics?.length || this.rand() < 0.75) ? own : j.topics;
    const topic = project?.topic || (pool?.length ? pool[Math.floor(this.rand() * pool.length)] : null);
    return { id: j.id, tree: j.tree, title: j.title, topic, score: Math.round(score * 100) / 100, ...(project ? { project } : {}) };
  }

  useAI(now, top) {
    const b = this.b;
    if (!this.S.aiDecide || b.mind.kind === 'mock' || typeof b.mind.decide !== 'function') return false;
    if (top.length < 2 || top[0].score >= 99) return false; // an anchor or a single choice: no question to ask
    if (b.cost.overBudget(now)) return false;
    const h = this.hour();
    if (this.asleep() || h >= 22.5 || h < 5.5) return false; // the night: code only
    return true;
  }

  requestDecision(now) {
    const ending = this.job ? { title: this.job.title, topic: this.job.topic } : null;
    // a viewer's long request first, when it fits the hour and the weather (§5.2: done when it fits the part of the day);
    // anchors first in the morning and at night
    if (!this.bedTime() && !this.anchorDue(this.hour(), this.lateH())) {
      const { next, expired } = this.queue.take(now);
      for (const x of expired) this.say(this.pickLine('expired', { vars: { who: x.who, topic: x.topic || lower(x.title) }, kind: 'reply' }), { kind: 'event' });
      if (next) {
        const d = this.requestJob(next, ending);
        if (this.requestFits(d.entry)) { this.decision.ready = d; this.stats.codeDecides += 1; return; }
        this.queue.items.unshift(next); // not now (rain, the hour): later
      }
    }
    const cands = this.candidates(now);
    const top = cands.slice(0, 5);
    if (!this.useAI(now, top)) { this.decision.ready = this.codeDecision(top, ending); this.stats.codeDecides += 1; return; }
    const b = this.b;
    // (brain-decide §1) the model directs: the whole picture, every job that fits now (not only the code's five), a plan
    // back (the job, what exactly, the lines, a sticker); a bad or late plan: the code's choice
    if (this.director.S.nextByAI && this.director.available(now)) {
      const many = cands.slice(0, 10);
      const ids = many.map((c) => c.id);
      this.decision.pending = new Promise((resolve) => {
        const fall = () => { this.decision.ready = this.decision.ready || this.codeDecision(top, ending); this.stats.codeDecides += 1; resolve(); };
        this.director.ask('next', { eligible: ids, candidates: many.map((c) => ({ id: c.id, title: c.title, topic: c.topic, score: Math.round(c.score * 10) / 10, ...(c.project ? { project_step: `${c.project.title} ngày ${c.project.day}/${c.project.days}: ${c.project.step}` } : {}) })), ending, recent: this.history.rows.slice(-6).map((r) => r.title) }, (plan, raw) => {
          const d = plan.job ? this.fromPlanNext(plan, raw, many, ending) : null;
          if (!d) { fall(); return; }
          this.stats.aiDecides += 1; this.director.stats.nextAI += 1;
          if (this.decision.ready || (this.queue.length && !this.bedTime() && this.requestFits(this.requestJob(this.queue.items[0], null).entry))) { resolve(); return; }
          this.decision.ready = d;
          resolve();
        }, fall, { allowJob: 'strict' });
      }).finally(() => { this.decision.pending = null; });
      return;
    }
    const input = { state: b.state, season: this.seasonDef()?.name || null, mood: b.mood.snapshot(), candidates: top.map((c) => ({ id: c.id, title: c.title, topic: c.topic, score: c.score, ...(c.project ? { project_step: `${c.project.title} ngày ${c.project.day}/${c.project.days}: ${c.project.step}` } : {}) })), ending, recent: this.history.rows.slice(-6).map((r) => r.title), memoryBlock: b.memory.block() };
    this.decision.pending = (async () => {
      const res = await b.mind.decide(input);
      this.cost(res, 'decide');
      this.stats.aiDecides += 1;
      const d = this.fromModel(res.data, top, ending);
      // a request came in meanwhile and fits now: it goes first (one that waits for the rain to stop does not block her)
      if (this.decision.ready || (this.queue.length && !this.bedTime() && this.requestFits(this.requestJob(this.queue.items[0], null).entry))) return;
      this.decision.ready = d || this.codeDecision(top, ending);
    })().catch((err) => { this.log(`decide error: ${err.message}`); this.decision.ready = this.codeDecision(top, ending); })
      .finally(() => { this.decision.pending = null; });
  }

  requestFits(e) {
    const h = this.hour();
    if (e.needsThings && !liveThings(this).some((t) => t.acts.length)) return false;
    if (e.outdoor && !e.rainGear && this.raining()) return false; // (rainGear: the job is made for the rain, in her raincoat)
    const entries = this.jobs.filter((x) => x.tree === e.tree);
    if (entries.some((x) => inHours(h, [(x.hours[0] - 1 + 24) % 24, x.hours[1]]))) return true;
    // (interaction-first) awake all night but her half hour of sleep: by day most things, at night the indoor ones
    if (this.bedTime() || /^(bedtime|sleep|wake|wake-night)$/.test(e.tree)) return false;
    return h >= 6.5 && h < 20.5 ? !/^(stargaze|fish)$/.test(e.tree) : !e.outdoor;
  }

  fromModel(data, top, ending) {
    if (!data) return null;
    const c = top.find((x) => x.id === data.pick);
    if (!c) return null;
    const safe = (s, n) => (typeof s === 'string' && s.trim() && this.b.safety.sayIsSafe(s) && topicIsFit(s) ? clip(s.trim(), n) : null);
    const entry = this.jobs.find((j) => j.id === c.id);
    return { entry, topic: c.project ? c.topic : safe(data.topic, 40) || c.topic, topicEn: safe(data.topicEn, 60), title: safe(data.title, 50) || null, titleEn: safe(data.titleEn, 100), open: safe(data.open, 140), openEn: safe(data.openEn, 280), close: ending ? safe(data.close, 140) : null, closeEn: ending ? safe(data.closeEn, 280) : null, why: clip(String(data.why || ''), 80), source: 'ai', project: c.project || null };
  }

  // (brain-decide) the director's plan for the next job -> a decision (the job one of the candidates; its first line
  // the opening, raw.close the closing; its stickers at the start)
  fromPlanNext(plan, raw, cands, ending) {
    const c = cands.find((x) => x.id === plan.job.id);
    if (!c) return null;
    const entry = this.jobs.find((j) => j.id === c.id);
    const safe = (s, n) => (typeof s === 'string' && s.trim() && this.b.safety.sayIsSafe(s) && topicIsFit(s) ? clip(s.trim(), n) : null);
    const first = plan.steps.find((s) => s.say?.text && s.first);
    return { entry, topic: c.project ? c.topic : plan.job.topic || c.topic, topicEn: plan.job.topicEn || null, title: plan.job.title || null, titleEn: plan.job.titleEn || null, open: first ? first.say.text : null, openEn: first ? first.say.en || null : null, close: ending ? safe(raw?.close, 140) : null, closeEn: ending ? safe(raw?.closeEn, 280) : null, why: plan.why || 'ai', source: 'ai', project: c.project || null, stickers: plan.steps.filter((s) => s.sticker).map((s) => s.sticker).slice(0, 1) };
  }

  // By code: one of the best three, by weight (some variety without the model).
  codeDecision(top, ending) {
    const best = top.slice(0, 3);
    const tea = this.preferTea ? top.find((x) => x.tree === 'tea') : null; // (the calming tea after a crisis: always, not by chance)
    const c = tea || best[weightedIndex(best.map((x) => x.score), this.rand)] || top[0];
    const entry = this.jobs.find((j) => j.id === c.id);
    const src = entry?.urgent ? 'urgent' : c.score >= 99 ? 'anchor' : 'code';
    return { entry, topic: c.topic, title: null, open: null, close: null, why: src, source: src, ending, fallback: !!c.fallback, project: c.project || null };
  }

  requestJob(req, ending) {
    const byKind = { cook: /bánh|flan|bông lan|bánh mì|cake/i.test(`${req.topic} ${req.title}`) ? 'bake' : 'cook', garden: /tưới/i.test(req.title || '') ? 'water' : 'garden', hens: 'hens', read: 'read', write: 'write', tea: 'tea', sweep: 'sweep', walk: 'walk', stargaze: 'stargaze', sleep: 'bedtime', free: 'tea', fish: 'fish', perform: 'music' };
    const tree = byKind[req.kind] || 'tea';
    const entry = (req.jobId && this.jobs.find((j) => j.id === req.jobId)) || this.jobs.find((j) => j.tree === tree && !j.variant) || this.jobs.find((j) => j.tree === tree) || this.jobs.find((j) => j.tree === 'tea'); // (brain intent: a job asked by its id)
    return { entry, topic: req.topic || null, title: clip(`${req.title} cho ${req.who}`, 50), titleEn: `${enOf(req.title) || toEn(entry.title) || 'A little job'} for ${req.who}`, open: null, close: null, why: `${req.who} nhờ`, source: 'request', requestedBy: req.who, ending };
  }

  /** (owner 21/12: the strip's big line showed "Nana đang pha trà nghỉ tay") the job's title in both languages: the decision's own
   *  with its English, the data's; a title with no English keeps it as the small line under the job kind's own English title.
   *  "Nana đang …" in front of a title goes (the titles of bt-jobs.json are "Cho gà ăn"; they stand inside sentences too) */
  titlesOf(d, e) {
    const cut = (s, re) => { const t = String(s || '').replace(re, '').trim(); return t ? t.charAt(0).toUpperCase() + t.slice(1) : ''; };
    const kind = () => (d.topic && e.titleWithTopic && toEn(fillLine(e.titleWithTopic, { topic: d.topic }))) || toEn(e.title) || 'Around the house';
    if (!d.title) { const title = d.topic && e.titleWithTopic ? fillLine(e.titleWithTopic, { topic: d.topic }) : e.title; return { title, titleEn: toEn(title) || kind() }; }
    const title = cut(d.title, /^nana\s+(đang\s+)?/i) || e.title;
    const given = cut(d.titleEn, /^nana\s*('s|is)?\s+/i);
    let titleEn = given && !looksVi(given, this.namesNow()) ? given : toEn(title);
    if (!titleEn) { this.b.i18n?.note('job.title', title); titleEn = d.requestedBy ? `${kind()} for ${d.requestedBy}` : kind(); }
    pairEn(title, titleEn); // (the lines with {title} in them, the diary)
    return { title, titleEn };
  }
  /** a line the model worded for herself: without its English it is not said (the tree has its own lines) */
  ownLine(text, enText) {
    const e = enText && !looksVi(enText, this.namesNow()) ? enText : enOf(text);
    if (!e) { this.b.i18n?.note('say.ai', text); return false; }
    return this.say(text, { en: e });
  }

  startJob(d) {
    const now = this.now();
    const e = d.entry;
    if (d.topic && d.topicEn) pairEn(d.topic, d.topicEn);
    if (d.close) this.ownLine(d.close, d.closeEn);
    const { title, titleEn } = this.titlesOf(d, e);
    const job = { id: d.requestedBy ? `request-${e.tree}` : e.id, tree: e.tree, variant: e.variant || null, gameDay: this.gameDay, phase: phaseOf(this.hour()), fallback: !!d.fallback, title, titleEn, topic: d.topic || null, outdoor: !!e.outdoor, requestedBy: d.requestedBy || null, startedAt: now, source: d.source, wrap: false, rainHandled: !!e.rainGear, rainGear: !!e.rainGear, loopX: e.loopX || 1 };
    if (e.urgent) { job.rainHandled = true; if (this.urgent === e.id) this.urgent = null; } // it is the answer to the rain
    if (d.project && !job.requestedBy) { job.project = d.project; if (d.project.topic) job.topic = d.project.topic; }
    if (d.again) { job.startedAt = d.again.startedAt; job.until = d.again.until; job.again = true; } // (after a restart: the same end)
    job.inst = this.instance(e.tree, { job });
    this.job = job;
    this.keepJob(job);
    this.worldJob(job, 'start');
    this.talk.jobStart(job); // (interact: a dish she knows or a project's day on the board)
    if (d.open) this.ownLine(d.open, d.openEn);
    for (const k of d.stickers || []) this.director.sticker(k, now);
    this.stats.jobs += 1;
    this.journal(now, { kind: 'job_start', job: e.id, title, by: job.requestedBy, source: d.source, why: d.why, project: job.project ? `${job.project.id} ${job.project.day}` : undefined });
    this.log(`start "${title}" (${d.source}${job.requestedBy ? `, for ${job.requestedBy}` : ''}${job.project ? `, project ${job.project.id} day ${job.project.day}` : ''})`);
  }

  // ---------- multi-day projects (NANA-SCRIPT §4; bt-projects.json; progress in memory.meta.btProjects) ----------

  projectState(id) {
    const m = this.b.memory.meta;
    m.btProjects = m.btProjects || {};
    if (!m.btProjects[id]) m.btProjects[id] = { done: 0, lastDay: null, round: 1, finished: null };
    return m.btProjects[id];
  }

  // The step a job of this tree would carry today: the next step of an active project (≤ maxActive at once), one a
  // game day. Rain on an outdoor step: it waits for tomorrow, and she says so once.
  // §2.4: a project starts only in one of its seasons (p.seasons); one already started goes on to its end. Started
  // ones count first, then the ones of fewer seasons (mật ong only in summer beats the flower bed of spring and summer).
  projectFor(tree, now) {
    let active = 0;
    const season = this.season();
    const list = this.projectDefs.projects.map((p, i) => ({ p, i, st: this.projectState(p.id) }))
      .filter(({ p, st }) => st.finished == null && (st.done > 0 || !p.seasons?.length || !season || p.seasons.includes(season)))
      .sort((a, c) => (c.st.done > 0) - (a.st.done > 0) || (a.p.seasons?.length || 9) - (c.p.seasons?.length || 9) || a.i - c.i);
    for (const { p, st } of list) {
      if (active >= (this.projectDefs.maxActive || 2)) break;
      active += 1;
      const step = p.days[st.done];
      if (!step || step.job !== tree || st.lastDay === this.gameDay) continue;
      const outdoor = this.jobs.some((j) => j.tree === tree && j.outdoor);
      if (outdoor && this.raining()) {
        if (st.rainDay !== this.gameDay) { st.rainDay = this.gameDay; this.say(this.pickLine('rainLater', { vars: { step: lower(step.text) } }), { kind: 'event' }); }
        continue;
      }
      return { id: p.id, title: p.title, day: st.done + 1, days: p.days.length, step: step.text, topic: step.topic || null };
    }
    void now;
    return null;
  }

  tickProject(owner) {
    const j = owner?.job;
    if (!j?.project) return SUCCESS;
    if (!j.projInst) { j.projInst = this.instance(`project-${j.project.id}`, { job: j }); this.world({ project: { id: j.project.id, day: j.project.day, step: 'start' } }); }
    const s = j.projInst.tick();
    if (s === RUNNING || s === 'interrupted') return RUNNING;
    if (s === SUCCESS) this.projectStepDone(j);
    else this.log(`project tree ${j.project.id} day ${j.project.day}: ${s}`);
    j.projInst = null;
    j.projectDone = `${j.project.id}:${j.project.day}`;
    j.project = null;
    return SUCCESS;
  }

  projectStepDone(j) {
    const p = this.projectDefs.projects.find((x) => x.id === j.project.id);
    const st = this.projectState(p.id);
    st.done += 1;
    st.lastDay = this.gameDay;
    const now = this.now();
    this.journal(now, { kind: 'project_step', project: p.id, day: st.done, of: p.days.length, step: j.project.step });
    this.world({ project: { id: p.id, day: st.done, step: 'end' } });
    if (st.done >= p.days.length) {
      st.finished = this.gameDay;
      if (p.result) this.b.memory.note('home', `${p.result} (${p.title}, vụ ${st.round})`, now); // what stays in the house
      this.journal(now, { kind: 'project_done', project: p.id, round: st.round });
    }
    this.b.memory.save();
  }

  // A finished project starts a new round after a few game days (the flower bed again next season…).
  restartProjects() {
    for (const p of this.projectDefs.projects) {
      const st = this.projectState(p.id);
      if (st.finished != null && this.gameDay - st.finished >= this.S.projectRestartDays) Object.assign(st, { done: 0, lastDay: null, finished: null, round: (st.round || 1) + 1 });
    }
  }

  // ---------- the living world on the page (bt/world.js: world {season, project, state}) ----------

  world(fields) {
    const v = validateWorld(fields);
    if (!v) { this.log(`world: dropped ${JSON.stringify(fields).slice(0, 80)}`); return false; }
    this.b.queue.push({ op: 'world', ...v });
    this.stats.world = (this.stats.world || 0) + 1;
    return true;
  }

  // What a job changes on the page as it starts and ends (steam, the washing, the eggs…); a failed job takes away
  // what it made (the steam) but adds nothing (no washing on the line if she never hung it).
  worldJob(j, when, why = null) {
    const def = JOB_WORLD[j.id] || (j.tree === 'cook' ? JOB_WORLD['cook-lunch'] : JOB_WORLD[j.tree === 'laundry' && j.variant === 'collect' ? 'laundry-collect' : j.tree]);
    let st = def?.[when];
    if (!st) return;
    if (why === 'failed') st = Object.fromEntries(Object.entries(st).filter(([, v]) => v === 0));
    if (Object.keys(st).length) this.world({ state: st });
  }

  // A job's change in the middle (the snowman's head on its body) at the beat of that name, once a job.
  worldMid(text) {
    const j = this.job;
    const mid = j && (JOB_WORLD[j.id] || {}).mid;
    if (!mid || j.worldMid || !text.includes(mid.at)) return;
    j.worldMid = true;
    this.world({ state: mid.state });
  }

  // The season when it changes; after the page started again, the world as it stands (each project's last step, the
  // washing still out).
  syncWorld() {
    const s = this.season();
    if (s && s !== this.worldSeason) { this.worldSeason = s; if (!this.worldFresh) this.world({ season: s }); }
    if (!this.worldFresh) return;
    this.worldFresh = false;
    const projects = (this.projectDefs?.projects || []).map((p) => ({ id: p.id, done: this.projectState(p.id).done }));
    for (const f of worldResync({ season: s, projects, laundryOut: this.laundryOut() })) this.world(f);
  }

  // ---------- §2.4 the season's lines ----------

  // When the season changes (by the game day or the body's state.season): one line, the first awake moment of the day.
  // Else a short season line some mornings (morningChance), before 10. Both go through the speech budget.
  seasonTalk() {
    const def = this.seasonDef();
    if (!def || this.asleep() || !this.job) return;
    const h = this.hour();
    if (h < 5.5 || h >= 21) return;
    const m = this.b.memory.meta;
    const s = this.season();
    if (m.btSeason == null) { m.btSeason = s; return; } // the first run ever: no "a new season" line
    if (m.btSeason !== s) {
      if (this.say(this.pickLine(def.change || []), { kind: 'event' })) { m.btSeason = s; this.seasonTalkDay = { day: this.gameDay, want: false }; this.log(`season: ${def.name}`); }
      return;
    }
    if (this.seasonTalkDay?.day !== this.gameDay) this.seasonTalkDay = { day: this.gameDay, want: h < 10 && this.rand() < (this.seasons.morningChance ?? 0.5) };
    if (!this.seasonTalkDay.want || h >= 10) return;
    if (this.say(this.pickLine(def.morning || []), { kind: 'own' })) this.seasonTalkDay.want = false;
  }

  // ---------- the diary line (§3.12, §7.5): one model call a game day, else by code ----------

  diary(owner) {
    const m = this.b.memory.meta;
    if (m.btDiaryDay === this.gameDay) return;
    m.btDiaryDay = this.gameDay;
    const now = this.now();
    const today = this.history.rows.filter((r) => r.gameDay === this.gameDay).map((r) => r.title);
    const visitors = [...new Set(this.history.rows.filter((r) => r.gameDay === this.gameDay && r.requestedBy).map((r) => r.requestedBy))];
    const input = { jobs: today.slice(-12), visitors, season: this.seasonDef()?.name || null, projects: this.projectDefs.projects.map((p) => ({ title: p.title, day: this.projectState(p.id).done, of: p.days.length })), weather: this.b.state.weather || null };
    const done = (line, src, lineEn = null) => {
      const okEn = validateDiary(lineEn, { safety: this.b.safety });
      const ai = typeof line === 'string' && line.trim() && this.b.safety.sayIsSafe(line) && okEn && !looksVi(okEn, this.namesNow()); // (the model's line only with its English)
      const c = ai ? null : byCode(input);
      const t = ai ? clip(line.trim(), 160) : c.vi; const tEn = ai ? okEn : c.en;
      m.diary = [...(m.diary || []), { gameDay: this.gameDay, at: now, line: t, src }].slice(-30);
      this.journal(now, { kind: 'diary', line: t, src });
      this.activity(`Nhật ký: ${t}`, 'INSERT', 'emotional');
      // the page shows the line faintly on a paper page (its own command; an older body answers 'unknown op': harmless)
      const dt = validateDiary(t, { safety: this.b.safety });
      if (dt) this.b.queue.push({ op: 'diary', text: dt, en: tEn });
      this.b.memory.save();
    };
    const b = this.b;
    if (b.mind.kind === 'mock' || typeof b.mind.diary !== 'function' || b.cost.overBudget(now)) { done(null, 'code'); return; }
    b.mind.diary(input).then((res) => { this.cost(res, 'diary'); done(res.data?.line, 'ai', res.data?.lineEn); }).catch((err) => { this.log(`diary error: ${err.message}`); done(null, 'code'); });
    void owner;
  }

  // ---------- answers (the model, or the mock offline) ----------

  // (interact) a quiet chat: a question at once, chatter 1.5 s after it came (two lines at once: one answer); a crowded
  // one (§5.2): a question every 20 s, chatter gathered 20 s or 8 lines
  hasChat(kind) {
    if (this.answering || this.asleep()) return false;
    const now = this.now();
    const crowded = this.talk.crowded(now);
    if (!crowded) return !!this.nextQuiet(kind, now);
    if (kind === 'question') return this.questions.length > 0 && now - this.lastQuestionAt >= this.S.questionGapSec * 1000;
    if (!this.chatter.length) return false;
    return now - this.chatter[0].at >= this.S.chatterBatchSec * 1000 || this.chatter.length >= this.S.chatterMaxLines;
  }

  // (interact) a quiet chat: the first line whose person she has not answered in the last 6 s (their lines meanwhile go in
  // the same answer); chatter 1.5 s after it came
  nextQuiet(kind, now) {
    const T = this.talk.S;
    const ok = (r) => now - (this.repliedAt.get(r.ev.from) ?? -Infinity) >= T.personGapSec * 1000;
    if (kind === 'question') return this.questions.find(ok) || null;
    return this.chatter.find((r) => ok(r) && now - r.at >= T.chatterGatherSec * 1000) || null;
  }

  // (interact) a line waiting longer than a minute for its answer is dropped (a crowded chat)
  expireChat(now) {
    const max = this.talk.S.waitMaxSec * 1000;
    for (const k of ['questions', 'chatter']) {
      const old = this[k].filter((r) => now - r.at > max);
      if (!old.length) continue;
      this[k] = this[k].filter((r) => !old.includes(r));
      this.b.inbox.ack(old.map((r) => r.seq));
      this.talk.stats.waitedOut += old.length;
    }
  }

  startAnswer(kind) {
    const now = this.now();
    const crowded = this.talk.crowded(now);
    const b = this.b;
    let recs;
    if (crowded) {
      if (kind === 'question') recs = this.questions.splice(0, 3);
      else {
        const all = this.chatter.splice(0);
        const people = new Set();
        recs = [...all].sort((a, c) => c.ev.text.length - a.ev.text.length).filter((r) => (people.has(r.ev.from) ? false : people.add(r.ev.from))).slice(0, this.S.chatterAnswerLines);
        // (interact: the others are not dropped: one line with their names)
        for (const r of all.filter((x) => !recs.includes(x))) this.talk.group('chatter', r.ev.from, now);
        b.inbox.ack(all.filter((r) => !recs.includes(r)).map((r) => r.seq));
      }
    } else {
      // (interact) a quiet chat: one person's lines together (a question and what they wrote with it), or up to two
      // people's chatter, in one answer
      const first = this.nextQuiet(kind, now);
      if (!first) return false;
      const ready = kind === 'question' ? [first.ev.from] : [...new Set(this.chatter.filter((r) => this.nextQuiet('chatter', now) && now - (this.repliedAt.get(r.ev.from) ?? -Infinity) >= this.talk.S.personGapSec * 1000).map((r) => r.ev.from))];
      const who = new Set([first.ev.from, ...ready].slice(0, 2));
      const pull = (k) => { const mine = this[k].filter((r) => who.has(r.ev.from)); this[k] = this[k].filter((r) => !mine.includes(r)); return mine; };
      recs = [...pull('questions'), ...pull('chatter')].sort((a, c) => a.at - c.at).slice(-3);
    }
    // §5.2 a crowded chat: one own answer per person / 2 min (the others' turn first); a second line goes in a group line
    const gap = this.S.perPersonReplyMin * 60e3;
    const fresh = crowded ? recs.filter((r) => !(now - (this.repliedAt.get(r.ev.from) ?? -Infinity) < gap)) : recs;
    for (const r of recs.filter((x) => !fresh.includes(x))) this.talk.group('chatter', r.ev.from, now);
    b.inbox.ack(recs.filter((r) => !fresh.includes(r)).map((r) => r.seq));
    const tagged = fresh.map((r) => ({ ...r, from: r.ev.from }));
    const { take } = b.safety.fairPick(tagged, now);
    // (interact) over a person's share of the model (6 lines / 10 min): a line by code, never silence
    for (const who of new Set(tagged.filter((r) => !take.includes(r)).map((r) => r.ev.from))) {
      if (take.some((r) => r.ev.from === who)) continue;
      if (crowded) this.talk.group('chatter', who, now);
      else this.say(this.pickLine('canned', { vars: { who }, kind: 'reply' }), { kind: 'reply', pri: kind === 'question' ? 3 : 1, langWho: who });
    }
    b.inbox.ack(tagged.filter((r) => !take.includes(r)).map((r) => r.seq));
    if (!take.length) return false;
    for (const r of take) this.repliedAt.set(r.ev.from, now);
    if (kind === 'question') this.lastQuestionAt = now;
    const chat = b.cleanChat(take);
    const j = this.job;
    const worn = Object.values(this.wear.current(now)).filter(Boolean).map((id) => itemName(id)); // (owner 20/12: what she wears now, for "đang đội nón gì")
    const scene = j ? { title: j.title, doing: j.title, kind: j.tree, talkable: !this.asleep(), for: j.requestedBy, ...(worn.length ? { wearing: worn.join(', ') } : {}) } : null;
    const lore = matchLore(b.lore, chat.map((c) => c.text).join(' '));
    // the model by need: a real question -> models.reply (Sonnet); chatter -> models.answerQuick (Haiku, short and cheap)
    const M = this.cfg.models;
    const quiet = this.quietModel(now); // (D) a quiet room: the reply model (Sonnet) for every line
    const model = kind === 'question' || quiet ? M.reply : (M.answerQuick || M.reply);
    const thread = this.threadFor([...new Set(take.map((r) => r.ev.from))], now, take); // (A) the conversation so far
    // (interact) what she knows that bears on it (the dish on the stove, a kept recipe named): the model answers from it
    const knowledge = this.talk.relevant(chat.map((c) => c.text).join(' '), j);
    const input = { reasons: ['chat'], state: b.state, mood: b.mood.snapshot(), chat, events: [], lore, knowledge, seenSpots: [...b.seenSpots], musicNow: b.musicNow?.file || null, memoryBlock: b.memory.block(), scene, model, effort: (kind === 'question' || quiet ? M.answerEffort : M.answerQuickEffort) || 'low', ...(thread ? { thread } : {}) };
    const vb = this.live.visitorsOn() ? this.live.visitors.promptBlock() : null; if (vb) input.visitors = vb; // (visitors: who is in her yard now, ≤ 300 chars)
    const songs = this.live.show?.block(take, now); if (songs) input.songs = songs; // (the song show: what she can sing, read from the library)
    this.lastAnswerInput = input; // (tests: what the model was given)
    const mind = b.pickMind({ chat: take }, now);
    const a = { at: now, who: chat[0].from, lang: chat[0].lang, held: false, said: false, kind, text: chat[0].text, maxSec: quiet ? this.S.answerMaxSecQuiet : this.S.answerMaxSec };
    this.answering = a;
    (async () => {
      const res = mind === b.mock ? await this.mockAnswer(input) : await mind.think(input);
      if (mind !== b.mock) { b.lastRealAt = now; this.cost(res, 'answer'); }
      if (a.held || this.now() - a.at > a.maxSec * 1000) { this.log('answer too late: dropped (a canned line went out)'); b.inbox.ack(take.map((r) => r.seq)); return; }
      const { ok } = validateCommands(res.commands || [], { cfg: this.cfg, safety: b.safety, tracks: b.tracks, seenSpots: b.seenSpots });
      let says = ok.filter((c) => c.op === 'say').slice(0, 2);
      if (!says.length) says = [{ op: 'say', text: this.cfg.fallbackLine[chat[0].lang] || this.cfg.fallbackLine.en }];
      // (interact) more than one person in the chat: the answer names who it is for (the subtitle shows it)
      const named = (crowded || this.talk.people(now) >= 2) && !says.some((c) => normalize(c.text).includes(normalize(a.who)));
      let said = 0;
      // (owner 20/12) an English viewer always gets English: the model's Vietnamese line is swapped for its own English (en)
      if (chat[0].lang === 'en') says = says.map((c) => (hasVi(c.text) && c.en && !hasVi(c.en) ? { ...c, text: c.en } : c));
      // (owner 20/12 live: "Ly trà xong là Nana thay liền nè" and she never changed) an action the line promises becomes a real queued
      // action (runs after the job); a line naming clothes she does not have ("đồ ngủ") is swapped for a bank line
      // (brain intent on: promises come only as `later` actions of the intent call, never from the words)
      if (!this.intent.enabled()) says = says.map((c) => {
        const pr = promiseOf(c.text) || (c.en ? promiseOf(c.en) : null);
        if (!pr) return c;
        this.queuePromise(pr.pa, a.who, chat[0].text, now);
        return pr.bad ? { op: 'say', text: this.pickLine('wear.later', { vars: { who: a.who }, kind: 'reply' }) } : c;
      });
      for (const [i, c] of says.entries()) {
        const vi = !chat[0].lang || chat[0].lang === 'vi'; const nm = i === 0 && named;
        const t = nm ? (vi ? `${a.who} ơi, ${lower(c.text)}` : `${a.who}, ${lower(c.text)}`) : c.text;
        if (this.say(t, { kind: 'reply', pri: kind === 'question' ? 3 : 1, lang: chat[0].lang || null, who: a.who })) said += 1; // (who: the thread; a crowd groups a waiting line)
      }
      // (interact) the model's words were said a moment ago (the same words within 2 h are never said): a fresh line
      // of the bank instead, so the line is not left without words
      if (!said) this.say(this.pickLine(kind === 'question' ? 'canned' : 'chatAck', { vars: { who: a.who }, kind: 'reply' }), { kind: 'reply', pri: kind === 'question' ? 3 : 1, langWho: a.who });
      a.said = true;
      const face = ok.find((c) => c.op === 'face');
      if (face) b.queue.push(face);
      for (const c of ok) {
        if (c.op === 'note') b.memory.note(c.name, c.text, now);
        else if (c.op === 'wish') b.memory.wish(c.text, now);
      }
      b.inbox.ack(take.map((r) => r.seq));
      this.journal(now, { kind: 'answer', chat: chat.map((c) => `${c.from}: ${c.text}`), said: says.map((c) => c.text), mind: mind.kind });
    })().catch((err) => this.log(`answer error: ${err.message}`)).finally(() => { if (this.answering === a) this.answering = null; });
    return true;
  }

  /** (owner 20/12) a promised action waits for the job to end (or 4 min), then runs as if the viewer had asked it; ≤ 2 wait, 10 min */
  queuePromise(pa, who, text, now) {
    if (this.promised.length >= 2 || this.promised.some((x) => x.pa.kind === pa.kind && x.who === who)) return;
    this.promised.push({ pa, who, text, at: now });
    this.log(`promised ${pa.kind} ${pa.pick || pa.item || pa.id || ''} for ${who}: queued after the job`);
  }
  runPromised(now) {
    if (!this.promised.length) return;
    this.promised = this.promised.filter((x) => now - x.at < 10 * 60e3);
    const x = this.promised[0];
    if (!x || this.asleep() || (this.job && now - x.at < 4 * 60e3) || this.side.request.length) return;
    if (onPerformAsk(this, { ev: { from: x.who, text: x.text } }, x.pa, now)) this.promised.shift();
  }

  // §5.1: a model answer not back by answerMaxSec (6 s): a canned line by kind instead, and the model's answer, if it
  // comes later, is dropped.
  checkAnswer(now) {
    const a = this.answering;
    if (!a || a.held || a.said) return;
    if (now - a.at >= (a.maxSec ?? this.S.answerMaxSec) * 1000) {
      a.held = true;
      this.stats.holds += 1;
      const doing = /(đang )?làm gì|đang làm|nấu gì|làm chi/i.test(normalize(a.text || '')) && this.job;
      const line = doing ? this.pickLine('cannedDoing', { vars: { who: a.who, doing: lower(this.job.title) }, kind: 'reply' }) : this.pickLine('canned', { vars: { who: a.who }, kind: 'reply' });
      this.say(line, { kind: 'reply', pri: a.kind === 'question' ? 3 : 1, who: a.who });
      this.answering = null; // the next question may go on
    }
  }

  async mockAnswer(input) {
    const c = input.chat[0];
    const q = normalize(c.text);
    const s = input.scene;
    if (s && /(đang )?làm gì|đang làm/.test(q)) return { commands: [{ op: 'say', text: clip(`Nana đang ${lower(s.doing || s.title)} nè ${c.from}!`, 140) }], model: 'mock', usage: null };
    const r = await this.b.mock.think(input);
    return { ...r, commands: (r.commands || []).filter((x) => x.op === 'say' || x.op === 'face') };
  }

  cost(res, kind) {
    const b = this.b;
    if (!res) return 0;
    this.stats.calls[kind] = (this.stats.calls[kind] || 0) + 1;
    let usd = 0;
    if (res.usage) usd = b.cost.add(res.model, res.usage, b.now(), kind);
    this.stats.usd += usd;
    appendJsonl(path.join(b.dataDir, 'calls.jsonl'), { at: b.now(), kind, mind: b.mind.kind, model: res.model, error: res.error || null, ms: res.ms, usage: res.usage || null, usd });
    return usd;
  }

  journal(now, e) { this.b.memory.journal(now, e); this.live?.noteJournal(e); }
}

class BtHistory {
  constructor(dataDir) {
    this.file = dataDir ? path.join(dataDir, 'bt', 'history.jsonl') : null;
    this.rows = this.file && fs.existsSync(this.file) ? readJsonl(this.file).slice(-400) : [];
  }

  add(row) {
    this.rows.push(row);
    if (this.rows.length > 600) this.rows = this.rows.slice(-400);
    if (this.file) appendJsonl(this.file, row);
  }

  since(ms) { return this.rows.filter((r) => r.at >= ms); }
}

const pick = (arr, rand) => (arr.length ? arr[Math.floor(rand() * arr.length)] : '');
// of two game hours ahead of `from`, the one that comes first
const earlier = (a, b, from) => (((a - from + 24) % 24) <= ((b - from + 24) % 24) ? a : b);
function readProjects(file) {
  try { const d = JSON.parse(fs.readFileSync(file, 'utf8')); return { maxActive: d.maxActive || 2, projects: (d.projects || []).filter((p) => p.id && Array.isArray(p.days) && p.days.length) }; } catch { return { maxActive: 2, projects: [] }; }
}
const SEASON_NAMES = { spring: 'spring', 'xuân': 'spring', xuan: 'spring', summer: 'summer', 'hạ': 'summer', 'hè': 'summer', ha: 'summer', he: 'summer', autumn: 'autumn', fall: 'autumn', thu: 'autumn', winter: 'winter', 'đông': 'winter', dong: 'winter' };
const normSeason = (x) => (typeof x === 'string' ? SEASON_NAMES[x.trim().toLowerCase().replace(/^mùa\s+/, '')] || null : null);
// (brain-lines) the bank of lines: { key: [line, …] } (keys starting with _ are notes); none: {}
function readBank(file) {
  try { const j = JSON.parse(fs.readFileSync(file, 'utf8')); return Object.fromEntries(Object.entries(j).filter(([k, v]) => !k.startsWith('_') && Array.isArray(v))); } catch { return {}; }
}
function readSeasons(file) {
  try {
    const d = JSON.parse(fs.readFileSync(file, 'utf8'));
    const order = (d.order || []).filter((k) => d.seasons?.[k]);
    if (!order.length) return null;
    return { daysPerSeason: Math.max(1, d.daysPerSeason || 7), order, morningChance: d.morningChance, seasons: d.seasons };
  } catch { return null; }
}
// the diary line by code (no model, or over budget): what she did and who came
function byCode(input) {
  const jobs = (input.jobs || []).filter((t) => !/ngủ|dọn nhà/i.test(t)).slice(-3);
  const did = jobs.map(lower); const didEn = jobs.map((t) => toEn(t)).filter(Boolean).map(lower);
  const who = (input.visitors || []).slice(0, 2);
  return {
    vi: clip(`Hôm nay Nana ${did.length ? did.join(', ') : 'sống chậm'}${who.length ? `, có ${who.join(' với ')} ghé chơi` : ''}. Vui ghê.`, 160),
    en: clip(`${didEn.length ? `Today: ${didEn.join(', ')}` : 'Today Nana took it slow'}${who.length ? `, and ${who.join(' and ')} came by` : ''}. Such a nice day.`, 160),
  };
}
const lower = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
