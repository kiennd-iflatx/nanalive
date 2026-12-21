// Claude mind: one Messages API call per wake, structured JSON output, prompt caching on
// the fixed system part and the memory block. The key comes only from CLAUDE_API_KEY.
import Anthropic from '@anthropic-ai/sdk';
import { fixedSystem, turnMessage, reflectMessage, planMessage, researchMessage, decideMessage, diaryMessage, directMessage, TURN_SCHEMA, REFLECT_SCHEMA, PLAN_SCHEMA, DECIDE_SCHEMA, DIARY_SCHEMA, DIRECT_SCHEMA, TRANSLATE_SCHEMA, translateMessage, INTENT_SCHEMA, intentMessage, decode } from './prompt.js';

export class ClaudeMind {
  constructor(cfg, tracks) {
    this.kind = 'claude';
    this.cfg = cfg;
    this.client = new Anthropic({ apiKey: process.env.CLAUDE_API_KEY, maxRetries: 2, timeout: 45_000 });
    this.fixed = fixedSystem(cfg, tracks);
  }

  async call({ model, effort, maxTokens, system, user, schema }) {
    const t0 = Date.now();
    try {
      const res = await this.client.messages.create({
        model,
        max_tokens: maxTokens,
        system,
        messages: [{ role: 'user', content: user }],
        output_config: { effort, format: { type: 'json_schema', schema } },
      });
      const ms = Date.now() - t0;
      if (res.stop_reason === 'refusal') return { error: 'refusal', usage: res.usage, model, ms };
      if (res.stop_reason === 'max_tokens') return { error: 'max_tokens', usage: res.usage, model, ms };
      const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
      let data = null;
      try { data = decode(schema, JSON.parse(text)); } catch { return { error: 'bad json', usage: res.usage, model, ms }; }
      return { data, usage: res.usage, model, ms };
    } catch (err) {
      const ms = Date.now() - t0;
      let error = 'api error';
      if (err instanceof Anthropic.AuthenticationError) error = 'auth error';
      else if (err instanceof Anthropic.RateLimitError) error = 'rate limited';
      else if (err instanceof Anthropic.BadRequestError) error = `bad request: ${String(err.message).slice(0, 160)}`;
      else if (err instanceof Anthropic.APIConnectionError) error = 'connection error';
      else if (err instanceof Anthropic.APIError) error = `api error ${err.status}`;
      return { error, usage: null, model, ms };
    }
  }

  async think(input) {
    const m = this.cfg.models;
    const r = await this.call({
      model: input.model || m.reply, effort: input.effort || m.replyEffort, maxTokens: m.replyMaxTokens, schema: TURN_SCHEMA,
      system: [
        { type: 'text', text: this.fixed, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: `# Nana's memory\n${input.memoryBlock}`, cache_control: { type: 'ephemeral' } },
      ],
      user: turnMessage(input),
    });
    return { ...r, commands: r.data?.commands ?? null };
  }

  // (brain intent) one viewer line -> actions + a line. input.system = the fixed intent system (persona, rules, the whole
  // action registry: the same text while the brain runs, so it is cached); the user part = the moment's delta + the line.
  async intent(input) {
    const m = this.cfg.models;
    return this.call({
      model: input.model || m.reply, effort: input.effort || 'low', maxTokens: input.maxTokens || 1500, schema: INTENT_SCHEMA,
      system: [{ type: 'text', text: input.system, cache_control: { type: 'ephemeral' } }],
      user: intentMessage(input),
    });
  }

  // Scene planner: one job -> beats (structured JSON). Same cached system part + memory block as a turn.
  async plan(input) {
    const m = this.cfg.models;
    return this.call({
      model: m.plan || m.reply, effort: m.planEffort || 'medium', maxTokens: m.planMaxTokens || 8000, schema: PLAN_SCHEMA,
      system: [
        { type: 'text', text: this.fixed, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: `# Nana's memory\n${input.memoryBlock}`, cache_control: { type: 'ephemeral' } },
      ],
      user: planMessage(input),
    });
  }

