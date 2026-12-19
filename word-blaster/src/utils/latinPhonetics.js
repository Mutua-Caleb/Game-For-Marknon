/**
 * Client-side Restored Classical Latin Phonetic Engine.
 *
 * Mirrors scripts/generate_latin_audio.py so any curriculum item without a
 * pre-generated MP3 yet still speaks authentic Restored Classical Latin through
 * browser Italian neural voices (hard c/g, v -> w, ae -> ai, oe -> oi,
 * non-palatalized gn -> g-n, and Classical penultimate syllable stress).
 */

const MACRON_MAP = {
  ā: 'a', ē: 'e', ī: 'i', ō: 'o', ū: 'u', ȳ: 'y',
  Ā: 'A', Ē: 'E', Ī: 'I', Ō: 'O', Ū: 'U', Ȳ: 'Y',
  ă: 'a', ĕ: 'e', ĭ: 'i', ŏ: 'o', ŭ: 'u',
  Ă: 'A', Ĕ: 'E', Ĭ: 'I', Ŏ: 'O', Ŭ: 'U'
}

const LONG_VOWELS = new Set(['ā', 'ē', 'ī', 'ō', 'ū', 'ȳ', 'Ā', 'Ē', 'Ī', 'Ō', 'Ū', 'Ȳ'])
const ALL_VOWELS = new Set([
  'a', 'e', 'i', 'o', 'u', 'y',
  'ā', 'ē', 'ī', 'ō', 'ū', 'ȳ',
  'ă', 'ĕ', 'ĭ', 'ŏ', 'ŭ',
  'A', 'E', 'I', 'O', 'U', 'Y',
  'Ā', 'Ē', 'Ī', 'Ō', 'Ū', 'Ȳ',
  'Ă', 'Ĕ', 'Ĭ', 'Ŏ', 'Ŭ'
])

const ACCENT_MAP = {
  a: 'à', ā: 'à', ă: 'à',
  e: 'è', ē: 'é', ĕ: 'è',
  i: 'ì', ī: 'ì', ĭ: 'ì',
  o: 'ò', ō: 'ó', ŏ: 'ò',
  u: 'ù', ū: 'ù', ŭ: 'ù',
  y: 'ì', ȳ: 'ì'
}

const MUTE_LIQUID = new Set([
  'pr', 'pl', 'br', 'bl', 'tr', 'dr', 'cr', 'cl', 'gr', 'gl', 'fr', 'fl',
  'chr', 'chl', 'phr', 'phl', 'thr'
])

export function stripLatinMacrons(text = '') {
  return String(text || '').replace(/[āēīōūȳĀĒĪŌŪȲăĕĭŏŭĂĔĬŎŬ]/g, ch => MACRON_MAP[ch] || ch)
}

function splitSyllables(word) {
  const w = word.toLowerCase()
  const n = w.length
  const nuclei = []
  let i = 0

  while (i < n) {
    const ch = w[i]
    if (ch === 'u' && i > 0 && w[i - 1] === 'q' && i + 1 < n && ALL_VOWELS.has(w[i + 1])) {
      i += 1
      continue
    }
    if (ch === 'i' && i === 0 && i + 1 < n && ALL_VOWELS.has(w[i + 1])) {
      i += 1
      continue
    }
    if (ALL_VOWELS.has(ch)) {
      const pairPlain = stripLatinMacrons(w.slice(i, i + 2))
      if (
        i + 1 < n &&
        (pairPlain === 'ae' || pairPlain === 'oe' || pairPlain === 'au' || pairPlain === 'eu') &&
        !LONG_VOWELS.has(w[i]) &&
        !LONG_VOWELS.has(w[i + 1])
      ) {
        nuclei.push([i, i + 2, true])
        i += 2
        continue
      }
      nuclei.push([i, i + 1, false])
    }
    i += 1
  }

  if (nuclei.length === 0) {
    return [{ start: 0, end: n, nucleus: w, isDiphthong: false, hasMacron: false, coda: '' }]
  }

  return nuclei.map(([start, end, isDiphthong], idx) => {
    const nextStart = idx + 1 < nuclei.length ? nuclei[idx + 1][0] : n
    const cluster = w.slice(end, nextStart)
    let coda = ''
    if (idx === nuclei.length - 1) {
      coda = cluster
    } else {
      const cPlain = stripLatinMacrons(cluster)
      if (cPlain.length <= 1) {
        coda = cPlain === 'x' || cPlain === 'z' ? cPlain : ''
      } else if (cPlain.length === 2 && MUTE_LIQUID.has(cPlain)) {
        coda = ''
      } else {
        coda = cPlain[0]
      }
    }
    const nucleus = w.slice(start, end)
    return {
      start,
      end,
      nucleus,
      isDiphthong,
      hasMacron: Array.from(nucleus).some(c => LONG_VOWELS.has(c)),
      coda
    }
  })
}

