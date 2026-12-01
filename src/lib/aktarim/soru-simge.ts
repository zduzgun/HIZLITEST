// Plain-text storage/PDF fallback keeps the scope of an exponent or index.
// HTML preview retains the original sup/sub markup separately.
export function simgeliDuzMetin(node: Node): string {
  if (node.nodeType === 3) return node.textContent ?? "";
  if (node.nodeType !== 1) return "";
  const el = node as Element;
  if (["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"].includes(el.tagName)) return "";
  const text = Array.from(el.childNodes, simgeliDuzMetin).join("");
  if (el.tagName === "SUP") return `^(${text})`;
  if (el.tagName === "SUB") return `_(${text})`;
  return text;
}

// The existing subset PDF font lacks Greek mu and Unicode super/subscripts.
// Use explicit mathematical text rather than emitting missing font glyphs.
export function pdfSimgeMetni(text: string): string {
  const supers = "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱ";
  const subs = "₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ";
  const decode = (value: string, alphabet: string, plain: string) => [...value].map(c => plain[alphabet.indexOf(c)]).join("");
  return text.replace(/μ/g, "(mu)")
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱ]+/g, value => `^(${decode(value, supers, "0123456789+-=()ni")})`)
    .replace(/[₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ]+/g, value => `_(${decode(value, subs, "0123456789+-=()aehijklmnoprstuvx")})`);
}
