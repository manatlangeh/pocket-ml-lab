# MarginLoop

A local workspace for turning research into a plan. Import documents, ask for evidence, inspect the original passages, then turn an answer into a saved memory or a scheduled task.

![MarginLoop with the fictional Orbit launch workspace](workspace.png)

## Run locally

Use Python 3.12. From this directory, create an isolated environment.

```sh
python -m venv .venv
```

Activate with `source .venv/bin/activate` on macOS or Linux, or `.venv\Scripts\Activate.ps1` in Windows PowerShell. Then run

```sh
python -m pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Open [localhost:8000](http://localhost:8000). No model download or account is required. Stop with Ctrl+C.

## Try the demo

1. Choose **Load demo workspace** and submit the suggested question. Open a numbered citation to check the launch date.
2. Switch to **Report**, select the launch brief and enter **summarize**. Export Markdown or create a task and add a date. Calendar downloads an all-day ICS event for import into your calendar.
3. Explore **Knowledge graph**. Select a node to jump to the entry. Lines represent lexical similarity.
4. Import your own UTF-8 TXT, Markdown or selectable-text PDF. Limits are 8 MB, 100 PDF pages and 200,000 characters per file. Scanned pages need external OCR.
5. **Wikipedia** sends the typed query to English Wikipedia. Review the source before saving its introduction. **Dictate** uses browser speech recognition where available and may transmit audio to the browser provider.

## Optional local generation

With Ollama running locally, pull a compatible model, for example `ollama pull qwen2.5:3b`. Set `NEURO_MODEL` to that model name before starting the server. Use `export NEURO_MODEL=qwen2.5:3b` in Bash or `$env:NEURO_MODEL="qwen2.5:3b"` in PowerShell.

Ask runs one generation pass. Report uses a writer and a reviewer sequentially with the same model. Both see retrieved excerpts. The reviewer checks the draft and suggests next steps. Neither role has tools or write access. The app checks for numbered references and rejects out-of-range references. Valid numbers do not guarantee factual accuracy. Check the passages yourself. If Ollama is unavailable, the app returns excerpts.

## Architecture and tradeoffs

```mermaid
flowchart LR
 UI[Browser] --> API[FastAPI]
 API --> DB[(SQLite)]
 DB --> R[TF-IDF retrieval]
 R --> E[Numbered evidence]
 E --> UI
 E --> W[Optional Ollama writer]
 W --> V[Report reviewer]
 V --> C[Citation check]
 W --> C
 C --> UI
 DB --> G[Cosine similarity graph]
 G --> UI
```

- **engine.py** splits text by page and sentence, caps passage length, and ranks character n-grams by cosine similarity. Each source contributes at most two excerpts. The exact commands summary, summarize, summarise and overview use centroid ranking. Search is lexical and can miss paraphrases.
- **main.py** owns SQLite transactions, file parsing and HTTP endpoints. **ui/** contains the dependency-free frontend. Questions are independent. Answers disappear on reload unless saved. Saved memories participate in future retrieval.
- The index rebuilds per query and graph construction is quadratic in entry count. This design targets small personal collections. Memory and graph quality degrade on large collections.
- Data lives in unencrypted desk.sqlite or the path in NEURO_DB. Use trusted files on a trusted machine. Keep the server bound to loopback. There is no multi-user authentication. The API requires the X-NeuroDesk header with value 1 as a browser cross-origin safeguard.

## Verification

Run `python -m unittest -v`. Tests use temporary databases and mocked model responses. They cover page attribution, source isolation, empty evidence, graph links, task state, deletion, malformed files, request validation, summary ranking, generation fallback and citation rejection.