function stressedSyllableIndex(word) {
  const sylls = splitSyllables(word)
  const count = sylls.length
  if (count <= 2) return 0
  const penult = sylls[count - 2]
  const isHeavy = penult.hasMacron || penult.isDiphthong || penult.coda.length > 0
  return isHeavy ? count - 2 : count - 3
}

export function latinWordToItalianPhonetic(word) {
  if (!word) return ''
  const origCap = word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase()
  const sylls = splitSyllables(word)
  const stressIdx = sylls.length >= 2 ? stressedSyllableIndex(word) : -1

  let w = word.toLowerCase()
  if (stressIdx >= 0 && stressIdx < sylls.length) {
    const pos = sylls[stressIdx].start
    w = `${w.slice(0, pos)}§${w.slice(pos)}`
  }

  const n = w.length
  const plainAt = (pos) => {
    if (pos < 0 || pos >= n) return ''
    if (w[pos] === '§') return plainAt(pos + 1)
    return stripLatinMacrons(w[pos])
  }
  const rawAt = (pos) => {
    if (pos < 0 || pos >= n) return ''
    if (w[pos] === '§') return rawAt(pos + 1)
    return w[pos]
  }

  const out = []
  let i = 0
  while (i < n) {
    const ch = w[i]
    if (ch === '§') {
      if (i + 1 < n) {
        const nxt = w[i + 1]
        const nxt2 = rawAt(i + 2)
        const pair = stripLatinMacrons(nxt + nxt2)
        if (pair === 'ae' && !LONG_VOWELS.has(nxt) && !LONG_VOWELS.has(nxt2)) {
          out.push('ài')
          i += 3
          continue
        }
        if (pair === 'oe' && !LONG_VOWELS.has(nxt) && !LONG_VOWELS.has(nxt2)) {
          out.push('òi')
          i += 3
          continue
        }
        out.push(ACCENT_MAP[nxt] || stripLatinMacrons(nxt))
        i += 2
        continue
      }
      i += 1
      continue
    }

    const p = stripLatinMacrons(ch)
    const nxtP = plainAt(i + 1)

    if (p === 'a' && nxtP === 'e' && !LONG_VOWELS.has(ch) && i + 1 < n && !LONG_VOWELS.has(w[i + 1]) && w[i + 1] !== '§') {
      out.push('ai')
      i += 2
      continue
    }
    if (p === 'o' && nxtP === 'e' && !LONG_VOWELS.has(ch) && i + 1 < n && !LONG_VOWELS.has(w[i + 1]) && w[i + 1] !== '§') {
      out.push('oi')
      i += 2
      continue
    }
    if (p === 'p' && nxtP === 'h') {
      out.push('f')
      i += 2
      continue
    }
    if (p === 't' && nxtP === 'h') {
      out.push('t')
      i += 2
      continue
    }
    if (p === 'c' && nxtP === 'h') {
      const afterH = plainAt(i + 2)
      out.push(afterH === 'e' || afterH === 'i' || afterH === 'y' ? 'ch' : 'c')
      i += 2
      continue
    }
    if (p === 'g' && nxtP === 'n') {
      out.push('g-n')
      i += 2
      continue
    }
    if (p === 'g' && nxtP === 'l' && plainAt(i + 2) === 'i') {
      out.push('g-l')
      i += 2
      continue
    }
    if (p === 'c') {
      out.push(nxtP === 'e' || nxtP === 'i' || nxtP === 'y' ? 'ch' : 'c')
      i += 1
      continue
    }
    if (p === 'g') {
      out.push(nxtP === 'e' || nxtP === 'i' || nxtP === 'y' ? 'gh' : 'g')
      i += 1
      continue
    }
    if (p === 'v') {
      out.push('w')
      i += 1
      continue
    }
    if (p === 'y') {
      out.push('i')
      i += 1
      continue
    }

    out.push(p)
    i += 1
  }

  const res = out.join('')
  return origCap && res ? res[0].toUpperCase() + res.slice(1) : res
}

export function latinToItalianPhonetic(text = '') {
  const cleaned = String(text || '').replace(/\([^)]*\)/g, '').trim()
  const tokens = cleaned.split(/([A-Za-zāēīōūȳĀĒĪŌŪȲăĕĭŏŭĂĔĬŎŬ]+)/)
  return tokens
    .map((tok, idx) => (idx % 2 === 1 ? latinWordToItalianPhonetic(tok) : tok))
    .join('')
}
