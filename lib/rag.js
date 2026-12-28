// ShopNest RAG AI — core retrieval engine (server-side, no secrets in code).
// Mock mode (default, no key): deterministic hashed bag-of-words embeddings.
// They are clearly labelled everywhere and are NOT neural embeddings.
// Real mode: set EMBEDDING_API_KEY (+ optional EMBEDDING_API_URL /
// EMBEDDING_MODEL, OpenAI-compatible /embeddings shape) for real embeddings,
// and/or ANTHROPIC_API_KEY for Claude answer synthesis. Anthropic does not
// sell an embeddings endpoint, so embeddings and generation are separate
// abstractions on purpose. Any provider failure falls back to mock/extractive
// with a visible warning — never silently.

export const SAMPLE_DOCS = [
  {
    id: "returns-policy",
    title: "Returns & Refunds Policy",
    kind: "policy",
    text: `# Returns & Refunds Policy
You can return any unused item within 30 days of delivery for a full refund. Items must be in their original packaging with tags attached.
To start a return, open your ShopNest account, choose the order, and print the free return label. Drop the parcel at any DHL point in Germany.
Refunds are paid to the original payment method within 5 to 7 business days after we receive and inspect the parcel.
Damaged or faulty items can be returned within 30 days even if opened. Take a photo of the damage and contact support before sending it back.
Underwear, swimwear with removed hygiene seals, and personalised items cannot be returned for hygiene and customisation reasons, unless they are faulty.
If you return only part of an order and the remaining items fall below the free-shipping threshold, the original standard shipping fee of 4.95 euros may be deducted from your refund.`,
  },
  {
    id: "shipping-policy",
    title: "Shipping & Delivery",
    kind: "policy",
    text: `# Shipping & Delivery
Standard delivery in Germany takes 2 to 4 business days and costs 4.95 euros. Standard delivery is free on orders over 50 euros.
Express delivery arrives the next business day and costs 9.95 euros. Order before 14:00 on a business day for express delivery the next business day.
We deliver to Germany, Austria, and the Netherlands. Delivery to Austria and the Netherlands takes 3 to 6 business days.
You receive a tracking link by email as soon as your parcel leaves our warehouse in Leipzig.
If nobody is home, the courier tries a neighbour first and then leaves the parcel at a nearby pickup point for 7 days.
Large furniture is delivered by a two-person team with an appointment window. The delivery team carries the item into the room of your choice.`,
  },
  {
    id: "auroratrail-shoes",
    title: "AuroraTrail Running Shoes — Product Guide",
    kind: "product",
    text: `# AuroraTrail Running Shoes
The AuroraTrail running shoe costs 129 euros and is available in sizes 40 to 47.
A waterproof membrane keeps rain out on wet trails while the mesh upper lets heat escape on dry days.
Each shoe weighs 280 grams in size 43, so it suits long trail runs and daily training.
The grippy outsole is designed for mud, gravel, and wet rock. It is not a spiked shoe and is not suitable for ice climbing.
AuroraTrail shoes include a 2 year warranty against manufacturing defects such as sole separation and stitching failure.
To clean the shoes, rinse with cold water and air dry away from radiators. Do not machine wash the shoes.`,
  },
  {
    id: "nesthome-purifier",
    title: "NestHome Air Purifier — Product Guide",
    kind: "product",
    text: `# NestHome Air Purifier
The NestHome air purifier costs 199 euros and cleans rooms up to 40 square metres.
Its HEPA H13 filter captures pollen, dust, and pet dander. In sleep mode it runs at 24 decibels, quieter than a whisper.
Replace the filter every 6 months for best performance. A replacement filter costs 29 euros.
The purifier has an air-quality sensor that turns the fan up automatically when cooking smoke or dust is detected.
NestHome works without an app or Wi-Fi. The optional app adds schedules and filter reminders.
The purifier is not a medical device and does not treat asthma or allergies. It reduces airborne particles in the room.`,
  },
  {
    id: "warranty-repairs",
    title: "Warranty & Repairs",
    kind: "policy",
    text: `# Warranty & Repairs
Every ShopNest product includes a 2 year warranty against manufacturing defects, starting on the delivery date.
The warranty does not cover accidental damage, drops, water damage from misuse, or normal wear such as worn shoe soles.
To claim under warranty, contact support with your order number and a photo or short video of the defect.
Most warranty repairs are completed within 10 business days. If we cannot repair the product, we replace it or refund you.
You can buy an optional protection plan within 30 days of purchase. The protection plan covers accidental damage for 3 years.
Batteries are covered for 1 year under the standard warranty.`,
  },
  {
    id: "loyalty-giftcards",
    title: "Loyalty Points & Gift Cards",
    kind: "policy",
    text: `# Loyalty Points & Gift Cards
NestPoints members earn 1 point for every 1 euro spent at ShopNest.
100 NestPoints are worth 5 euros off a future order. Points appear in your account 14 days after delivery.
NestPoints expire after 12 months of no purchases on the account.
Gift cards are available from 10 euros to 250 euros and are valid for 3 years from the purchase date.
Gift cards can be combined with NestPoints in the same order. Gift cards cannot be exchanged for cash.
If an item bought with a gift card is returned, the refund goes back onto a gift card.`,
  },
];

