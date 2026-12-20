/**
 * Bidirectional TCVN3 (ABC) <-> Unicode Vietnamese converter.
 *
 * Legacy TABAS VB6 stores Vietnamese strings inside SQL Server `nvarchar` columns
 * using single-byte TCVN3 code points zero-extended into UTF-16 (U+0080..U+00FF).
 */

// Complete TCVN3 (ABC) code point -> Unicode character mapping
const TCVN3_TO_UNICODE: Record<number, string> = {
  // Lowercase vowels with diacritics & d-bar
  0xa8: "ă", // ă
  0xa9: "â", // â
  0xaa: "ê", // ê
  0xab: "ô", // ô
  0xac: "ơ", // ơ
  0xad: "ư", // ư
  0xae: "đ", // đ

  // Uppercase base vowels (used in TCVN3 for uppercase letters)
  0xa1: "Ă",
  0xa2: "Â",
  0xa3: "Ê",
  0xa4: "Ô",
  0xa5: "Ơ",
  0xa6: "Ư",
  0xa7: "Đ",

  // a family
  0xb5: "à",
  0xb6: "ả",
  0xb7: "ã",
  0xb8: "á",
  0xb9: "ạ",

  // ă family
  0xbb: "ằ",
  0xbc: "ẳ",
  0xbd: "ẵ",
  0xbe: "ắ",
  0xc6: "ặ",

  // â family
  0xc7: "ầ",
  0xc8: "ẩ",
  0xc9: "ẫ",
  0xca: "ấ",
  0xcb: "ậ",

  // e family
  0xcc: "è",
  0xce: "ẻ",
  0xcf: "ẽ",
  0xd0: "é",
  0xd1: "ẹ",

  // ê family
  0xd2: "ề",
  0xd3: "ể",
  0xd4: "ễ",
  0xd5: "ế",
  0xd6: "ệ",

  // i family
  0xd7: "ì",
  0xd8: "ỉ",
  0xdc: "ĩ",
  0xdd: "í",
  0xde: "ị",

  // o family
  0xdf: "ò",
  0xe1: "ỏ",
  0xe2: "õ",
  0xe3: "ó",
  0xe4: "ọ",

  // ô family
  0xe5: "ồ",
  0xe6: "ổ",
  0xe7: "ỗ",
  0xe8: "ố",
  0xe9: "ộ",

  // ơ family
  0xea: "ờ",
  0xeb: "ở",
  0xec: "ỡ",
  0xed: "ớ",
  0xee: "ợ",

  // u family
  0xef: "ù",
  0xf1: "ủ",
  0xf2: "ũ",
  0xf3: "ú",
  0xf4: "ụ",

  // ư family
  0xf5: "ừ",
  0xf6: "ử",
  0xf7: "ữ",
  0xf8: "ứ",
  0xf9: "ự",

  // y family
  0xfa: "ỳ",
  0xfb: "ỷ",
  0xfc: "ỹ",
  0xfd: "ý",
  0xfe: "ỵ",
};

// Build reverse map Unicode -> TCVN3 code point
const UNICODE_TO_TCVN3: Record<string, string> = {};
for (const [codeStr, uniChar] of Object.entries(TCVN3_TO_UNICODE)) {
  UNICODE_TO_TCVN3[uniChar] = String.fromCharCode(Number(codeStr));
}

// Note: TCVN3 doesn't have distinct slots for precomposed uppercase accented vowels
// (e.g., Á, Ệ); VB6 stores uppercase base/unaccented or lowercase TCVN3 slots.
const UPPER_FALLBACKS: Record<string, string> = {
  À: "à", Ả: "ả", Ã: "ã", Á: "á", Ạ: "ạ",
  Ằ: "ằ", Ẳ: "ẳ", Ẵ: "ẵ", Ắ: "ắ", Ặ: "ặ",
  Ầ: "ầ", Ẩ: "ẩ", Ẫ: "ẫ", Ấ: "ấ", Ậ: "ậ",
  È: "è", Ẻ: "ẻ", Ẽ: "ẽ", É: "é", Ẹ: "ẹ",
  Ề: "ề", Ể: "ể", Ễ: "ễ", Ế: "ế", Ệ: "ệ",
  Ì: "ì", Ỉ: "ỉ", Ĩ: "ĩ", Í: "í", Ị: "ị",
  Ò: "ò", Ỏ: "ỏ", Õ: "õ", Ó: "ó", Ọ: "ọ",
  Ồ: "ồ", Ổ: "ổ", Ỗ: "ỗ", Ố: "ố", Ộ: "ộ",
  Ờ: "ờ", Ở: "ở", Ỡ: "ỡ", Ớ: "ớ", Ợ: "ợ",
  Ù: "ù", Ủ: "ủ", Ũ: "ũ", Ú: "ú", Ụ: "ụ",
  Ừ: "ừ", Ử: "ử", Ữ: "ữ", Ứ: "ứ", Ự: "ự",
  Ỳ: "ỳ", Ỷ: "ỷ", Ỹ: "ỹ", Ý: "ý", Ỵ: "ỵ",
};

