const REPLACEMENTS: Record<string, string> = {
  à: "a",
  â: "a",
  ä: "a",
  á: "a",
  ã: "a",
  é: "e",
  è: "e",
  ê: "e",
  ë: "e",
  î: "i",
  ï: "i",
  í: "i",
  ô: "o",
  ö: "o",
  ó: "o",
  õ: "o",
  ù: "u",
  û: "u",
  ü: "u",
  ú: "u",
  ç: "c",
  ñ: "n",
  ÿ: "y",
  œ: "oe",
  æ: "ae",
  "’": "'",
  "‘": "'",
  "–": "-",
  "—": "-",
  "°": "",
  µ: "u",
  "²": "2",
  "³": "3",
};

export function ascii(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (ch >= " " && ch <= "~") {
      out += ch;
      continue;
    }
    const lower = ch.toLowerCase();
    const mapped = REPLACEMENTS[lower];
    out += mapped === undefined ? "?" : ch === lower ? mapped : mapped.toUpperCase();
  }
  return out;
}