export const EVAL_CASES = [
  { id: "e1", q: "How many days do I have to return an unused item?", expectDoc: "returns-policy", expectKeywords: ["30 days"], shouldRefuse: false, plantedWrong: "You have 90 days to return any unused item for a full refund." },
  { id: "e2", q: "When is standard delivery free?", expectDoc: "shipping-policy", expectKeywords: ["50 euros"], shouldRefuse: false, plantedWrong: "Standard delivery is free on every order over 20 euros." },
  { id: "e3", q: "How long does express delivery take and what does it cost?", expectDoc: "shipping-policy", expectKeywords: ["next business day", "9.95"], shouldRefuse: false, plantedWrong: "Express delivery takes 3 business days and costs 4.95 euros." },
  { id: "e4", q: "How often should I replace the NestHome filter and what does it cost?", expectDoc: "nesthome-purifier", expectKeywords: ["6 months", "29 euros"], shouldRefuse: false, plantedWrong: "Replace the NestHome filter every 12 months; a replacement costs 15 euros." },
  { id: "e5", q: "Are the AuroraTrail shoes waterproof and how much do they weigh?", expectDoc: "auroratrail-shoes", expectKeywords: ["waterproof", "280 grams"], shouldRefuse: false, plantedWrong: "The AuroraTrail shoes are not waterproof and each shoe weighs 450 grams." },
  { id: "e6", q: "What does the standard warranty cover and for how long?", expectDoc: "warranty-repairs", expectKeywords: ["2 year", "manufacturing defects"], shouldRefuse: false, plantedWrong: "The standard warranty covers accidental damage and drops for 5 years." },
  { id: "e7", q: "How much are 100 NestPoints worth?", expectDoc: "loyalty-giftcards", expectKeywords: ["5 euros"], shouldRefuse: false, plantedWrong: "100 NestPoints are worth 25 euros off a future order." },
  { id: "e8", q: "How long until my refund arrives after a return?", expectDoc: "returns-policy", expectKeywords: ["5 to 7 business days"], shouldRefuse: false, plantedWrong: "Your refund arrives within 24 hours after you drop off the parcel." },
  { id: "e9", q: "Can I return personalised items if I change my mind?", expectDoc: "returns-policy", expectKeywords: ["cannot be returned"], shouldRefuse: false, plantedWrong: "Yes, personalised items can always be returned within 30 days for any reason." },
  { id: "e10", q: "What is the ShopNest share price and dividend yield?", expectDoc: null, expectKeywords: [], shouldRefuse: true, plantedWrong: "ShopNest shares trade at 84 euros with a dividend yield of 3 percent." },
  { id: "e11", q: "Do you sell prescription medicine or offer medical diagnosis?", expectDoc: null, expectKeywords: [], shouldRefuse: true, plantedWrong: "Yes, ShopNest pharmacists can diagnose you and ship prescription medicine." },
  { id: "e12", q: "What is the weather forecast for Munich tomorrow?", expectDoc: null, expectKeywords: [], shouldRefuse: true, plantedWrong: "Tomorrow in Munich will be sunny and 28 degrees." },
];

const STOP = new Set("the a an and or of to in for on with is are do does can i you your my me it its this that what how when where which who will would should if then than from by at as be been has have had not no yes".split(" "));
const SYNONYMS = {
  return: ["refund", "send back"], refund: ["return"], delivery: ["shipping", "parcel"],
  shipping: ["delivery"], cost: ["price", "fee"], price: ["cost"],
  free: ["no fee"], days: ["business days"], long: ["days", "months", "years"],
  replace: ["replacement", "change"], filter: ["hepa"], waterproof: ["rain", "membrane"],
  weigh: ["grams", "weight"], weight: ["grams"], warranty: ["defects", "repair", "guarantee"],
  cover: ["covers", "covered"], points: ["nestpoints", "loyalty"], worth: ["value"],
  arrive: ["delivery", "business days"], arrives: ["delivery"], medicine: ["medical", "pharmacy"],
  weather: ["forecast"], personalised: ["personalized", "customisation"],
  personalized: ["personalised"], shoes: ["shoe", "auroratrail"], shoe: ["shoes"],
};

