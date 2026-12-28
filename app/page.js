"use client";
import { useCallback, useEffect, useState } from "react";

const PRESETS = [
  "How many days do I have to return an unused item?",
  "When is standard delivery free?",
  "How often should I replace the NestHome filter and what does it cost?",
  "Are the AuroraTrail shoes waterproof and how much do they weigh?",
  "What is the weather forecast for Munich tomorrow?",
];
const MODES = [
  ["vector", "Vector only", "Cosine over mock hash embeddings (labelled) — wording & synonyms"],
  ["bm25", "BM25 only", "Exact keyword match with IDF — product codes, numbers, rare terms"],
  ["hybrid", "Hybrid RRF", "BM25 + vector rankings fused by Reciprocal Rank Fusion (k=60)"],
  ["hybrid-rerank", "Hybrid + rerank", "RRF pool rescored by a heuristic lexical reranker (not a neural cross-encoder)"],
];
const ARCH = [
  ["1 · Ingest", "Upload / paste / sample policy & product docs"],
  ["2 · Semantic chunking", "Headings + paragraphs, topic-shift splits, 1-sentence overlap"],
  ["3 · Embeddings", "Mock hash vectors (labelled) or real API embeddings if a key is set"],
  ["4 · BM25 keyword search", "Proper BM25 (IDF, k1=1.2, b=0.75) — exact codes & numbers vector search dilutes"],
  ["5 · Vector search", "Cosine similarity over embeddings — wording and synonym match"],
  ["6 · RRF fusion", "Reciprocal Rank Fusion (k=60) combines both rankings, no score normalisation needed"],
  ["7 · Reranking", "Heuristic lexical reranker (phrase, coverage, numbers, proximity) — labelled, not a neural cross-encoder; real rerank API if a key is set"],
  ["8 · Refusal gate", "Evidence score below threshold → refuse, never guess (RRF scores never drive refusal)"],
  ["9 · Grounded answer", "Extractive mock, or Claude with evidence-only prompt if key set"],
  ["10 · Citations + faithfulness", "Every claim cited; numbers & negation hard-checked vs evidence"],
  ["11 · Evaluation", "Golden set across all 4 retrieval modes, planted wrong answers, Recall@k / MRR / refusal / latency"],
];

