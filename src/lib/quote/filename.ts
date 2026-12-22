import { stripDiacritics } from "../text";
import type { QuoteSnapshot } from "./snapshot";

function part(s: string): string {
  return stripDiacritics(s.trim())
    .replace(/\s+/g, "-")
    .replace(/[^A-Za-z0-9-]/g, "");
}

export function quoteFileName(
  s: QuoteSnapshot,
  ext: "png" | "pdf" | "xlsx",
): string {
  const parts = ["BaoGia", s.number, s.car.modelName, s.customer.name]
    .map((p) => (p ? part(p) : ""))
    .filter(Boolean);
  return `${parts.join("_")}.${ext}`;
}
