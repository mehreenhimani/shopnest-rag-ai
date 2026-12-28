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
4. **Vector search** — cosine similarity, top-k retrieval with visible scores.
5. **Refusal gate** — if the top score is below the threshold (default 0.20,
   adjustable in the UI), the app refuses instead of guessing.
6. **Grounded answer with citations** — extractive best-evidence sentences in
   mock mode; if `ANTHROPIC_API_KEY` is set, Claude synthesises the answer
   from the retrieved evidence only, with `[n]` citations. (Anthropic offers
   no embeddings endpoint, so embeddings and generation are separate
   abstractions on purpose.)
7. **Faithfulness / groundedness check** — every answer sentence is checked
   for token overlap with the evidence; every number must appear in a
   closely-matching evidence sentence; negation flips ("cannot" → "can
   always") are flagged. Unsupported claims are listed, not hidden.
8. **Evaluation** — 12-case golden set (9 answerable, 3 must-refuse), each
   with a planted wrong answer the checker must catch. Metrics: overall
   accuracy, Retrieval Recall@k, MRR, keyword answer rate, refusal accuracy,
   false refusals, average faithfulness, citation coverage, planted-error
   detection. Downloadable as JSON.
9. **Architecture diagram section** in the UI, responsive emerald/cream
   retail design (distinct from PRDForge amber and EvalForge indigo).

## How success is measured

- Retrieval Recall@k and MRR on a golden question set.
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
- `lib/rag.js` — chunking, embeddings, cosine search, answer, faithfulness, eval.
- `app/api/rag/route.js` — stateless API; corpus travels with each request.
- `app/page.js` + `app/globals.css` — responsive UI, no CSS framework.
- Optional providers via env only: OpenAI-compatible embeddings API,
  Anthropic Claude for answer synthesis. No keys in code or repo.

## How it works

```
Documents → semantic chunks → embeddings → cosine top-k
   → top score < threshold ? refuse
   → grounded answer (extractive mock / Claude) with [n] citations
   → faithfulness check (overlap + numbers + negation)
   → evaluation set with planted wrong answers
```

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
  real model would catch.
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
