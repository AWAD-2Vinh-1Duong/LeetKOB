// Manual release check. Do not log credentials, response bodies or provider errors.
import { z } from 'zod';
import { createOpenAICompatibleModel } from './modules/grading/service/openai-compatible-model.js';

const {
  LLM_BASE_URL: baseUrl,
  LLM_API_KEY: apiKey,
  LLM_MODEL: model,
} = process.env;
const timeout = Number(process.env.LLM_TIMEOUT_MS || 60_000);
let stage = 'configuration';
try {
  if (
    !baseUrl ||
    !apiKey ||
    !model ||
    !Number.isSafeInteger(timeout) ||
    timeout <= 0 ||
    timeout > 2_147_483_647
  ) {
    throw new Error();
  }
  const signal = AbortSignal.timeout(timeout);
  stage = 'model discovery';
  const res = await fetch(baseUrl.replace(/\/+$/, '') + '/models', {
    headers: { authorization: `Bearer ${apiKey}` },
    redirect: 'error',
    signal,
  });
  if (!res.ok) throw new Error();
  const catalog = z
    .object({
      data: z.array(z.object({ id: z.string() })),
      error: z.never().optional(),
    })
    .parse(await res.json());
  stage = 'model missing from catalog';
  if (!catalog.data.some((item) => item.id === model)) throw new Error();
  stage = 'completion';
  const client = createOpenAICompatibleModel({ baseUrl, apiKey, model });
  const reply = await client.complete({
    prompt: 'Return exactly the JSON object {"ok":true} and nothing else.',
    signal,
  });
  stage = 'completion JSON';
  z.strictObject({ ok: z.literal(true) }).parse(JSON.parse(reply.text));
  process.stdout.write('Model probe passed (catalog and completion).\n');
} catch (err) {
  const reason =
    err instanceof Error && err.name === 'TimeoutError' ? 'timeout' : stage;
  process.stderr.write(`Model probe failed (${reason}).\n`);
  process.exitCode = 1;
}
