// Uzbek Latin → Uzbek Cyrillic. The app's Cyrillic interface is the Uzbek
// one written in the other script, so it is made from uz.ts rather than kept
// by hand. Placeholders ({n}) and the names below stay as they are.

const KEEP = /^(Avtofast|Telegram|AI|Google|Apple|Payme|Click|Uzum|Premium|QR|ID|PDF|iOS|Android|Prepdrive|XP)$/;

// Russian loanwords keep their Russian spelling in Uzbek Cyrillic
// (soft sign, ц). Stems: suffixes follow as usual ("avtomobilga").
const LOAN_STEMS: [RegExp, string][] = [
  [/^mototsikl/i, 'мотоцикл'],
  [/^reaksiya/i, 'реакция'],
  [/^konsentratsiya/i, 'концентрация'],
  [/^rels/i, 'рельс'],
  [/^avtopoezd/i, 'автопоезд'],
  [/^poezd/i, 'поезд'],
  [/^tsilindr/i, 'цилиндр'],
  [/^aksiz/i, 'акциз'],
  [/^militsiya/i, 'милиция'],
  [/^politsiya/i, 'полиция'],
  [/^stantsiya/i, 'станция'],
  [/^sex$/i, 'цех'],
];
// As the official exam writes them: "двигатель", but "двигателни"; and
// "автомобил", "рул" without one.
const SOFT_SIGN = /^(dvigatel|avtomagistral)$/i;

const APOSTROPHES = "'‘’ʻʼ`´";

const SINGLE: Record<string, string> = {
  a: 'а', b: 'б', c: 'с', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'ҳ', i: 'и', j: 'ж', k: 'к', l: 'л', m: 'м',
  n: 'н', o: 'о', p: 'п', q: 'қ', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', w: 'в', x: 'х', y: 'й', z: 'з',
};

function isApostrophe(ch: string | undefined): boolean {
  return ch !== undefined && APOSTROPHES.includes(ch);
}

function isLetter(ch: string | undefined): boolean {
  return ch !== undefined && /\p{L}/u.test(ch);
}

// Upper-cases out when the source letter was upper case; a whole upper-case
// digraph ("SH") and a capitalised one ("Sh") both give "Ш".
function cased(out: string, src: string): string {
  return src[0] !== src[0].toLowerCase() ? out.charAt(0).toUpperCase() + out.slice(1) : out;
}

function word(w: string): string {
  // Names, and codes with digits (N2, M3, 3D), stay in Latin.
  if (KEEP.test(w) || /\d/.test(w)) return w;
  let out = '';
  let i = 0;
  for (const [stem, cyr] of LOAN_STEMS) {
    const m = stem.exec(w);
    if (m) {
      out = cased(cyr, w);
      i = m[0].length;
      break;
    }
  }
  if (SOFT_SIGN.test(w)) return cased(plain(w) + 'ь', w);
  return out + plain(w.slice(i), i > 0);
}

function plain(w: string, afterStem = false): string {
  let out = '';
  for (let i = 0; i < w.length; ) {
    const ch = w[i];
    const lo = ch.toLowerCase();
    const next = w[i + 1]?.toLowerCase();
    // o' and g' first: "yo'l" is й + ў, not ё.
    if ((lo === 'o' || lo === 'g') && isApostrophe(w[i + 1])) {
      out += cased(lo === 'o' ? 'ў' : 'ғ', ch);
      i += 2;
      continue;
    }
    if (lo === 'y' && next && 'aoue'.includes(next) && !(next === 'o' && isApostrophe(w[i + 2]))) {
      out += cased({ a: 'я', o: 'ё', u: 'ю', e: 'е' }[next]!, ch);
      i += 2;
      continue;
    }
    if (lo === 's' && next === 'h') {
      out += cased('ш', ch);
      i += 2;
      continue;
    }
    if (lo === 'c' && next === 'h') {
      out += cased('ч', ch);
      i += 2;
      continue;
    }
    if (lo === 'e') {
      // Э at the start of a word: "eslatma" → "эслатма".
      out += cased(i === 0 && !afterStem ? 'э' : 'е', ch);
      i += 1;
      continue;
    }
    if (isApostrophe(ch)) {
      // The tutuq belgisi between letters: "ta'sir" → "таъсир".
      out += isLetter(w[i - 1]) && isLetter(w[i + 1]) ? 'ъ' : ch;
      i += 1;
      continue;
    }
    const mapped = SINGLE[lo];
    out += mapped ? cased(mapped, ch) : ch;
    i += 1;
  }
  return out;
}

// Copied through untouched: placeholders, @handles, links and domains.
const VERBATIM = /(\{\w+\}|@\w+|https?:\/\/\S+|\b[\w-]+\.(?:uz|com|org|me)\b)/;

export function toCyrillic(text: string): string {
  return text
    .split(VERBATIM)
    .map((part, i) => (i % 2 === 1 ? part : part.replace(/[\p{L}\p{N}'‘’ʻʼ`´]+/gu, word)))
    .join('');
}
