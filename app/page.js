"use client";
import { useCallback, useEffect, useState } from "react";

const PRESETS = [
  "How many days do I have to return an unused item?",
  "When is standard delivery free?",
  "How often should I replace the NestHome filter and what does it cost?",
  "Are the AuroraTrail shoes waterproof and how much do they weigh?",
  "What is the weather forecast for Munich tomorrow?",
];
const ARCH = [
  ["1 · Ingest", "Upload / paste / sample policy & product docs"],
  ["2 · Semantic chunking", "Headings + paragraphs, topic-shift splits, 1-sentence overlap"],
  ["3 · Embeddings", "Mock hash vectors (labelled) or real API embeddings if a key is set"],
  ["4 · Vector search", "Cosine similarity, top-k chunks with visible scores"],
  ["5 · Refusal gate", "Top score below threshold → refuse, never guess"],
  ["6 · Grounded answer", "Extractive mock, or Claude with evidence-only prompt if key set"],
  ["7 · Citations + faithfulness", "Every claim cited; numbers & negation hard-checked vs evidence"],
  ["8 · Evaluation", "Golden set, planted wrong answers, Recall@k / MRR / refusal metrics"],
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

  const ask = useCallback(async (q, d, k = topK, t = threshold) => {
    setBusy("ask"); setError("");
    try { setResult(await post({ action: "query", question: q, docs: d, topK: k, threshold: t })); }
    catch (e) { setError(e.message); } finally { setBusy(""); }
  }, [post, topK, threshold]);

  useEffect(() => {
    (async () => {
      try {
        const meta = await (await fetch("/api/rag")).json();
        setMode(`${meta.mode} · generator: ${meta.generator}`);
        setDocs(meta.sampleDocs);
        await preview(meta.sampleDocs);
        await ask(PRESETS[0], meta.sampleDocs, 4, 0.2);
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
            <span className="badge">{mode}</span>
          </div>
          <ol className="steps">
            <li><b>1.</b> Use the sample ShopNest docs, or upload / paste your own.</li>
            <li><b>2.</b> Preview how documents are semantically chunked.</li>
            <li><b>3.</b> Ask a question — inspect retrieval scores, citations and faithfulness.</li>
            <li><b>4.</b> Run the evaluation set, including planted wrong answers.</li>
          </ol>
        </div>
        <div className="heroCard" aria-label="At a glance">
          <h2>The shelf, at a glance</h2>
          <div className="statGrid">
            <div><strong>{docs.length}</strong><span>documents</span></div>
            <div><strong>{chunks.length}</strong><span>semantic chunks</span></div>
            <div><strong>384-d</strong><span>mock hash vectors</span></div>
            <div><strong>{threshold.toFixed(2)}</strong><span>refusal threshold</span></div>
          </div>
          <p className="note">Mock embeddings are deterministic hashed bag-of-words vectors — useful for proving the pipeline, <b>not</b> a neural embedding model. Set a real embedding key in the environment and the same pipeline uses real vectors; the UI always labels which mode ran.</p>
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
        <div className="controls">
          <label>Top-k chunks <input type="number" min="1" max="8" value={topK} onChange={(e) => setTopK(+e.target.value)} /></label>
          <label>Refusal threshold <b>{threshold.toFixed(2)}</b>
            <input type="range" min="0" max="0.6" step="0.01" value={threshold} onChange={(e) => setThreshold(+e.target.value)} /></label>
          <button className="primary" disabled={busy === "ask" || !docs.length} onClick={() => ask(question, docs)}>
            {busy === "ask" ? "Searching…" : "Search & answer"}</button>
        </div>

        {result && (
          <div className={result.refused ? "answer refused" : "answer"}>
            <div className="answerHead">
              <h3>{result.refused ? "Refused — no evidence in the documents" : "Grounded answer"}</h3>
              <span className="pill">top score {result.topScore} / threshold {result.threshold}</span>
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
            <h4>Retrieved chunks (cosine similarity)</h4>
            <div className="hits">{result.hits.map((h, i) => (
              <article key={h.id} className="hit">
                <header><b>[{i + 1}] {h.title}</b><code>{h.id}</code><span>{h.score}</span></header>
                <div className="bar"><i style={{ width: `${Math.max(2, Math.min(100, h.score * 160))}%` }} /></div>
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
        <h2>Evaluation — EvalForge-style golden set</h2>
        <p className="note">12 hand-built cases: 9 answerable, 3 that must be refused. Each case also carries a <b>planted wrong answer</b> (what a hallucinating bot might say); the faithfulness checker must catch it. Catching planted errors is the checker working — a low score for the planted answer is good. This is a small sample set, not proof of generalisation.</p>
        <button className="primary" disabled={busy === "eval" || !docs.length} onClick={runEval}>
          {busy === "eval" ? "Running…" : "Run evaluation"}</button>
        {evalResult && (<>
          <div className="metricGrid">
            {[["Overall accuracy", evalResult.metrics.overallAccuracy + "%"],
              ["Retrieval Recall@" + evalResult.topK, evalResult.metrics.retrievalRecallAtK + "%"],
              ["MRR", evalResult.metrics.mrr],
              ["Keyword answer rate", evalResult.metrics.keywordAnswerRate + "%"],
              ["Refusal accuracy", evalResult.metrics.refusalAccuracy + "%"],
              ["False refusals", evalResult.metrics.falseRefusals],
              ["Avg faithfulness", evalResult.metrics.avgFaithfulness + "/100"],
              ["Citation coverage", evalResult.metrics.citationCoverage + "%"],
              ["Planted wrong detected", `${evalResult.metrics.plantedDetectedCount}/${evalResult.metrics.cases} (${evalResult.metrics.plantedWrongDetection}%)`],
            ].map(([k, v]) => <div key={k} className="metric"><strong>{v}</strong><span>{k}</span></div>)}
          </div>
          <p className="note">Embedding mode: {evalResult.embeddingMode}</p>
          <div className="tableWrap"><table>
            <thead><tr><th>Case</th><th>Question</th><th>Expected</th><th>Rank</th><th>Top score</th><th>Faithfulness</th><th>Planted wrong caught?</th><th>Result</th></tr></thead>
            <tbody>{evalResult.rows.map((r) => (
              <tr key={r.id}>
                <td>{r.id}</td><td>{r.q}<br /><small className="planted">Planted: “{r.plantedWrong}”</small></td>
                <td>{r.shouldRefuse ? "refuse" : r.expectDoc}</td><td>{r.rank ?? "—"}</td><td>{r.topScore}</td>
                <td>{r.faithfulness}/100</td><td>{r.plantedDetected ? "yes" : "NO"}</td>
                <td className={r.correct ? "ok" : "bad"}>{r.correct ? "pass" : "FAIL"}</td>
              </tr>))}
            </tbody></table></div>
          <button className="ghost" onClick={() => download("shopnest-eval.json", evalResult)}>Download evaluation JSON</button>
        </>)}
      </section>

      <section id="architecture" className="panel">
        <h2>Architecture</h2>
        <div className="arch">{ARCH.map(([t, d], i) => (
          <div key={t} className="archStep"><b>{t}</b><span>{d}</span>{i < ARCH.length - 1 && <i aria-hidden>→</i>}</div>))}
        </div>
        <div className="twoCol">
          <div><h3>Who it is for</h3><p>E-commerce support and CX teams who need a bot that answers from approved policy/product content — and product managers who must prove, with citations and eval metrics, that it does not invent prices, dates or policies.</p>
          <h3>How success is measured</h3><ul>
            <li>Retrieval Recall@k and MRR on a golden question set</li>
            <li>Faithfulness / groundedness of every answer sentence</li>
            <li>Refusal accuracy on out-of-scope questions, with zero false refusals on in-scope ones</li>
            <li>Planted-error detection rate before any release</li>
            <li>In production: deflection rate, CSAT, and escalation rate (not measured in this local build)</li></ul></div>
          <div><h3>Honest limits</h3><ul>
            <li>Mock hash embeddings match words and synonyms, not meaning — real embeddings need a provider key.</li>
            <li>Mock answers are extractive (best evidence sentences), not fluent LLM prose.</li>
            <li>Faithfulness is a lexical + numeric + negation checker, not a human judge; flagged means “review”, not “certainly wrong”.</li>
            <li>Corpus lives in the browser session; there is no database, login, or persistent vector store in this build.</li>
            <li>The 12-case eval set is hand-built around the sample docs — expand it with real tickets before trusting it.</li></ul></div>
        </div>
      </section>

      <footer>ShopNest RAG AI · local portfolio build · mock mode: no accounts, no spend, no data leaves this machine.</footer>
    </main>
  );
}