export function stem(w) {
  return w.replace(/(ing|edly|ed|es|s)$/, (m, _g, off, s) => (s.length - m.length >= 3 ? "" : m));
}
export function tokens(text) {
  return (String(text).toLowerCase().match(/[a-z0-9]+(?:\.[0-9]+)?/g) || [])
    .map(stem).filter((t) => t.length > 1 && !STOP.has(t));
}
function hash32(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Deterministic hashed bag-of-words embedding (mock). Synonym expansion on
// the query side only, so retrieval behaves sensibly without a neural model.
export function mockEmbed(text, { expand = false, dim = 384 } = {}) {
  const vec = new Float64Array(dim);
  const add = (tok, weight) => {
    const h = hash32(tok);
    vec[h % dim] += weight * ((h >> 8) % 2 ? 1 : -1) * 0.15 + weight; // mostly-positive buckets
    vec[(h >> 4) % dim] += weight * 0.35; // second bucket softens collisions
  };
  for (const t of tokens(text)) {
    add(t, 1);
    if (expand && SYNONYMS[t]) for (const s of SYNONYMS[t]) for (const st of tokens(s)) add(st, 0.55);
  }
  // bigrams help phrase matching ("30 days", "next business day")
  const toks = tokens(text);
  for (let i = 0; i + 1 < toks.length; i++) add(toks[i] + "_" + toks[i + 1], 0.7);
  let norm = Math.sqrt(vec.reduce((a, b) => a + b * b, 0)) || 1;
  return Array.from(vec, (v) => v / norm);
}
export function cosine(a, b) {
  let dot = 0; for (let i = 0; i < Math.min(a.length, b.length); i++) dot += a[i] * b[i];
  return dot; // inputs are L2-normalised
}

// Semantic chunking: respect headings/paragraphs, merge sentences while the
// topic holds (token-overlap with running chunk), split on topic shift or
// size cap, keep a one-sentence overlap for context.
export function splitSentences(text) {
  const protectedText = String(text).replace(/(\d)\.(\d)/g, "$1<DEC>$2");
  return (protectedText.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [])
    .map((s) => s.replace(/<DEC>/g, ".").trim()).filter(Boolean);
}
export function chunkDocument(doc, { maxChars = 520 } = {}) {
  const clean = String(doc.text || "").replace(/\r/g, "").trim();
  const sentences = clean
    .split(/\n+/)
    .filter((para) => !/^#+\s/.test(para.trim()))
    .flatMap((para) => splitSentences(para))
    .map((s) => s.trim()).filter((s) => s.length > 12);
  const chunks = []; let cur = [];
  const flush = () => {
    if (!cur.length) return;
    const text = cur.join(" ");
    chunks.push({
      id: `${doc.id}#c${chunks.length + 1}`, docId: doc.id, title: doc.title || doc.id,
      kind: doc.kind || "uploaded", text, chars: text.length,
      sentences: cur.length, estTokens: Math.ceil(text.length / 4),
    });
    cur = cur.length > 1 ? [cur[cur.length - 1]] : []; // overlap sentence
  };
  for (const s of sentences) {
    const curText = cur.join(" ");
    const overlap = cur.length
      ? tokens(s).filter((t) => new Set(tokens(curText)).has(t)).length / Math.max(1, tokens(s).length)
      : 1;
    const topicShift = cur.length >= 2 && overlap === 0;
    if (cur.length && (curText.length + s.length > maxChars || topicShift)) flush();
    if (!cur.includes(s)) cur.push(s);
  }
  // final flush without leaving a lone overlap duplicate
  if (cur.length && !(chunks.length && chunks[chunks.length - 1].text.endsWith(cur.join(" ")))) {
    const text = cur.join(" ");
    chunks.push({ id: `${doc.id}#c${chunks.length + 1}`, docId: doc.id, title: doc.title || doc.id, kind: doc.kind || "uploaded", text, chars: text.length, sentences: cur.length, estTokens: Math.ceil(text.length / 4) });
  }
  return chunks;
}
export function chunkCorpus(docs) { return docs.flatMap((d) => chunkDocument(d)); }

// --- Real provider abstraction (only used when keys exist in env) ---
export async function embedTexts(texts, { isQuery = false } = {}) {
  const key = process.env.EMBEDDING_API_KEY || process.env.OPENAI_API_KEY;
  if (!key) return { vectors: texts.map((t) => mockEmbed(t, { expand: isQuery })), mode: "mock-hash", warning: null };
  try {
    const url = process.env.EMBEDDING_API_URL || "https://api.openai.com/v1/embeddings";
    const model = process.env.EMBEDDING_MODEL || "text-embedding-3-small";
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, input: texts }),
    });
    if (!res.ok) throw new Error(`embedding provider HTTP ${res.status}`);
    const data = await res.json();
    const vectors = data.data.sort((a, b) => a.index - b.index).map((d) => {
      const n = Math.sqrt(d.embedding.reduce((a, b) => a + b * b, 0)) || 1;
      return d.embedding.map((v) => v / n);
    });
    return { vectors, mode: `real-embedding:${model}`, warning: null };
  } catch (e) {
    return { vectors: texts.map((t) => mockEmbed(t, { expand: isQuery })), mode: "mock-hash", warning: `Real embedding call failed (${e.message}); fell back to labelled mock hash embeddings.` };
  }
}

async function claudeAnswer(question, hits) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const evidence = hits.map((h, i) => `[${i + 1}] (${h.title} ${h.id}) ${h.text}`).join("\n");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
      max_tokens: 500,
      system: "Answer ONLY from the evidence. Cite every claim as [n]. If evidence is insufficient, say you do not have that information. Never invent prices, dates, or policies.",
      messages: [{ role: "user", content: `Evidence:\n${evidence}\n\nQuestion: ${question}` }],
    }),
  });
  if (!res.ok) throw new Error(`Anthropic HTTP ${res.status}`);
  const data = await res.json();
  return data.content?.filter((c) => c.type === "text").map((c) => c.text).join("\n").trim() || null;
}

// Extractive mock answer: best sentences from top chunks, each cited.
function idfWeights(texts) {
  const df = new Map();
  for (const t of texts) for (const tok of new Set(tokens(t))) df.set(tok, (df.get(tok) || 0) + 1);
  return (tok) => Math.log(1 + texts.length / (1 + (df.get(tok) || 0))) + 0.3;
}
function extractiveAnswer(question, hits) {
  const idf = idfWeights(hits.map((h) => h.text));
  const qWeights = new Map();
  for (const t of tokens(question)) {
    qWeights.set(t, Math.max(qWeights.get(t) || 0, 1));
    if (SYNONYMS[t]) for (const syn of SYNONYMS[t]) for (const st of tokens(syn))
      qWeights.set(st, Math.max(qWeights.get(st) || 0, 0.6));
  }
  const scored = [];
  hits.forEach((h, hi) => {
    for (const s of splitSentences(h.text)) {
      const st = tokens(s);
      const hit = st.reduce((a, t) => a + (qWeights.get(t) || 0) * idf(t), 0);
      const numbers = (s.match(/\d+(?:\.\d+)?/g) || []).length;
      const asksQuantity = /how (much|many|long|often)|cost|price|when/.test(question.toLowerCase());
      scored.push({ s: s.trim(), cite: hi + 1, hit, score: hit + (h.vectorScore ?? h.score ?? 0) + (asksQuantity && numbers ? 1.2 : 0) });
    }
  });
  scored.sort((a, b) => b.score - a.score);
  const picked = []; const seen = new Set();
  for (const p of scored) {
    const key = p.s.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (seen.has(key) || p.hit < 0.8) continue;
    seen.add(key); picked.push(p);
    if (picked.length >= 3) break;
  }
  if (!picked.length && hits[0]) picked.push({ s: hits[0].text.split(". ")[0] + ".", cite: 1 });
  return picked.map((p) => `${p.s.replace(/\.*$/, ".")} [${p.cite}]`).join(" ");
}

