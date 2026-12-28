# ShopNest RAG AI

Retrieval-augmented e-commerce support: answers customer questions **only** from
policy/product documents, with chunk-level citations, a faithfulness
(groundedness) check on every claim, refusal when there is no evidence, and an
EvalForge-style evaluation set with planted wrong answers.

**Mock mode is the default and needs no API key, no account, and no spend.**
Mock embeddings and the extractive mock answer are labelled as mock everywhere
in the UI and API responses.

## Who it is for

- E-commerce support / CX teams who want a bot that answers from approved
  policy and product content instead of inventing prices, dates, or policies.
- AI Product Managers who must prove to stakeholders that a support bot is
  grounded — with citations, retrieval scores, and eval metrics, not vibes.

## What it does

1. **Ingest** — 6 sample ShopNest documents (returns, shipping, warranty,
   loyalty/gift cards, AuroraTrail shoes, NestHome purifier), plus upload
   (`.txt/.md/.csv/.json`) or paste your own documents.
2. **Semantic chunking preview** — heading/paragraph aware, splits on topic
   shift or size cap (~520 chars), one-sentence overlap; preview every chunk
   with char/token counts and download them as JSON.
3. **Embeddings** — deterministic hashed bag-of-words vectors (384-d, synonym
   expansion on queries) in mock mode, clearly labelled; a real
   OpenAI-compatible embeddings API is used automatically if
   `EMBEDDING_API_KEY` is set in the environment.
4. **Hybrid search, 4 selectable modes** (default: hybrid+rerank):
   - **Vector only** — cosine similarity over embeddings (mock hash,
     labelled, or real API). Matches wording/synonyms; dilutes exact codes.
   - **BM25 only** — proper BM25 keyword retrieval (Robertson IDF,
     k1=1.2, b=0.75, no synonym expansion). Exact product codes, numbers
     and rare terms win here; paraphrases with no shared terms miss.
   - **Hybrid (RRF)** — both rankings fused with Reciprocal Rank Fusion
     (score = Σ 1/(60+rank)). Rank-based, so no score normalisation is
     needed between unbounded BM25 and cosine in [-1, 1].
   - **Hybrid + rerank** — the fused candidate pool (3× top-k) is rescored
     by a **heuristic lexical reranker** (exact phrase, plain + IDF-weighted
     term coverage, number match, title match, term proximity). It is
     cross-encoder-*style* (rescore a small pool with richer features) but
     purely lexical — **not a neural cross-encoder**, and labelled as such
     everywhere. If `RERANK_API_KEY` is set, a Cohere-compatible `/rerank`
     endpoint is called instead, with labelled fallback to the heuristic.
   Every hit shows its vector score/rank, BM25 score/rank + matched terms,
   RRF score/rank, rerank score + feature breakdown, and rank movement
   from reranking — so you can see *why* each chunk ranked where it did.
5. **Refusal gate** — driven by an evidence score, never by RRF/rerank
   scores (rank-based scores are always ≈2/61 for the top hit, even for a
   nonsense query). Vector-only: top cosine. BM25-only: normalised BM25
   evidence, `score/(score+3) × √(term coverage)`, so one incidental word
   ("medical" in a purifier doc) cannot pass an out-of-scope question.
   Hybrid modes: max of the two, so an exact code match can pass on BM25
   strength and a paraphrase on vector strength. Below the threshold
   (default 0.20, adjustable in the UI) the app refuses instead of guessing.
6. **Grounded answer with citations** — extractive best-evidence sentences in
   mock mode; if `ANTHROPIC_API_KEY` is set, Claude synthesises the answer
   from the retrieved evidence only, with `[n]` citations. (Anthropic offers
   no embeddings endpoint, so embeddings and generation are separate
   abstractions on purpose.)
