/**
 * Pure TypeScript EAN-13 & Code128B SVG barcode generator for 3-tem printing.
 * Zero external canvas or font dependencies — renders crisp vectors on screen and print.
 */

const EAN_L = [
  "0001101", "0011001", "0010011", "0111101", "0100011",
  "0110001", "0101111", "0111011", "0110111", "0001011",
];
const EAN_G = [
  "0100111", "0110011", "0011011", "0100001", "0011101",
  "0111001", "0000101", "0010001", "0001001", "0010111",
];
const EAN_R = [
  "1110010", "1100110", "1101100", "1000010", "1011100",
  "1001110", "1010000", "1000100", "1001000", "1110100",
];
const EAN_PARITY = [
  "LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG",
  "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL",
];

// Code 128B patterns (codes 0..106)
const CODE128_PATTERNS = [
  "11011001100","11001101100","11001100110","10010011000","10010001100","10001001100","10011001000","10011000100",
  "10001100100","11001001000","11001000100","11000100100","10110011100","10011011100","10011001110","10111001100",
  "10011101100","10011100110","11001110010","11001011100","11001001110","11011100100","11001110100","11101101110",
  "11101001100","11100101100","11100100110","11101100100","11100110100","11100110010","11011011000","11011000110",
  "11000110110","10100011000","10001011000","10001000110","10110001000","10001101000","10001100010","11010001000",
  "11000101000","11000100010","10110111000","10110001110","10001101110","10111011000","10111000110","10001110110",
  "11101110110","11010001110","11000101110","11011101000","11011100010","11011101110","11101011000","11101000110",
  "11100010110","11101101000","11101100010","11100011010","11101111010","11001000010","11110001010","10100110000",
  "10100001100","10010110000","10010000110","10000101100","10000100110","10110010000","10110000100","10011010000",
  "10011000010","10000110100","10000110010","11000010010","11001010000","11110111010","11000010100","10001111010",
  "10100111100","10010111100","10010011110","10111100100","10011110100","10011110010","11110100100","11110010100",
  "11110010010","11011011110","11011110110","11110110110","10101111000","10100011110","10001011110","10111101000",
  "10111100010","11110101000","11110100010","10111011110","10111101110","11101011110","11110101110","11010000100",
  "11010010000","11010011100","1100011101011",
];

export function computeEan13CheckDigit(digits12: string): string {
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const d = Number(digits12[i]);
    sum += i % 2 === 0 ? d : d * 3;
  }
  return String((10 - (sum % 10)) % 10);
}

/**
 * Generates a deterministic 13-digit EAN-13 code from a product's Sp_Msp or Sp_Ma.
 * Uses Vietnam internal prefix "200" when no valid 12/13-digit EAN is stored.
 */
export function resolveBarcodeValue(spMsp: string | null | undefined, spMa: number): string {
  const cleaned = (spMsp || "").trim();
  if (/^\d{13}$/.test(cleaned)) return cleaned;
  if (/^\d{12}$/.test(cleaned)) return cleaned + computeEan13CheckDigit(cleaned);
  if (cleaned.length >= 3) return cleaned;
  const base12 = "200" + String(spMa).padStart(9, "0");
  return base12 + computeEan13CheckDigit(base12);
}

export function encodeBarcodeBits(value: string): { bits: string; format: "EAN13" | "CODE128"; display: string } {
  const digits = value.replace(/\s+/g, "");
  if (/^\d{12,13}$/.test(digits)) {
    const full = digits.length === 12 ? digits + computeEan13CheckDigit(digits) : digits;
    const first = Number(full[0]);
    const parity = EAN_PARITY[first];
    let bits = "101"; // left guard
    for (let i = 1; i <= 6; i++) {
      const d = Number(full[i]);
      bits += parity[i - 1] === "L" ? EAN_L[d] : EAN_G[d];
    }
    bits += "01010"; // center guard
    for (let i = 7; i <= 12; i++) {
      bits += EAN_R[Number(full[i])];
    }
    bits += "101"; // right guard
    return { bits, format: "EAN13", display: full };
  }

  // Fallback to Code128B for alphanumeric SKUs
  const safe = value.trim() || "0000";
  const startCode = 104; // Start B
  let checksum = startCode;
  let bits = CODE128_PATTERNS[startCode];
  for (let i = 0; i < safe.length; i++) {
    const code = safe.charCodeAt(i);
    const val = code >= 32 && code <= 126 ? code - 32 : 0;
    checksum += val * (i + 1);
    bits += CODE128_PATTERNS[val];
  }
  bits += CODE128_PATTERNS[checksum % 103];
  bits += CODE128_PATTERNS[106]; // Stop
  return { bits, format: "CODE128", display: safe };
}
