import "./globals.css";
export const metadata = {
  title: "ShopNest RAG AI — grounded e-commerce support answers",
  description: "Retrieval-augmented support answers with citations, faithfulness checks, refusal when there is no evidence, and an EvalForge-style evaluation set.",
};
export default function RootLayout({ children }) {
  return (<html lang="en"><body>{children}</body></html>);
}
