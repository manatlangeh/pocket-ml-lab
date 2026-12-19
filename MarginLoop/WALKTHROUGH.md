# MarginLoop interview walkthrough

## A two-minute demonstration

1. Open the [browser demo](https://marginloop-manatlangeh.wakingchalk64.chatgpt.site). Choose **Optics**. Explain why “bend” can retrieve a sentence about refraction. The demo replays rankings computed by the Python app for six fixed questions. Type “resistor” to demonstrate the simpler keyword path.
2. Select **Make flashcard**. Answer aloud before revealing the passage. Choose **Got it**. The browser stores a date locally. The desktop version uses SQLite and checks the excerpt against the source page.
3. Switch to the local app to demonstrate a new PDF. Ask a question, inspect the cited page and compare its wording with the generated answer. Use a document you can share.

## Trace a request through the source

- [ui/app.js](ui/app.js) sends the question and optional document ID. [main.py](main.py) filters the collection before ranking, so an excluded document cannot appear in the results.
- [engine.py](engine.py) splits pages into passages. Character n-grams help match spelling variations. [semantic.py](semantic.py) uses MiniLM to represent meaning. It averages non-padding token vectors and normalizes them so their dot product measures cosine similarity.
- For small collections the score is 0.42 times lexical similarity plus 0.58 times the positive part of semantic similarity minus 0.20 (the offset applies inside the semantic term). These are heuristics. The ranker limits each source to two passages to avoid a single long PDF dominating results.
- Ollama can write a response and review a report. If no numbered citation is found or a recognized reference points outside the evidence list, inspect the fallback logic in engine.py. A valid citation number alone cannot prove a claim.
- The card API checks for an exact substring on the specified page. A unique database constraint prevents duplicate cards. A write transaction rechecks the due date before advancing the schedule so two simultaneous clicks cannot advance it twice.

## Practice questions

**Why keep a local version?** It runs on personal notes without a shared server. It lacks account isolation, so exposing the local API would put private notes at risk.

**What failed during testing?** Qwen initially omitted numbered references on the capacitor question. The app returned the excerpts instead. Adding an explicit citation example and placing the question after the evidence produced a cited response in both modes. Run check_ollama.py to repeat the test. One question cannot establish reliability.

**How would you scale it?** Persist passage embeddings when importing documents, key them by model version and passage content, and invalidate them on deletion. Measure indexing time, search latency and retrieval quality before replacing exact search.

**How strong is the evaluation?** Six hand-written questions are a smoke test. A better evaluation would use unseen chapters, multiple plausible passages, unanswerable questions and independent labels. Track top-1 accuracy, recall at five and false answers when no evidence exists.

## Make a change yourself

Add an example about total internal reflection to evaluate.py. Predict which passage the system will retrieve, run both rankers and inspect the mistakes. Write down what surprised you. In interviews, distinguish AI-assisted implementation from changes and experiments you completed personally.