7. **Faithfulness / groundedness check** — every answer sentence is checked
   for token overlap with the evidence; every number must appear in a
   closely-matching evidence sentence; negation flips ("cannot" → "can
   always") are flagged. Unsupported claims are listed, not hidden.
8. **Evaluation + mode comparison** — 12-case golden set (9 answerable,
   3 must-refuse), each with a planted wrong answer the checker must catch,
   run through **all four retrieval modes**. Per-mode table + bar chart:
   Recall@k, MRR, refusal accuracy, false refusals, overall accuracy,
   keyword answer rate, average faithfulness, planted-error detection,
   average latency. Case detail follows the selected mode. Downloadable
   JSON. Honest small-sample labelling in the UI: 9 answerable cases means
   one case ≈ 11 Recall points, and every mode currently saturates this
   set (100% across the board) — that is a regression check, not proof the
   modes are equal in general. The differences show on harder queries
   (exact codes → BM25; paraphrases → vector), which the tests demonstrate
   and a real ticket set would measure.
9. **Architecture diagram section** in the UI, responsive emerald/cream
   retail design (distinct from PRDForge amber and EvalForge indigo).

## How success is measured

- Retrieval Recall@k, MRR, refusal accuracy and latency **per retrieval
  mode** on a golden question set — mode choice is a measured decision,
  not a default you never revisit.
- Faithfulness score per answer; unsupported-claim rate.
- Refusal accuracy on out-of-scope questions; zero false refusals in-scope.
- Planted-error detection rate before any release.
- In production (not in this local build): deflection rate, CSAT, escalation
  rate, cost per resolved ticket.

## Creation steps (how this was built)

1. Defined the product contract: grounded answers, citations, refusal,
   faithfulness, eval — before any UI.
2. Wrote sample policy/product documents with concrete numbers (30 days,
   €4.95, €50 free-shipping threshold…) so hallucinations are detectable.
3. Built the core engine (`lib/rag.js`): semantic chunker, mock hash
   embeddings with synonym expansion, cosine search, refusal gate, extractive
   answerer, faithfulness checker, eval runner.
3b. Upgraded to hybrid search: BM25 (IDF, k1/b) alongside vector search,
   RRF fusion, a labelled heuristic lexical reranker (optional real rerank
   API via env), a 4-mode selector, per-hit score breakdowns, an
   evidence-score refusal gate that works per mode, and a per-mode eval
   comparison (Recall@k / MRR / refusal / latency). Tests cover the BM25
   exact-code win over vector, RRF arithmetic, rerank ordering, refusal in
   every mode, and the comparison metrics shape.
4. Tuned honestly against the eval set: fixed decimal sentence-splitting
   (4.95), IDF-weighted sentence selection, numeric-context checking (catches
   "express delivery = €4.95" price swaps), negation-flip detection, and the
   refusal threshold.
5. Added the real-provider abstraction (embeddings API + Claude) behind
   environment variables, with labelled fallback to mock on any failure.
6. Built the Next.js UI (ask / document shelf / chunk preview / eval /
   architecture) and the `/api/rag` route (`preview` | `query` | `eval`).
7. Verified: unit/smoke tests, production build, live local server smoke test
   (citation query + refusal + eval over HTTP).

## Tech stack

- Next.js 15 (App Router) + React 19, plain JavaScript, no other dependencies.
- `lib/rag.js` — chunking, embeddings, BM25, cosine search, RRF fusion,
  heuristic/real reranking, answer, faithfulness, per-mode eval.
- `app/api/rag/route.js` — stateless API; corpus travels with each request.
- `app/page.js` + `app/globals.css` — responsive UI, no CSS framework.
- Optional providers via env only: OpenAI-compatible embeddings API,
  Anthropic Claude for answer synthesis, Cohere-compatible rerank API.
  No keys in code or repo (see `.env.example`).

## How it works

```
Documents → semantic chunks ─┬→ embeddings → cosine ranking ─┐
                             └→ BM25 index → keyword ranking ┤
                                    RRF fusion (k=60) → candidate pool
                                    → rerank (heuristic lexical, labelled /
                                      real rerank API if key set)
   → evidence score < threshold ? refuse   (never RRF score)
   → grounded answer (extractive mock / Claude) with [n] citations
   → faithfulness check (overlap + numbers + negation)
   → evaluation set × 4 modes, with planted wrong answers
```

## How to explain this in an interview

- **Why hybrid?** "Vector search matches meaning but dilutes exact terms —
  product codes, prices, model numbers. BM25 with IDF nails exact terms
  but misses paraphrases. Support questions contain both, so I run both
  retrievers and fuse the rankings."
- **Why RRF?** "BM25 scores are unbounded and cosine is in [-1, 1];
  normalising them is fragile. RRF only uses ranks — `Σ 1/(60+rank)` — so
  a chunk both retrievers like beats a chunk only one loves."
- **Why rerank, and what's honest about mine?** "First-stage retrieval
  optimises recall over the whole corpus; a reranker rescores a small
  pool with richer query↔chunk features. Production uses a neural
  cross-encoder. Mine, without a key, is a labelled heuristic lexical
  reranker — phrase, coverage, number match, proximity — and I say so in
  the UI. With `RERANK_API_KEY` set it calls a real rerank API."
- **How does refusal work with hybrid?** "Not on the RRF score — that's
  rank-based, so the top hit always scores about 2/61 even for nonsense.
  Refusal uses an evidence score: top cosine, normalised BM25
  (`score/(score+3) × √coverage`), or the max of both in hybrid modes."
- **How did you choose the default mode?** "I measure all four modes on a
  golden set — Recall@k, MRR, refusal accuracy, latency. On my 12-case
  set they tie at 100%, which tells me the set is saturated, not that the
  modes are equal; the exact-code test shows where BM25 wins and vector
  loses. Next step is a bigger set from real tickets before claiming a
  winner."
- **Trade-off I can name:** "RRF can dilute a single retriever's
  exact-match win — BM25 alone ranks the ZX4711 code chunk first in my
  test where hybrid does not. That's the recall/precision trade-off the
  mode comparison exists to expose."


Run it:

```bash
npm install
npm run dev        # http://localhost:3000  (mock mode, no key needed)
npm test           # core engine tests
npm run build && npm start
```

Optional real providers (copy `.env.example` to `.env.local`, never commit keys):

```bash
ANTHROPIC_API_KEY=...        # Claude answer synthesis
EMBEDDING_API_KEY=...        # real embeddings (OpenAI-compatible endpoint)
EMBEDDING_MODEL=text-embedding-3-small
RERANK_API_KEY=...           # real reranker (Cohere-compatible /rerank)
RERANK_MODEL=rerank-v3.5
```

## Costs

- Mock mode: €0. No accounts, no API calls, nothing leaves the machine.
- Real mode (estimates, verify current provider pricing): embeddings for a
  small corpus are fractions of a cent per document set; Claude synthesis is
  roughly a cent or less per answer at this prompt size. Set a provider spend
  limit before any public deployment.

## Honest limits

- Mock hash embeddings match words/synonyms, not meaning. They prove the
  pipeline; they are not a neural embedding model and will miss paraphrases a
  real model would catch. BM25 is real keyword search but equally cannot
  match a paraphrase with no shared terms.
- The default reranker is a heuristic lexical scorer, **not a neural
  cross-encoder**: it cannot judge semantic relevance, and its weights are
  hand-set, not learned. A real rerank API is used only with a key.
- RRF fusion can dilute one retriever's exact-match win (demonstrated in
  tests: BM25-only ranks the product-code chunk first, hybrid does not).
- The mode comparison saturates at 100% for every mode on the 12-case set;
  per-mode differences need a larger, harder golden set (exact codes,
  paraphrases, real tickets) before any mode can be claimed better.
- Mock answers are extractive evidence sentences — accurate and cited, but
  not fluent LLM prose.
- The faithfulness checker is lexical + numeric + negation based, not a human
  or LLM judge. "Flagged" means *review this*, not *certainly wrong*; a
  combined-facts sentence can be flagged conservatively.
- The 12-case eval set is hand-built around the sample documents and the
  engine was tuned against it — 100% on it is a regression check, **not**
  proof of generalisation. Expand it with real support tickets before
  trusting it.
- No database, login, persistent vector store, or multi-tenancy in this
  build; the corpus lives in the browser session and is sent per request.
- Uploads accept text-like files only (`.txt/.md/.csv/.json`); PDF/Word
  extraction is roadmap, not built.
- Not deployed. Deployment, accounts, and any spend need the owner's explicit
  go-ahead.
