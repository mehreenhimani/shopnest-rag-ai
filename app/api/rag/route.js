import { NextResponse } from "next/server";
import { SAMPLE_DOCS, EVAL_CASES, chunkCorpus, answerQuery, runEvalComparison, REFUSAL_THRESHOLD, RETRIEVAL_MODES, RETRIEVAL_MODE_LABELS, DEFAULT_RETRIEVAL_MODE, HEURISTIC_RERANKER_LABEL, normaliseMode } from "../../../lib/rag";

export const runtime = "nodejs";

function cleanDocs(docs) {
  if (!Array.isArray(docs) || !docs.length) return SAMPLE_DOCS;
  return docs.slice(0, 30).map((d, i) => ({
    id: String(d.id || `doc-${i + 1}`).slice(0, 60),
    title: String(d.title || `Document ${i + 1}`).slice(0, 120),
    kind: String(d.kind || "uploaded").slice(0, 30),
    text: String(d.text || "").slice(0, 60000),
  })).filter((d) => d.text.trim().length > 20);
}

export async function GET() {
  return NextResponse.json({
    ok: true, app: "ShopNest RAG AI",
    mode: process.env.EMBEDDING_API_KEY || process.env.OPENAI_API_KEY ? "real-embedding (env key)" : "mock-hash embeddings (labelled, no key)",
    generator: process.env.ANTHROPIC_API_KEY ? "Claude (env key)" : "extractive-mock (no LLM key)",
    sampleDocs: SAMPLE_DOCS, evalCases: EVAL_CASES.length, refusalThreshold: REFUSAL_THRESHOLD,
    retrievalModes: RETRIEVAL_MODES.map((m) => ({ mode: m, label: RETRIEVAL_MODE_LABELS[m] })),
    defaultMode: DEFAULT_RETRIEVAL_MODE,
    reranker: process.env.RERANK_API_KEY ? "real rerank API (env key)" : HEURISTIC_RERANKER_LABEL,
  });
}

export async function POST(req) {
  try {
    const body = await req.json();
    const docs = cleanDocs(body.docs);
    if (body.action === "preview") {
      const chunks = chunkCorpus(docs);
      return NextResponse.json({ chunks, documents: docs.length, chunkCount: chunks.length,
        totalChars: docs.reduce((a, d) => a + d.text.length, 0) });
    }
    if (body.action === "eval") {
      return NextResponse.json(await runEvalComparison({ docs, topK: Math.min(8, Math.max(1, body.topK || 4)) }));
    }
    // default: query
    const question = String(body.question || "").trim().slice(0, 500);
    if (!question) return NextResponse.json({ error: "Please type a question." }, { status: 400 });
    return NextResponse.json(await answerQuery({
      question, docs,
      topK: Math.min(8, Math.max(1, body.topK || 4)),
      threshold: typeof body.threshold === "number" ? Math.min(0.9, Math.max(0, body.threshold)) : REFUSAL_THRESHOLD,
      mode: normaliseMode(body.mode),
    }));
  } catch (e) {
    return NextResponse.json({ error: `Something went wrong: ${e.message}` }, { status: 500 });
  }
}