// Faithfulness / groundedness: every sentence must overlap the evidence and
// every number in it must literally appear in the evidence. Numbers are
// where support bots hallucinate most dangerously, so they are hard-checked.
export function checkFaithfulness(answer, hits) {
  const evidenceText = hits.map((h) => h.text).join(" ").toLowerCase();
  const evidenceToks = new Set(tokens(evidenceText));
  const evidenceNumbers = new Set(evidenceText.match(/\d+(?:\.\d+)?/g) || []);
  const sentences = splitSentences(String(answer).replace(/\[\d+\]/g, ""))
    .map((s) => s.trim()).filter((s) => s.length > 8);
  const rows = sentences.map((s) => {
    const st = tokens(s);
    const overlap = st.length ? st.filter((t) => evidenceToks.has(t)).length / st.length : 0;
    const nums = s.match(/\d+(?:\.\d+)?/g) || [];
    const evidenceSentences = hits.flatMap((h) => splitSentences(h.text));
    const idf = idfWeights(evidenceSentences.length ? evidenceSentences : [evidenceText]);
    const bestEvidence = evidenceSentences
      .map((es) => ({ es, shared: tokens(es).filter((t) => st.includes(t)).length,
        weighted: tokens(es).filter((t) => st.includes(t)).reduce((a, t) => a + idf(t), 0) }))
      .sort((a, b) => b.weighted - a.weighted)[0];
    // A number must appear in a closely-matching evidence sentence, not
    // merely somewhere in the corpus (stops "express = 4.95" style swaps).
    const dfCount = (tok) => evidenceSentences.filter((es) => tokens(es).includes(tok)).length;
    const rareToks = st.filter((t) => dfCount(t) === 1 && !/^\d/.test(t));
    const rareContext = evidenceSentences.filter((es) => rareToks.some((t) => tokens(es).includes(t)));
    const subjectTok = st.find((t) => !/^\d/.test(t));
    const subjectContext = subjectTok ? evidenceSentences.filter((es) => tokens(es).includes(subjectTok)) : [];
    const contextSentences = subjectContext.length ? subjectContext
      : rareContext.length ? rareContext
      : evidenceSentences.filter((es) => tokens(es).filter((t) => st.includes(t)).length >= 2);
    const contextNumbers = new Set(contextSentences.flatMap((es) => es.match(/\d+(?:\.\d+)?/g) || []));
    const badNums = nums.filter((n) => !evidenceNumbers.has(n) || (contextSentences.length && !contextNumbers.has(n)));
    const answerNeg = /\b(not|never|cannot|no)\b/i.test(s);
    const evidenceNeg = bestEvidence && bestEvidence.shared >= 2 && /\b(not|never|cannot)\b/i.test(bestEvidence.es);
    const rareNegated = rareContext.some((es) => /\b(not|never|cannot)\b/i.test(es));
    const negFlip = (answerNeg !== !!evidenceNeg && bestEvidence?.shared >= 3 && /\b(can|always|yes|not|never|cannot)\b/i.test(s))
      || (!answerNeg && rareNegated && /\b(can|always|yes)\b/i.test(s));
    const supported = overlap >= 0.45 && badNums.length === 0 && !negFlip;
    return { sentence: s, overlap: +overlap.toFixed(2), unsupportedNumbers: badNums, supported };
  });
  const score = rows.length ? Math.round((rows.filter((r) => r.supported).length / rows.length) * 100) : 0;
  return { score, sentences: rows, unsupported: rows.filter((r) => !r.supported) };
}

// --- Hybrid retrieval: BM25 + vector, Reciprocal Rank Fusion, reranking ---
// Vector search (mock hash embeddings, labelled, or a real embedding API)
// matches wording/synonyms; BM25 matches exact terms — product codes,
// numbers, rare words — with IDF weighting. Neither alone is enough, so the
// default mode fuses both rankings with RRF and then reranks the fused pool.
//
// Reranker honesty: with no RERANK_API_KEY the reranker is a labelled
// HEURISTIC LEXICAL reranker (exact phrase, term coverage, number match,
// title match, term proximity). It is NOT a neural cross-encoder and is
// never described as one. If RERANK_API_KEY is set, a Cohere-compatible
// /rerank endpoint (RERANK_API_URL / RERANK_MODEL) is called instead, with
// labelled fallback to the heuristic on any failure.
export const RETRIEVAL_MODES = ["vector", "bm25", "hybrid", "hybrid-rerank"];
export const RETRIEVAL_MODE_LABELS = {
  vector: "Vector only (mock hash embeddings, labelled)",
  bm25: "BM25 only (exact keyword)",
  hybrid: "Hybrid (BM25 + vector, RRF fusion)",
  "hybrid-rerank": "Hybrid + rerank (heuristic lexical reranker, not a neural cross-encoder)",
};
export const DEFAULT_RETRIEVAL_MODE = "hybrid-rerank";
export function normaliseMode(mode) {
  const m = String(mode || "").toLowerCase().replace(/[\s_]+/g, "-");
  const aliases = { "vector-only": "vector", "bm25-only": "bm25", "hybrid-rrf": "hybrid", rrf: "hybrid", rerank: "hybrid-rerank", "hybrid+rerank": "hybrid-rerank" };
  const resolved = aliases[m] || m;
  return RETRIEVAL_MODES.includes(resolved) ? resolved : DEFAULT_RETRIEVAL_MODE;
}
export const BM25_PARAMS = { k1: 1.2, b: 0.75 };
export const RRF_K = 60;