  // Brain v2 decision node: the next job (pick + opening / closing line). Small, low effort, same cached system part.
  async decide(input) {
    const m = this.cfg.models;
    return this.call({
      model: m.decide || m.reply, effort: m.decideEffort || 'low', maxTokens: m.decideMaxTokens || 1500, schema: DECIDE_SCHEMA,
      system: [
        { type: 'text', text: this.fixed, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: `# Nana's memory\n${input.memoryBlock}`, cache_control: { type: 'ephemeral' } },
      ],
      user: decideMessage(input),
    });
  }

  // (i18n) lazy translation of bank lines (English -> lang), a batch per call, the cheap model, no persona and no cache block
  async translate({ lang, items }) {
    const m = this.cfg.models;
    return this.call({
      model: m.translate || m.decide || m.reply, effort: 'low', maxTokens: Math.min(6000, 200 + items.length * 120), schema: TRANSLATE_SCHEMA,
      system: translateMessage(lang).system, user: translateMessage(lang, items).user,
    });
  }

  // (brain-decide) the director: the whole picture + every skill -> a plan (structured). Haiku for most; the caller sets
  // input.model to Sonnet for a viewer's moment. Same cached system part + memory block.
  async direct(input) {
    const m = this.cfg.models;
    return this.call({
      model: input.model || m.direct || m.decide || m.reply, effort: input.effort || 'low', maxTokens: m.directMaxTokens || 2500, schema: DIRECT_SCHEMA,
      system: [
        { type: 'text', text: this.fixed, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: `# Nana's memory\n${input.memoryBlock}`, cache_control: { type: 'ephemeral' } },
      ],
      user: directMessage(input),
    });
  }

  // Brain v2: the diary line of the game day (Haiku, a short JSON answer, once a game day).
  async diary(input) {
    const m = this.cfg.models;
    return this.call({
      model: m.decide || m.reply, effort: m.decideEffort || 'low', maxTokens: m.decideMaxTokens || 1500, schema: DIARY_SCHEMA,
      system: [{ type: 'text', text: this.fixed, cache_control: { type: 'ephemeral' } }],
      user: diaryMessage(input),
    });
  }


  // Looks something up with the server web search tool (no structured output here: the tool's citations and a JSON
  // schema do not mix), then reads the one JSON object from the text. pause_turn = the server paused a long search
  // turn: send the content back to let it continue (at most twice).
  async research({ kind, topic, title }) {
    const m = this.cfg.models;
    const model = m.research || m.plan || m.reply;
    const t0 = Date.now();
    const messages = [{ role: 'user', content: researchMessage({ kind, topic, title }) }];
    const usage = { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, server_tool_use: { web_search_requests: 0 } };
    try {
      let res;
      for (let i = 0; i < 3; i += 1) {
        res = await this.client.messages.create({
          model, max_tokens: m.researchMaxTokens || 6000, messages,
          output_config: { effort: m.researchEffort || 'low' },
          tools: [{ type: 'web_search_20260209', name: 'web_search', max_uses: 3 }],
        });
        for (const k of ['input_tokens', 'output_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens']) usage[k] += res.usage?.[k] || 0;
        usage.server_tool_use.web_search_requests += res.usage?.server_tool_use?.web_search_requests || 0;
        if (res.stop_reason !== 'pause_turn') break;
        messages.push({ role: 'assistant', content: res.content });
      }
      const ms = Date.now() - t0;
      if (res.stop_reason === 'refusal') return { error: 'refusal', usage, model, ms };
      const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
      const a = text.indexOf('{');
      const z = text.lastIndexOf('}');
      let data = null;
      try { data = a >= 0 ? JSON.parse(text.slice(a, z + 1)) : null; } catch { data = null; }
      return data ? { data, usage, model, ms } : { error: 'bad json', usage, model, ms };
    } catch (err) {
      return { error: err instanceof Anthropic.APIError ? `api error ${err.status}` : 'api error', usage, model, ms: Date.now() - t0 };
    }
  }

  async reflect({ day, journal, memoryBlock, oddAsks = [] }) {
    const m = this.cfg.models;
    return this.call({
      model: m.reflect, effort: m.reflectEffort, maxTokens: m.reflectMaxTokens, schema: REFLECT_SCHEMA,
      system: [{ type: 'text', text: this.fixed, cache_control: { type: 'ephemeral' } }],
      user: reflectMessage({ day, journal, memoryBlock, oddAsks }),
    });
  }
}
