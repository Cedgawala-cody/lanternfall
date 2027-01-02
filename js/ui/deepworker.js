/* deepworker.js - runs an open language model on the graphics card, away from the game so nothing stutters.
   The model's files come from Hugging Face once and stay in the browser's storage. What is typed never leaves this device.
   The model writes freely: WebLLM's own way of forcing a form breaks with these models, so the form is checked afterwards. */
import { MLCEngine, prebuiltAppConfig } from '../vendor/webllm/web-llm.min.js';
let engine = null, had = null;
async function start({ id: model, pin, room: most = 8192 }, tell) {
  const list = prebuiltAppConfig.model_list.filter((m) => m.model_id === model).map((m) => ({ ...m, model: pin ? `${m.model}/resolve/${pin}/` : m.model })); had = { id: model, pin, room: most };
  /* First with room for a long message and its examples, then with the usual room. */
  for (const room of most > 4096 ? [most, 4096] : [4096]) { try { engine?.unload?.(); engine = new MLCEngine({ appConfig: { ...prebuiltAppConfig, model_list: list }, initProgressCallback: tell }); await engine.reload(model, { context_window_size: room }); return room; } catch (e) { if (room === 4096 || /fetch|network|Cache/i.test(String(e?.message))) throw e; } }
}
/** Is the JSON object closed? Then there is nothing left to wait for. */
function closed(t) { let d = 0, s = false, on = false; for (let i = t.indexOf('{'); i >= 0 && i < t.length; i++) { const c = t[i]; if (s) { if (c === '\\') i++; else if (c === '"') s = false; } else if (c === '"') s = true; else if (c === '{') { d++; on = true; } else if (c === '}' && --d === 0 && on) return true; } return false; }
onmessage = async ({ data: { id, load, ask, max = 400, json = false, heat = 0.2 } }) => {
  try {
    if (load) { const room = await start(load, (p) => postMessage({ id, progress: p.progress, text: p.text })); postMessage({ id, done: true, room }); return; }
    if (!ask) return; const run = async () => {
      let text = '', speed = 0, last = 0; const r = await engine.chat.completions.create({ messages: ask, temperature: heat, top_p: 0.9, max_tokens: max, stream: true, stream_options: { include_usage: true }, extra_body: { enable_thinking: false } });
      let shut = false; for await (const c of r) { text += c.choices[0]?.delta?.content || ''; speed = c.usage?.extra?.decode_tokens_per_s || speed; if (Date.now() - last > 700) { last = Date.now(); postMessage({ id, heard: text.length }); } if (json && !shut && closed(text)) { shut = true; engine.interruptGenerate(); } } return { text, speed };
    };
    let out; try { out = await run(); } catch (e) { if (!/not loaded|deleted object|disposed/i.test(String(e?.message))) throw e; await start(had, () => {}); out = await run(); } postMessage({ id, done: true, ...out });
  } catch (e) { postMessage({ id, error: String(e?.message || e).slice(0, 300) }); }
};