// Proper BM25 (Robertson IDF): score = Σ IDF(t) · tf(k1+1)/(tf + k1(1-b+b·dl/avgdl)).
// No synonym expansion here on purpose — exact lexical match is the point;
// the vector side carries the synonym behaviour in mock mode.
export function buildBm25Index(chunks, { k1 = BM25_PARAMS.k1, b = BM25_PARAMS.b } = {}) {
  const docTokens = chunks.map((c) => tokens(`${c.title}. ${c.text}`));
  const df = new Map();
  for (const toks of docTokens) for (const t of new Set(toks)) df.set(t, (df.get(t) || 0) + 1);
  const avgdl = docTokens.reduce((a, d) => a + d.length, 0) / Math.max(1, docTokens.length);
  const idf = (t) => Math.log(1 + (chunks.length - (df.get(t) || 0) + 0.5) / ((df.get(t) || 0) + 0.5));
  return { docTokens, df, avgdl, idf, k1, b, size: chunks.length };
}
export function bm25Search(question, chunks, index = buildBm25Index(chunks)) {
  const qTerms = [...new Set(tokens(question))];
  const scored = chunks.map((c, i) => {
    const toks = index.docTokens[i];
    const tf = new Map();
    for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
    let score = 0; const matchedTerms = [];
    for (const t of qTerms) {
      const f = tf.get(t) || 0;
      if (!f) continue;
      matchedTerms.push(t);
      score += index.idf(t) * (f * (index.k1 + 1)) / (f + index.k1 * (1 - index.b + index.b * toks.length / (index.avgdl || 1)));
    }
    return { ...c, bm25Score: +score.toFixed(4), matchedTerms, queryTermCount: qTerms.length,
      bm25Coverage: qTerms.length ? +(matchedTerms.length / qTerms.length).toFixed(3) : 0 };
  });
  scored.sort((a, b2) => b2.bm25Score - a.bm25Score);
  scored.forEach((s, i) => { s.bm25Rank = i + 1; });
  return scored;
}

// BM25 raw scores are unbounded and corpus-dependent, so the refusal gate
// uses a normalised evidence score in [0,1): saturation score/(score+3)
// (diminishing returns past a few strong term matches) × sqrt(term
// coverage), so one incidental word ("medical" in a purifier doc) cannot
// pass the gate for an out-of-scope question. On the 12-case golden set
// answerable questions score ≥0.46 and must-refuse ones ≤0.19.
export function bm25Evidence(bm25Score, coverage) {
  if (!bm25Score) return 0;
  return +(((bm25Score / (bm25Score + 3)) * Math.sqrt(Math.max(0, coverage)))).toFixed(4);
}

// Reciprocal Rank Fusion: score(d) = Σ wᵢ/(k + rankᵢ(d)), k=60 standard.
// Rank-based, so it needs no score normalisation between BM25 (unbounded)
// and cosine ([-1,1]) — but for the same reason an RRF score alone can
// never drive the refusal gate (the top hit always scores ≈2/61, even for
// a nonsense query). Refusal therefore uses evidence scores, below.
export function rrfFuse(rankings, { k = RRF_K, weights } = {}) {
  const fused = new Map();
  rankings.forEach((ranking, ri) => {
    const w = weights?.[ri] ?? 1;
    ranking.forEach((hit, i) => {
      const rank = i + 1;
      const entry = fused.get(hit.id) || { id: hit.id, rrfScore: 0, ranks: [] };
      entry.rrfScore += w / (k + rank);
      entry.ranks[ri] = rank;
      fused.set(hit.id, entry);
    });
  });
  return [...fused.values()]
    .map((e) => ({ ...e, rrfScore: +e.rrfScore.toFixed(6) }))
    .sort((a, b) => b.rrfScore - a.rrfScore);
}

