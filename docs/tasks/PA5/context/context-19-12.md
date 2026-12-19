# Context 19-12

## Fix: LLM provider on the new VPS (Thế Vinh, with Claude Code)

- On the new VPS (172.198.70.170), the compose `9router` service ran on a fresh volume; the 02/12 backup in `~/.9router` was never loaded, so the `.env` key got `API key required for remote API access`. Restored the backup into `leetkob_9router-data`; `/v1/models` then answered 200.
- Every `ag/` Gemini model then answered 403 from Google, on the VPS and on a laptop, on 9router 0.5.123 and a temporary 0.6.3. The model id and the version were ruled out; the Google account is refused.
- The team switched to `ocg/deepseek-v4.1-flash` (OpenCode Go in 9router) after reviewing the OpenCode Go terms. Probe on the VPS: HTTP 200, pure JSON verdict, ~3.5 s.
- Updated the model name in `AGENTS.md`, `.env.example` and `README.md` (model, spending cap, cost per lab). Historical PA3/PA4 documents keep the model they used.
- `recordLlmCall` stored `provider = 'gemini'` for every call whatever the model; it now stores `9router` (the model column keeps the routed id). Comments that said the adapter routes to Gemini now name `LLM_MODEL`.
- Not done yet: a dev-set eval run with the new model, and the `eval-gate` secrets/`marking.env` (`LLM_MODEL`, prices).
