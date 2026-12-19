# MarginLoop

[Try the browser demo](https://marginloop-manatlangeh.wakingchalk64.chatgpt.site) · [Interview walkthrough](WALKTHROUGH.md)

**Where does a capacitor store energy?** Ask your notes, check the exact passage, then turn it into a question to revisit tomorrow. MarginLoop keeps the answer attached to the page you studied.

![MarginLoop with Class 12 physics notes](workspace.png)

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

1. Choose **Try physics notes** and submit the suggested question. Open the first numbered citation, select **Make flashcard** and edit the prompt. Open **Review** and try answering before revealing the passage.
2. Switch to **Report**, select the capacitor document and enter **summarize**. Export Markdown or create a task and add a date. Calendar downloads an all-day ICS event for import into your calendar.
3. Explore **Knowledge graph**. Select a node to jump to the entry. Lines represent lexical similarity.
4. Import your own UTF-8 TXT, Markdown or selectable-text PDF. Limits are 8 MB, 100 PDF pages and 200,000 characters per file. Scanned pages need external OCR.
5. **Wikipedia** sends the typed query to English Wikipedia. Review the source before saving its introduction. **Dictate** uses browser speech recognition where available and may transmit audio to the browser provider.

## Why save the passage?

A generated answer can introduce mistakes. Each card stores an exact excerpt and its page. The server checks that the excerpt occurs on that page before saving. Deleting a source removes its cards. Check that a passage actually answers your question before using it.

**Got it** advances the interval through 1, 3, 7, 14 and 30 days. **Again tomorrow** resets progress. The server uses its local date and serializes updates so a double click cannot advance a card twice. This is a simple fixed schedule.

## Optional semantic search

From the same environment, run the following and restart the server.

```sh
python -m pip install -r requirements-semantic.txt
python semantic.py
python evaluate.py
```

The installer downloads the [MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) tokenizer and quantized ONNX model and checks both file hashes. Inference runs locally. For up to 512 passages the ranker combines character similarity with sentence embeddings. Larger searches use keywords to bound CPU work. Summaries use centroid ranking.

| Search | First result matched the expected note |
| --- | --- |
| Character TF-IDF | 1 of 6 |
| TF-IDF + MiniLM | 6 of 6 |

These are results on the six hand-written paraphrases in [evaluate.py](evaluate.py). Each query has one expected passage in a tiny collection. This checks the implementation and says little about accuracy on an entire textbook.

## Upgrading from NeuroDesk

The folder changed to MarginLoop. If your previous local copy has a desk.sqlite file, stop the old server and point NEURO_DB to its absolute path before starting. Existing entries remain available. Back up the file first. The old environment variables and request header still work.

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

- **engine.py** splits text by page and sentence, caps passage length, and ranks character n-grams by cosine similarity. Each source contributes at most two excerpts. The exact commands summary, summarize, summarise and overview use centroid ranking. Default search is lexical and can miss paraphrases.
- **main.py** owns SQLite transactions, file parsing and HTTP endpoints. **ui/** contains the dependency-free frontend. Questions are independent. Answers disappear on reload unless saved. Saved memories participate in future retrieval.
- The index rebuilds per query and graph construction is quadratic in entry count. This design targets small personal collections. Memory and graph quality degrade on large collections.
- Data lives in unencrypted desk.sqlite or the path in NEURO_DB. Use trusted files on a trusted machine. Keep the server bound to loopback. There is no multi-user authentication. The API requires the X-NeuroDesk header with value 1 as a browser cross-origin safeguard.

## Verification

Run `python -m unittest -v`. Tests use temporary databases and mocked model responses. They cover page attribution, source isolation, empty evidence, graph links, task state, deletion, malformed files, request validation, summary ranking, generation fallback and citation rejection.


## Browser demo and model checks

The public demo uses six original sample passages and browser-local cards. Preset results are computed ahead of time. Custom questions use keyword overlap. Uploads, model inference and private notes stay in the local app. Run `python -m demo.build` from this directory with MiniLM installed to rebuild the preset data. Open demo/index.html to try the static version.

For a live generation smoke test, run `ollama pull qwen2.5:1.5b`, set NEURO_MODEL to qwen2.5:1.5b and run `python check_ollama.py` with Ollama running. Both answer and reviewed report returned the expected electric field evidence and [1] citation in a local CPU test. The script fails if either path falls back to excerpts.