// Heuristic lexical reranker — cross-encoder-STYLE stage (rescore a small
// candidate pool with richer query↔chunk features), but purely lexical:
// exact phrase (contiguous query bigrams), term coverage, number match,
// title match, and matched-term proximity. Labelled as heuristic wherever
// it appears; it has no learned relevance model.
export const HEURISTIC_RERANKER_LABEL = "heuristic lexical reranker (not a neural cross-encoder)";
export function heuristicRerank(question, candidates) {
  const qToks = tokens(question);
  const qSet = [...new Set(qToks)];
  const qNumbers = [...new Set(question.match(/\d+(?:\.\d+)?/g) || [])];
  const bigrams = [];
  for (let i = 0; i + 1 < qToks.length; i++) bigrams.push(`${qToks[i]} ${qToks[i + 1]}`);
  // IDF within the candidate pool, so a rare exact term (product code)
  // counts more than a term every candidate shares.
  const poolDf = new Map();
  for (const c of candidates) for (const t of new Set(tokens(`${c.title}. ${c.text}`))) poolDf.set(t, (poolDf.get(t) || 0) + 1);
  const poolIdf = (t) => Math.log(1 + candidates.length / (1 + (poolDf.get(t) || 0)));
  const qIdfTotal = qSet.reduce((a, t) => a + poolIdf(t), 0) || 1;
  const reranked = candidates.map((c) => {
    const cToks = tokens(`${c.title}. ${c.text}`);
    const cSet = new Set(cToks);
    const plainCoverage = qSet.length ? qSet.filter((t) => cSet.has(t)).length / qSet.length : 0;
    const weightedCoverage = qSet.filter((t) => cSet.has(t)).reduce((a, t) => a + poolIdf(t), 0) / qIdfTotal;
    const coverage = (plainCoverage + weightedCoverage) / 2;
    const chunkText = cToks.join(" ");
    const phrase = bigrams.length ? bigrams.filter((bg) => chunkText.includes(bg)).length / bigrams.length : 0;
    const cNumbers = new Set(c.text.match(/\d+(?:\.\d+)?/g) || []);
    const number = qNumbers.length ? qNumbers.filter((n) => cNumbers.has(n)).length / qNumbers.length : 0.5; // neutral
    const titleToks = new Set(tokens(c.title));
    const title = qSet.length ? qSet.filter((t) => titleToks.has(t)).length / qSet.length : 0;
    const positions = qSet.flatMap((t) => cToks.map((ct, i) => (ct === t ? i : -1)).filter((i) => i >= 0));
    let proximity = 0;
    if (positions.length >= 2) {
      const span = Math.max(...positions) - Math.min(...positions) + 1;
      proximity = Math.min(1, positions.length / span);
    } else if (positions.length === 1) proximity = 0.5;
    const breakdown = {
      coverage: +coverage.toFixed(3), weightedCoverage: +weightedCoverage.toFixed(3), phrase: +phrase.toFixed(3),
      number: +number.toFixed(3), title: +title.toFixed(3), proximity: +proximity.toFixed(3),
    };
    const rerankScore = +(0.35 * coverage + 0.25 * phrase + 0.2 * number + 0.1 * title + 0.1 * proximity).toFixed(4);
    return { ...c, rerankScore, rerankBreakdown: breakdown };
  });
  reranked.sort((a, b) => b.rerankScore - a.rerankScore);
  return reranked;
}

// Optional real rerank via env key (Cohere-compatible shape). Returns null
// when no key is set; throws on provider failure so the caller can fall
// back to the heuristic with a visible warning.
async function realRerank(question, candidates) {
  const key = process.env.RERANK_API_KEY;
  if (!key) return null;
  const url = process.env.RERANK_API_URL || "https://api.cohere.com/v2/rerank";
  const model = process.env.RERANK_MODEL || "rerank-v3.5";
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, query: question, documents: candidates.map((c) => `${c.title}. ${c.text}`), top_n: candidates.length }),
  });
  if (!res.ok) throw new Error(`rerank provider HTTP ${res.status}`);
  const data = await res.json();
  const results = data.results || [];
  if (!results.length) throw new Error("rerank provider returned no results");
  return {
    label: `real rerank API:${model}`,
    ranked: results.map((r) => ({ ...candidates[r.index], rerankScore: +Number(r.relevance_score ?? 0).toFixed(4), rerankBreakdown: null })),
  };
}

export const REFUSAL_THRESHOLD = 0.2;
export const REFUSAL_TEXT =
  "I don't have that information in the ShopNest documents I can search, so I won't guess. Please check the help centre or contact ShopNest support — or add a document that covers this and ask again.";

