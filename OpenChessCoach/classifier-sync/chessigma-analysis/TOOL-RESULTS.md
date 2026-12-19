# Tool results

| Tool | Version / availability | Outcome |
|---|---|---|
| Node.js | v24.22.1 | used for everything (fetch, ESM scripts, scraping, fitting) |
| Playwright | 1.64.0 (in `occ-release/node_modules`, with `playwright-core`) | **worked** — Chromium launched, page captured, request headers readable |
| Chromium (Playwright build) | `chromium-1248` in `~/AppData/Local/ms-playwright` | used for the runtime capture |
| Chrome (system) | not installed | fallback to Playwright Chromium |
| Microsoft Edge | `/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe` | not needed |
| REA | cloned at `rea-tool` (morluto/rea, no `node_modules`) | earlier homepage run OK; full-mirror run failed `provider_timeout` (300 s/source). Not retried; see report §2 |
| Burp Suite | **not installed** | not used |
| mitmproxy | **not installed** | not used; Playwright request/response hooks replaced it |
| Ghidra | **not installed** | not used |
| WABT / wasm-tools | **not installed** | Stockfish WASM not disassembled |
| Python / pip | only the Windows Store stub (`python` resolves to `WindowsApps/python`), **no pip** | not used; all fitting done in JS |
| curl | present (mingw64) | used for HTML/JSON fetches and header experiments |
| tshark | **not installed** | not used |

## Notes on what actually produced the findings

- **Playwright network capture** was the decisive tool: it revealed the Supabase tables
  (`game_metrics`, `game_analysis`), which no amount of static string analysis had surfaced, because
  the table names are built by the typed Supabase client.
- **Header experiment:** a Node `fetch` to Supabase returned `401 Invalid API key` while the same key
  worked via curl and in-browser. Cause was a transcription error in the hardcoded JWT in the first
  collector; fixed by reading the key from `live-anon-key.txt` extracted at runtime.
- **REA** remains useful only for module/IPC recovery; on a minified Next.js bundle its one win was
  the route inventory.
- **Ghidra/WABT absence** is a real gap: whether any grading lives in the WASM build is unverified.
  The evidence says the report is server-computed, so this is low priority.

## Artifacts produced

`cap-game1-net.json`, `cap-game1-bodies.json`, `cap-game1.png`, `cap-game1-text.txt`,
`game1-analysis.json`, `corpus/*.json` (52), `moves.jsonl`, `moves-clean.jsonl`,
`EXPERIMENT-DATA.jsonl`, `accuracy-sides.json`, `coefficient-fit.json`, `bench-data.raw`,
`bench-page-text.txt`, `supabase-probe.json`, `live-anon-key.txt`.
