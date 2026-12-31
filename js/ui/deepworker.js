/* deepworker.js - runs an open language model on the graphics card, away from the game so nothing stutters.
   The model's files come from Hugging Face once and stay in the browser's storage. What is typed never leaves this device. */
import { MLCEngine, prebuiltAppConfig } from '../vendor/webllm/web-llm.min.js';
let engine = null;
onmessage = async ({ data: { id, load, ask, schema } }) => {
  try {
    if (load) {
      const list = prebuiltAppConfig.model_list.filter((m) => m.model_id === load.id).map((m) => ({ ...m, model: load.pin ? `${m.model}/resolve/${load.pin}/` : m.model }));
      engine = new MLCEngine({ appConfig: { ...prebuiltAppConfig, model_list: list }, initProgressCallback: (p) => postMessage({ id, progress: p.progress, text: p.text }) });
      await engine.reload(load.id); postMessage({ id, done: true });
    } else if (ask) {
      const r = await engine.chat.completions.create({ messages: ask, temperature: 0.3, max_tokens: 700, response_format: { type: 'json_object', schema }, extra_body: { enable_thinking: false } });
      postMessage({ id, done: true, text: r.choices[0]?.message?.content || '', speed: r.usage?.extra?.decode_tokens_per_s });
    }
  } catch (e) { postMessage({ id, error: String(e?.message || e).slice(0, 300) }); }
};