// TCVN3-specific marker code points (exclude common Latin-1 punctuation like ×, ÷, ±)
const UNICODE_VI_EXTENDED = /[\u0102-\u0103\u0110-\u0111\u0128-\u0129\u0168-\u0169\u01A0-\u01B0\u1EA0-\u1EF9]/;

// Extra characters that appear in legacy SQL Server nvarchar when decoded from Windows-1252 or TCVN3
const EXTRA_TCVN3_CODES: Record<number, string> = {
  0xb8: "á",
  0x00ad: "ư", // Note: in Tabas_2026 sample, U+00AD (soft hyphen) is lowercase 'ư' (0xAD)
};

export function isLikelyUnicodeVietnamese(input: string): boolean {
  return UNICODE_VI_EXTENDED.test(input);
}

/**
 * Convert a TCVN3 (ABC) string from Tabas_2026 SQL Server to clean Unicode.
 * If the string already contains Vietnamese Unicode extended characters (U+1EA0..U+1EF9 etc.),
 * it is returned unchanged so newly-inserted Unicode values won't be corrupted.
 */
export function tcvn3ToUnicode(input: string | null | undefined): string {
  if (!input) return "";
  if (isLikelyUnicodeVietnamese(input)) return input;

  let out = "";
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    const mapped = TCVN3_TO_UNICODE[code] ?? EXTRA_TCVN3_CODES[code];
    if (mapped) {
      out += mapped;
    } else {
      out += input[i];
    }
  }
  return out;
}

/**
 * Convert a Unicode Vietnamese string to TCVN3 (ABC) for compatibility with legacy VB6 EXE.
 */
export function unicodeToTcvn3(input: string | null | undefined): string {
  if (!input) return "";
  const normalized = input.normalize("NFC");
  let out = "";
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (UNICODE_TO_TCVN3[ch]) {
      out += UNICODE_TO_TCVN3[ch];
    } else if (UPPER_FALLBACKS[ch] && UNICODE_TO_TCVN3[UPPER_FALLBACKS[ch]]) {
      out += UNICODE_TO_TCVN3[UPPER_FALLBACKS[ch]];
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * Decode all string properties of a database row object from TCVN3 to Unicode.
 * Optionally skip specific column keys (e.g., passwords, voucher codes, menus).
 */
export function decodeRow<T extends Record<string, unknown>>(
  row: T,
  skipKeys: ReadonlySet<string> = DEFAULT_SKIP_KEYS
): T {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (typeof value === "string" && !skipKeys.has(key)) {
      result[key] = tcvn3ToUnicode(value);
    } else {
      result[key] = value;
    }
  }
  return result as T;
}

export function decodeRows<T extends Record<string, unknown>>(
  rows: T[],
  skipKeys?: ReadonlySet<string>
): T[] {
  return rows.map((row) => decodeRow(row, skipKeys));
}

const DEFAULT_SKIP_KEYS = new Set<string>([
  "Nd_UID",
  "Nd_PID",
  "Nd_Menus",
  "Nx_SoPhieu",
  "Nxct_Nx_Sophieu",
  "Tc_SoPhieu",
  "Tc_nx_Ma",
  "Sp_Msp",
  "Kh_Email",
  "Kh_Tel",
  "Kh_Fax",
  "Kh_TaiKhoan",
  "Kh_MaSoThue",
]);