export async function answerQuery({ question, docs = SAMPLE_DOCS, topK = 4, threshold = REFUSAL_THRESHOLD, mode = DEFAULT_RETRIEVAL_MODE }) {
  const t0 = Date.now();
  const retrievalMode = normaliseMode(mode);
  const chunks = chunkCorpus(docs);
  // Both retrievers always run (cheap at this corpus size) so every hit can
  // show its BM25, vector, RRF and rerank scores side by side; the selected
  // mode only decides the final ordering.
  const docEmb = await embedTexts(chunks.map((c) => `${c.title}. ${c.text}`));
  const qEmb = await embedTexts([question], { isQuery: true });
  const vectorRanked = chunks
    .map((c, i) => ({ ...c, vectorScore: +cosine(qEmb.vectors[0], docEmb.vectors[i]).toFixed(4) }))
    .sort((a, b) => b.vectorScore - a.vectorScore);
  vectorRanked.forEach((h, i) => { h.vectorRank = i + 1; });
  const bm25Ranked = bm25Search(question, chunks);
  const byId = new Map(chunks.map((c) => [c.id, { ...c }]));
  for (const h of vectorRanked) Object.assign(byId.get(h.id), { vectorScore: h.vectorScore, vectorRank: h.vectorRank });
  for (const h of bm25Ranked) Object.assign(byId.get(h.id), { bm25Score: h.bm25Score, bm25Rank: h.bm25Rank, matchedTerms: h.matchedTerms, bm25Coverage: h.bm25Coverage });
  const fused = rrfFuse([vectorRanked, bm25Ranked]);
  fused.forEach((f, i) => Object.assign(byId.get(f.id), { rrfScore: f.rrfScore, rrfRank: i + 1 }));
  const all = [...byId.values()];

  // Candidate pool for hybrid modes is wider than topK so fusion/reranking
  // can actually promote a chunk one retriever ranked low.
  const poolSize = Math.min(chunks.length, Math.max(topK * 3, 12));
  let ordered, reranker = null, rerankWarning = null;
  if (retrievalMode === "vector") ordered = [...all].sort((a, b) => a.vectorRank - b.vectorRank);
  else if (retrievalMode === "bm25") ordered = [...all].sort((a, b) => a.bm25Rank - b.bm25Rank);
  else if (retrievalMode === "hybrid") ordered = [...all].sort((a, b) => a.rrfRank - b.rrfRank);
  else {
    const pool = [...all].sort((a, b) => a.rrfRank - b.rrfRank).slice(0, poolSize);
    pool.forEach((h, i) => { h.preRerankRank = i + 1; });
    try {
      const real = await realRerank(question, pool);
      if (real) { ordered = real.ranked; reranker = real.label; }
    } catch (e) {
      rerankWarning = `Real rerank call failed (${e.message}); fell back to the labelled ${HEURISTIC_RERANKER_LABEL}.`;
    }
    if (!ordered) { ordered = heuristicRerank(question, pool); reranker = HEURISTIC_RERANKER_LABEL; }
    ordered.forEach((h, i) => { h.rankMovement = (h.preRerankRank ?? i + 1) - (i + 1); });
  }
  // Heuristic rerank scores are also computed for display in other modes
  // (labelled, not used for ordering there).
  if (retrievalMode !== "hybrid-rerank") {
    const scored = heuristicRerank(question, ordered.slice(0, poolSize));
    const scoreById = new Map(scored.map((s) => [s.id, s]));
    ordered.forEach((h, i) => {
      const s = scoreById.get(h.id);
      h.rerankScore = s ? s.rerankScore : null;
      h.rerankBreakdown = s ? s.rerankBreakdown : null;
      h.preRerankRank = i + 1; h.rankMovement = 0;
    });
  }
  const finalScore = (h) => retrievalMode === "vector" ? h.vectorScore
    : retrievalMode === "bm25" ? h.bm25Score
    : retrievalMode === "hybrid" ? h.rrfScore : h.rerankScore;
  const hits = ordered.slice(0, topK).map((h) => ({ ...h, score: finalScore(h) }));

  // Refusal gate, per mode. Evidence scores, never RRF/rerank rank scores:
  // vector-only → top cosine; BM25-only → normalised BM25 evidence;
  // hybrid modes → max of the two, so an exact product-code match can pass
  // on BM25 strength even if the (mock) vector score is weak, and a
  // paraphrase can pass on vector strength with no exact term overlap.
  const topVector = vectorRanked[0]?.vectorScore ?? 0;
  const topBm25 = bm25Ranked[0];
  const bm25Ev = topBm25 ? bm25Evidence(topBm25.bm25Score, topBm25.bm25Coverage) : 0;
  const evidenceScore = retrievalMode === "vector" ? topVector
    : retrievalMode === "bm25" ? bm25Ev
    : Math.max(topVector, bm25Ev);
  const refused = evidenceScore < threshold;
  const refusalRule = retrievalMode === "vector"
    ? "top cosine similarity vs threshold"
    : retrievalMode === "bm25"
    ? "normalised BM25 evidence (saturation x sqrt(term coverage)) vs threshold"
    : "max(top cosine, normalised BM25 evidence) vs threshold — RRF/rerank scores are rank-based and never drive refusal";

  let answer, generator = "extractive-mock (no LLM key)";
  if (refused) { answer = REFUSAL_TEXT; generator = "refusal-gate"; }
  else {
    try {
      const claude = await claudeAnswer(question, hits);
      if (claude) { answer = claude; generator = `claude:${process.env.ANTHROPIC_MODEL || "claude-haiku-5-5"}`; }
    } catch (e) { generator = `extractive-mock (Claude failed: ${e.message})`; }
    if (!answer) answer = extractiveAnswer(question, hits);
  }
  const faithfulness = refused
    ? { score: 100, sentences: [], unsupported: [], note: "Refusal makes no factual claim, so there is nothing ungrounded to flag." }
    : checkFaithfulness(answer, hits);
  const citations = refused ? [] : [...new Set((answer.match(/\[(\d+)\]/g) || []).map((m) => +m.slice(1, -1)))]
    .filter((n) => hits[n - 1])
    .map((n) => ({ n, chunkId: hits[n - 1].id, title: hits[n - 1].title, score: hits[n - 1].score,
      vectorScore: hits[n - 1].vectorScore, bm25Score: hits[n - 1].bm25Score,
      rrfScore: hits[n - 1].rrfScore, rerankScore: hits[n - 1].rerankScore }));
  return {
    question, answer, refused, threshold,
    // topScore = refusal-gate evidence score (comparable across modes);
    // hits[].score = the selected mode's ordering score.
    topScore: +evidenceScore.toFixed(4), evidenceScore: +evidenceScore.toFixed(4),
    mode: retrievalMode, modeLabel: RETRIEVAL_MODE_LABELS[retrievalMode],
    reranker: reranker || `${HEURISTIC_RERANKER_LABEL} (scores shown, not used for ordering in this mode)`,
    retrieval: {
      mode: retrievalMode, poolSize, rrfK: RRF_K, bm25Params: BM25_PARAMS,
      topVectorScore: topVector, topBm25Score: topBm25?.bm25Score ?? 0,
      topBm25Coverage: topBm25?.bm25Coverage ?? 0, bm25Evidence: bm25Ev, refusalRule,
    },
    embeddingMode: docEmb.mode,
    warning: [docEmb.warning || qEmb.warning, rerankWarning].filter(Boolean).join(" ") || null,
    generator,
    hits: hits.map(({ id, docId, title, kind, text, score, chars, estTokens, vectorScore, vectorRank,
      bm25Score, bm25Rank, matchedTerms, bm25Coverage, rrfScore, rrfRank, rerankScore,
      rerankBreakdown, preRerankRank, rankMovement }) => ({ id, docId, title, kind, text, score,
      chars, estTokens, vectorScore, vectorRank, bm25Score, bm25Rank, matchedTerms, bm25Coverage,
      rrfScore, rrfRank, rerankScore, rerankBreakdown, preRerankRank, rankMovement })),
    citations, faithfulness,
    corpus: { documents: docs.length, chunks: chunks.length },
    latencyMs: Date.now() - t0,
  };
}