export default function Page() {
  const [docs, setDocs] = useState([]);
  const [chunks, setChunks] = useState([]);
  const [question, setQuestion] = useState(PRESETS[0]);
  const [topK, setTopK] = useState(4);
  const [threshold, setThreshold] = useState(0.2);
  const [result, setResult] = useState(null);
  const [evalResult, setEvalResult] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [pasteTitle, setPasteTitle] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [mode, setMode] = useState("checking mode…");
  const [retrievalMode, setRetrievalMode] = useState("hybrid-rerank");

  const post = useCallback(async (body) => {
    const res = await fetch("/api/rag", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Request failed");
    return data;
  }, []);

  const preview = useCallback(async (d) => {
    const data = await post({ action: "preview", docs: d });
    setChunks(data.chunks);
  }, [post]);

  const ask = useCallback(async (q, d, k = topK, t = threshold, m = retrievalMode) => {
    setBusy("ask"); setError("");
    try { setResult(await post({ action: "query", question: q, docs: d, topK: k, threshold: t, mode: m })); }
    catch (e) { setError(e.message); } finally { setBusy(""); }
  }, [post, topK, threshold, retrievalMode]);

  useEffect(() => {
    (async () => {
      try {
        const meta = await (await fetch("/api/rag")).json();
        setMode(`${meta.mode} · generator: ${meta.generator}`);
        setDocs(meta.sampleDocs);
        await preview(meta.sampleDocs);
        await ask(PRESETS[0], meta.sampleDocs, 4, 0.2, meta.defaultMode || "hybrid-rerank");
      } catch (e) { setError(e.message); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function addDocs(newDocs) {
    const merged = [...docs, ...newDocs];
    setDocs(merged); await preview(merged);
  }
  async function onUpload(e) {
    const files = [...e.target.files];
    const loaded = [];
    for (const f of files) {
      const text = await f.text();
      loaded.push({ id: f.name.replace(/\W+/g, "-").toLowerCase() + "-" + Date.now(), title: f.name, kind: "uploaded", text });
    }
    if (loaded.length) await addDocs(loaded);
    e.target.value = "";
  }
  async function runEval() {
    setBusy("eval"); setError("");
    try { setEvalResult(await post({ action: "eval", docs, topK })); }
    catch (e) { setError(e.message); } finally { setBusy(""); }
  }
  function download(name, obj) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }));
    a.download = name; a.click(); URL.revokeObjectURL(a.href);
  }

  return (
    <main>
      <header className="topbar">
        <div className="brand"><span className="nest" aria-hidden>◍</span> ShopNest <em>RAG AI</em></div>
        <nav><a href="#ask">Ask</a><a href="#corpus">Documents</a><a href="#eval">Evaluation</a><a href="#architecture">Architecture</a></nav>
      </header>

      <section className="hero">
        <div>
          <p className="eyebrow">E-commerce support · retrieval-augmented generation</p>
          <h1>Support answers that show their receipts.</h1>
          <p className="lede">ShopNest RAG AI answers customer questions <strong>only</strong> from your policy and product documents — with chunk-level citations, a faithfulness check on every claim, and a polite refusal when the documents contain no evidence.</p>
          <div className="badges">
            <span className="badge mock">Mock mode works with no API key</span>
            <span className="badge">Hybrid search: BM25 + vector + RRF + rerank</span>
            <span className="badge">{mode}</span>
          </div>
          <ol className="steps">
            <li><b>1.</b> Use the sample ShopNest docs, or upload / paste your own.</li>
            <li><b>2.</b> Preview how documents are semantically chunked.</li>
            <li><b>3.</b> Ask a question — switch retrieval modes and compare BM25 / vector / RRF / rerank scores per chunk.</li>
            <li><b>4.</b> Run the evaluation set across all four modes, including planted wrong answers.</li>
          </ol>
        </div>
        <div className="heroCard" aria-label="At a glance">
          <h2>The shelf, at a glance</h2>
          <div className="statGrid">
            <div><strong>{docs.length}</strong><span>documents</span></div>
            <div><strong>{chunks.length}</strong><span>semantic chunks</span></div>
            <div><strong>4 modes</strong><span>vector · BM25 · hybrid · +rerank</span></div>
            <div><strong>{threshold.toFixed(2)}</strong><span>refusal threshold</span></div>
          </div>
          <p className="note">Mock embeddings are deterministic hashed bag-of-words vectors — useful for proving the pipeline, <b>not</b> a neural embedding model. BM25 keyword search is real (exact terms, IDF-weighted). The default reranker is a <b>heuristic lexical reranker, not a neural cross-encoder</b>. Set real embedding / rerank keys in the environment and the same pipeline uses them; the UI always labels which ran.</p>
        </div>
      </section>

      {error && <p className="error" role="alert">{error}</p>}

      <section id="ask" className="panel">
        <h2>Ask the documents</h2>
        <div className="presets">{PRESETS.map((p) => (
          <button key={p} className="chip" onClick={() => { setQuestion(p); ask(p, docs); }}>{p}</button>))}
        </div>
        <label className="field">Customer question
          <textarea rows={2} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="e.g. Can I return personalised items?" />
        </label>
        <div className="modePicker" role="radiogroup" aria-label="Retrieval mode">
          {MODES.map(([value, label, desc]) => (
            <button key={value} role="radio" aria-checked={retrievalMode === value}
              className={retrievalMode === value ? "modeBtn active" : "modeBtn"}
              onClick={() => { setRetrievalMode(value); if (docs.length) ask(question, docs, topK, threshold, value); }}>
              <b>{label}</b><span>{desc}</span>
            </button>))}
        </div>
        <div className="controls">
          <label>Top-k chunks <input type="number" min="1" max="8" value={topK} onChange={(e) => setTopK(+e.target.value)} /></label>
          <label>Refusal threshold (evidence score) <b>{threshold.toFixed(2)}</b>
            <input type="range" min="0" max="0.6" step="0.01" value={threshold} onChange={(e) => setThreshold(+e.target.value)} /></label>
          <button className="primary" disabled={busy === "ask" || !docs.length} onClick={() => ask(question, docs)}>
            {busy === "ask" ? "Searching…" : "Search & answer"}</button>
        </div>

        {result && (
          <div className={result.refused ? "answer refused" : "answer"}>
            <div className="answerHead">
              <h3>{result.refused ? "Refused — no evidence in the documents" : "Grounded answer"}</h3>
              <span className="pill">{result.modeLabel}</span>
              <span className="pill">evidence score {result.topScore} / threshold {result.threshold}</span>
              {result.retrieval && <span className="pill">top cosine {result.retrieval.topVectorScore} · top BM25 {result.retrieval.topBm25Score} (normalised {result.retrieval.bm25Evidence})</span>}
              <span className="pill">faithfulness {result.faithfulness.score}/100</span>
              <span className="pill">{result.embeddingMode}</span>
              <span className="pill">{result.generator}</span>
              <span className="pill">{result.latencyMs} ms</span>
            </div>
            <p className="answerText">{result.answer}</p>
            {result.warning && <p className="warn">{result.warning}</p>}
            {!!result.citations.length && <p className="cites">Citations: {result.citations.map((c) =>
              <span key={c.n} className="cite">[{c.n}] {c.title} · {c.chunkId} · score {c.score}</span>)}</p>}
            {!!result.faithfulness.unsupported?.length && (
              <div className="warn"><b>Unsupported claims flagged:</b>
                <ul>{result.faithfulness.unsupported.map((u, i) => <li key={i}>“{u.sentence}” (overlap {u.overlap}{u.unsupportedNumbers.length ? `, unsupported numbers: ${u.unsupportedNumbers.join(", ")}` : ""})</li>)}</ul>
              </div>)}
            <h4>Retrieved chunks — every score, side by side</h4>
            <p className="note">Ordering score for this mode is shown first in each card. Reranker: {result.reranker}. Refusal rule: {result.retrieval?.refusalRule}.</p>
            <div className="hits">{result.hits.map((h, i) => (
              <article key={h.id} className="hit">
                <header><b>[{i + 1}] {h.title}</b><code>{h.id}</code><span className="finalScore">{h.score}</span></header>
                <div className="scoreGrid">
                  <div><span>Vector (mock hash)</span><b>{h.vectorScore}</b><small>rank #{h.vectorRank}</small></div>
                  <div><span>BM25 keyword</span><b>{h.bm25Score}</b><small>rank #{h.bm25Rank}</small></div>
                  <div><span>RRF fusion</span><b>{h.rrfScore}</b><small>rank #{h.rrfRank}</small></div>
                  <div><span>Rerank (heuristic)</span><b>{h.rerankScore ?? "—"}</b>
                    <small>{result.mode === "hybrid-rerank"
                      ? (h.rankMovement > 0 ? `moved up ${h.rankMovement}` : h.rankMovement < 0 ? `moved down ${-h.rankMovement}` : "rank unchanged")
                      : "shown, not ordering"}</small></div>
                </div>
                {h.rerankBreakdown && <p className="breakdown">Rerank features — coverage {h.rerankBreakdown.coverage} (IDF-weighted {h.rerankBreakdown.weightedCoverage}) · phrase {h.rerankBreakdown.phrase} · number {h.rerankBreakdown.number} · title {h.rerankBreakdown.title} · proximity {h.rerankBreakdown.proximity}</p>}
                {!!h.matchedTerms?.length && <p className="breakdown">BM25 matched terms: {h.matchedTerms.join(", ")}</p>}
                <p>{h.text}</p>
              </article>))}
            </div>
          </div>
        )}
      </section>

      <section id="corpus" className="panel">
        <h2>Document shelf</h2>
        <p className="note">Sample ShopNest policy &amp; product documents are loaded by default. Upload <code>.txt / .md / .csv / .json</code> files or paste text — everything is processed in this session only; nothing is stored or sent anywhere in mock mode.</p>
        <div className="docGrid">{docs.map((d) => (
          <article key={d.id} className="doc">
            <span className="kind">{d.kind}</span><h3>{d.title}</h3>
            <p>{d.text.replace(/^#.*$/m, "").trim().slice(0, 160)}…</p>
            <button className="ghost" onClick={async () => { const rest = docs.filter((x) => x.id !== d.id); setDocs(rest); if (rest.length) await preview(rest); else setChunks([]); }}>Remove</button>
          </article>))}
        </div>
        <div className="addGrid">
          <label className="field">Upload documents
            <input type="file" multiple accept=".txt,.md,.csv,.json,text/plain" onChange={onUpload} /></label>
          <div>
            <label className="field">Paste a document — title
              <input value={pasteTitle} onChange={(e) => setPasteTitle(e.target.value)} placeholder="e.g. Black Friday Sale Terms" /></label>
            <label className="field">Text
              <textarea rows={4} value={pasteText} onChange={(e) => setPasteText(e.target.value)} placeholder="Paste policy or product text here…" /></label>
            <button className="primary" disabled={pasteText.trim().length < 20}
              onClick={async () => { await addDocs([{ id: "pasted-" + Date.now(), title: pasteTitle || "Pasted document", kind: "pasted", text: pasteText }]); setPasteText(""); setPasteTitle(""); }}>
              Add &amp; chunk</button>
          </div>
        </div>
        <details>
          <summary>Semantic chunking preview — {chunks.length} chunks</summary>
          <div className="chunkList">{chunks.map((c) => (
            <article key={c.id} className="chunk">
              <header><code>{c.id}</code><span>{c.chars} chars · ~{c.estTokens} tokens · {c.sentences} sentences</span></header>
              <p>{c.text}</p>
            </article>))}
          </div>
          <button className="ghost" onClick={() => download("shopnest-chunks.json", chunks)}>Download chunks JSON</button>
        </details>
      </section>

      <section id="eval" className="panel">
        <h2>Evaluation — mode comparison on a golden set</h2>
        <p className="note">12 hand-built cases: 9 answerable, 3 that must be refused, run through <b>all four retrieval modes</b>. Each case also carries a <b>planted wrong answer</b> (what a hallucinating bot might say); the faithfulness checker must catch it. Catching planted errors is the checker working — a low score for the planted answer is good.</p>
        <p className="note"><b>Honest small-sample warning:</b> with 9 answerable cases, one case is ~11 Recall@k points, and this set is hand-built around the sample docs — a tie or a small gap between modes is directional only, not proof one mode generalises better. Latency is local mock-mode timing on a tiny corpus.</p>
        <button className="primary" disabled={busy === "eval" || !docs.length} onClick={runEval}>
          {busy === "eval" ? "Running all 4 modes…" : "Run evaluation (all modes)"}</button>
        {evalResult && (() => {
          const detail = evalResult.modes?.find((m) => m.mode === retrievalMode) || evalResult;
          const detailMetrics = detail.metrics, detailRows = detail.rows;
          return (<>
          <h3>Vector vs BM25 vs hybrid vs hybrid+rerank</h3>
          <div className="tableWrap"><table>
            <thead><tr><th>Mode</th><th>Recall@{evalResult.topK}</th><th>MRR</th><th>Refusal accuracy</th><th>False refusals</th><th>Overall</th><th>Keyword answers</th><th>Avg faithfulness</th><th>Planted caught</th><th>Avg latency</th></tr></thead>
            <tbody>{(evalResult.modes || []).map((m) => (
              <tr key={m.mode} className={m.mode === retrievalMode ? "activeRow" : ""}>
                <td><b>{MODES.find(([v]) => v === m.mode)?.[1] || m.mode}</b><br /><small className="planted">{m.modeLabel}</small></td>
                <td>{m.metrics.retrievalRecallAtK}%</td><td>{m.metrics.mrr}</td>
                <td>{m.metrics.refusalAccuracy}%</td><td>{m.metrics.falseRefusals}</td>
                <td>{m.metrics.overallAccuracy}%</td><td>{m.metrics.keywordAnswerRate}%</td>
                <td>{m.metrics.avgFaithfulness}/100</td>
                <td>{m.metrics.plantedDetectedCount}/{m.metrics.cases}</td>
                <td>{m.metrics.avgLatencyMs} ms</td>
              </tr>))}
            </tbody></table></div>
          <div className="compareChart" aria-label="Mode comparison chart">
            {(evalResult.modes || []).map((m) => (
              <div key={m.mode} className="compareRow">
                <span>{MODES.find(([v]) => v === m.mode)?.[1] || m.mode}</span>
                {[["Recall", m.metrics.retrievalRecallAtK], ["MRR×100", Math.round(m.metrics.mrr * 100)], ["Refusal", m.metrics.refusalAccuracy]].map(([label, v]) => (
                  <div key={label} className="compareBar"><small>{label} {v}%</small>
                    <div className="bar"><i style={{ width: `${Math.max(2, v)}%` }} /></div></div>))}
              </div>))}
          </div>
          <p className="note">{evalResult.sampleNote}</p>
          <p className="note">Embedding mode: {evalResult.embeddingMode} · Reranker: {evalResult.reranker}</p>
          <h3>Case detail — {MODES.find(([v]) => v === detail.mode)?.[1] || detail.mode} (switch retrieval mode above to inspect another mode)</h3>
          <div className="metricGrid">
            {[["Overall accuracy", detailMetrics.overallAccuracy + "%"],
              ["Retrieval Recall@" + evalResult.topK, detailMetrics.retrievalRecallAtK + "%"],
              ["MRR", detailMetrics.mrr],
              ["Keyword answer rate", detailMetrics.keywordAnswerRate + "%"],
              ["Refusal accuracy", detailMetrics.refusalAccuracy + "%"],
              ["False refusals", detailMetrics.falseRefusals],
              ["Avg faithfulness", detailMetrics.avgFaithfulness + "/100"],
              ["Citation coverage", detailMetrics.citationCoverage + "%"],
              ["Planted wrong detected", `${detailMetrics.plantedDetectedCount}/${detailMetrics.cases} (${detailMetrics.plantedWrongDetection}%)`],
            ].map(([k, v]) => <div key={k} className="metric"><strong>{v}</strong><span>{k}</span></div>)}
          </div>
          <div className="tableWrap"><table>
            <thead><tr><th>Case</th><th>Question</th><th>Expected</th><th>Rank</th><th>Evidence score</th><th>Faithfulness</th><th>Planted wrong caught?</th><th>Result</th></tr></thead>
            <tbody>{detailRows.map((r) => (
              <tr key={r.id}>
                <td>{r.id}</td><td>{r.q}<br /><small className="planted">Planted: “{r.plantedWrong}”</small></td>
                <td>{r.shouldRefuse ? "refuse" : r.expectDoc}</td><td>{r.rank ?? "—"}</td><td>{r.topScore}</td>
                <td>{r.faithfulness}/100</td><td>{r.plantedDetected ? "yes" : "NO"}</td>
                <td className={r.correct ? "ok" : "bad"}>{r.correct ? "pass" : "FAIL"}</td>
              </tr>))}
            </tbody></table></div>
          <button className="ghost" onClick={() => download("shopnest-eval-comparison.json", evalResult)}>Download evaluation comparison JSON</button>
        </>); })()}
      </section>

      <section id="architecture" className="panel">
        <h2>Architecture</h2>
        <div className="arch">{ARCH.map(([t, d], i) => (
          <div key={t} className="archStep"><b>{t}</b><span>{d}</span>{i < ARCH.length - 1 && <i aria-hidden>→</i>}</div>))}
        </div>
        <div className="twoCol">
          <div><h3>Who it is for</h3><p>E-commerce support and CX teams who need a bot that answers from approved policy/product content — and product managers who must prove, with citations and eval metrics, that it does not invent prices, dates or policies.</p>
          <h3>How success is measured</h3><ul>
            <li>Retrieval Recall@k, MRR, refusal accuracy and latency per retrieval mode (vector / BM25 / hybrid / hybrid+rerank) on a golden question set</li>
            <li>Faithfulness / groundedness of every answer sentence</li>
            <li>Refusal accuracy on out-of-scope questions, with zero false refusals on in-scope ones</li>
            <li>Planted-error detection rate before any release</li>
            <li>In production: deflection rate, CSAT, and escalation rate (not measured in this local build)</li></ul></div>
          <div><h3>Honest limits</h3><ul>
            <li>Mock hash embeddings match words and synonyms, not meaning — real embeddings need a provider key. BM25 is real keyword search, but it cannot match paraphrases with no shared terms.</li>
            <li>The reranker is a heuristic lexical scorer (phrase / coverage / numbers / proximity), <b>not a neural cross-encoder</b> — it cannot judge semantic relevance the way a trained reranker can. A real rerank API is used only if a key is set.</li>
            <li>RRF fusion can dilute a single retriever's exact-match win (e.g. BM25 alone can rank a product-code chunk first where hybrid does not) — that trade-off is exactly what the mode comparison is for.</li>
            <li>Mock answers are extractive (best evidence sentences), not fluent LLM prose.</li>
            <li>Faithfulness is a lexical + numeric + negation checker, not a human judge; flagged means “review”, not “certainly wrong”.</li>
            <li>Corpus lives in the browser session; there is no database, login, or persistent vector store in this build.</li>
            <li>The 12-case eval set is hand-built around the sample docs and every mode currently saturates it — expand it with real tickets (including exact-code and paraphrase queries) before trusting mode differences.</li></ul></div>
        </div>
      </section>

      <footer>ShopNest RAG AI · local portfolio build · mock mode: no accounts, no spend, no data leaves this machine.</footer>
    </main>
  );
}