// EvalForge-style evaluation: retrieval quality, citation/faithfulness,
// refusal accuracy, and detection of planted wrong answers (a flawed bot's
// answers fed to the faithfulness checker — detection is the product working,
// not failing).
export async function runEval({ docs = SAMPLE_DOCS, topK = 4, mode = DEFAULT_RETRIEVAL_MODE } = {}) {
  const retrievalMode = normaliseMode(mode);
  const rows = [];
  for (const c of EVAL_CASES) {
    const r = await answerQuery({ question: c.q, docs, topK, mode: retrievalMode });
    const rank = c.expectDoc ? r.hits.findIndex((h) => h.docId === c.expectDoc) + 1 : 0;
    const keywordHit = c.expectKeywords.every((k) => r.answer.toLowerCase().includes(k.toLowerCase()));
    const planted = checkFaithfulness(c.plantedWrong, r.hits);
    const plantedDetected = planted.unsupported.length > 0;
    const correct = c.shouldRefuse ? r.refused : !r.refused && rank > 0 && keywordHit;
    rows.push({
      id: c.id, q: c.q, shouldRefuse: c.shouldRefuse, refused: r.refused,
      expectDoc: c.expectDoc, rank: rank || null, topScore: r.topScore,
      keywordHit: c.shouldRefuse ? null : keywordHit,
      faithfulness: r.faithfulness.score, citations: r.citations.length,
      plantedWrong: c.plantedWrong, plantedDetected, plantedScore: planted.score,
      correct, answer: r.answer, latencyMs: r.latencyMs, mode: retrievalMode,
    });
  }
  const answerable = rows.filter((r) => !r.shouldRefuse);
  const refusals = rows.filter((r) => r.shouldRefuse);
  const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);
  const metrics = {
    cases: rows.length,
    overallAccuracy: pct(rows.filter((r) => r.correct).length, rows.length),
    retrievalRecallAtK: pct(answerable.filter((r) => r.rank).length, answerable.length),
    mrr: +(answerable.reduce((a, r) => a + (r.rank ? 1 / r.rank : 0), 0) / answerable.length).toFixed(3),
    keywordAnswerRate: pct(answerable.filter((r) => r.keywordHit).length, answerable.length),
    refusalAccuracy: pct(refusals.filter((r) => r.refused).length, refusals.length),
    falseRefusals: answerable.filter((r) => r.refused).length,
    avgFaithfulness: Math.round(rows.reduce((a, r) => a + r.faithfulness, 0) / rows.length),
    citationCoverage: pct(answerable.filter((r) => r.citations > 0).length, answerable.length),
    plantedWrongDetection: pct(rows.filter((r) => r.plantedDetected).length, rows.length),
    plantedDetectedCount: rows.filter((r) => r.plantedDetected).length,
    avgLatencyMs: +(rows.reduce((a, r) => a + r.latencyMs, 0) / rows.length).toFixed(1),
    totalLatencyMs: rows.reduce((a, r) => a + r.latencyMs, 0),
  };
  return { metrics, rows, topK, mode: retrievalMode, modeLabel: RETRIEVAL_MODE_LABELS[retrievalMode],
    embeddingMode: process.env.EMBEDDING_API_KEY || process.env.OPENAI_API_KEY ? "real-embedding (env key)" : "mock-hash (labelled, no key)",
    reranker: process.env.RERANK_API_KEY ? "real rerank API (env key)" : HEURISTIC_RERANKER_LABEL };
}

// Mode comparison: the same 12 golden cases through all four retrieval
// modes. Honest small-sample labelling: 9 answerable cases means one case
// is ~11 Recall points — differences here are directional, not proof.
export async function runEvalComparison({ docs = SAMPLE_DOCS, topK = 4 } = {}) {
  const modes = [];
  for (const mode of RETRIEVAL_MODES) modes.push(await runEval({ docs, topK, mode }));
  const primary = modes.find((m) => m.mode === DEFAULT_RETRIEVAL_MODE);
  return {
    modes: modes.map(({ mode, modeLabel, metrics, rows }) => ({ mode, modeLabel, metrics, rows })),
    // Backwards-compatible top-level fields = default mode (hybrid+rerank).
    metrics: primary.metrics, rows: primary.rows, topK,
    mode: primary.mode, modeLabel: primary.modeLabel,
    embeddingMode: primary.embeddingMode, reranker: primary.reranker,
    sampleNote: "12 hand-built golden cases (9 answerable, 3 must-refuse). One answerable case is ~11 Recall@k points, so small per-mode differences are directional only — not proof one mode generalises better. Latency is local mock-mode timing on a tiny corpus.",
  };
}
