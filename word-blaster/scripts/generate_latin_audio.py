#!/usr/bin/env python3
"""
Restored Classical Latin Neural Audio Generator for Word Blaster.

Converts Classical Latin text (with macrons) into:
  1. Scholarly Restored Classical IPA (for display in the UI)
  2. Italian-Neural phonetic respelling with explicit Classical syllable stress,
     hard c/g (ch/gh), consonantal v->u/w, Classical diphthongs (ae->ai, oe->oi),
     geminate consonants, and non-palatalized gn->ngn.

Uses Microsoft Edge Neural Italian voices:
  - marcus -> it-IT-DiegoNeural   (Male, clear studio baritone)
  - livia  -> it-IT-IsabellaNeural (Female, clear studio alto)

Usage:
  python3 word-blaster/scripts/generate_latin_audio.py --samples
  python3 word-blaster/scripts/generate_latin_audio.py --all --voice marcus
"""

import argparse
import asyncio
import json
import os
import re
import sys
from pathlib import Path

try:
    import edge_tts
except ImportError:
    print("ERROR: edge-tts is not installed. Run: pip install edge-tts", file=sys.stderr)
    sys.exit(1)

SCRIPT_DIR = Path(__file__).resolve().parent
WORD_BLASTER_DIR = SCRIPT_DIR.parent
CURRICULUM_PATH = WORD_BLASTER_DIR / "src" / "data" / "latinCurriculum.json"
AUDIO_OUT_ROOT = WORD_BLASTER_DIR / "public" / "audio" / "latin"

VOICES = {
    "marcus": "it-IT-DiegoNeural",
    "livia": "it-IT-IsabellaNeural",
}

MACRON_TO_PLAIN = str.maketrans("āēīōūȳĀĒĪŌŪȲăĕĭŏŭĂĔĬŎŬ", "aeiouyAEIOUYaeiouAEIOU")
LONG_VOWELS = set("āēīōūȳĀĒĪŌŪȲ")
ALL_VOWELS = set("aeiouyāēīōūȳăĕĭŏŭAEIOUYĀĒĪŌŪȲĂĔĬŎŬ")

ACCENT_MAP = {
    "a": "à", "ā": "à", "ă": "à",
    "e": "è", "ē": "é", "ĕ": "è",
    "i": "ì", "ī": "ì", "ĭ": "ì",
    "o": "ò", "ō": "ó", "ŏ": "ò",
    "u": "ù", "ū": "ù", "ŭ": "ù",
    "y": "ì", "ȳ": "ì",
}

DIPHTHONGS = ("ae", "oe", "au", "eu", "ei", "ui")
MUTE_LIQUID = {
    "pr", "pl", "br", "bl", "tr", "dr", "cr", "cl", "gr", "gl", "fr", "fl",
    "chr", "chl", "phr", "phl", "thr",
}


def strip_macrons(text: str) -> str:
    return text.translate(MACRON_TO_PLAIN)


def split_syllables(word: str):
    """
    Splits a single Latin word (preserving macrons) into syllables.
    Returns list of dicts: {text, nucleus, start, end, is_diphthong, has_macron}.
    """
    w = word.lower()
    n = len(w)
    nuclei = []
    i = 0
    while i < n:
        ch = w[i]
        # Treat 'u' after 'q' or 'gu'+'vowel' as consonantal glide, not a syllable nucleus
        if ch == "u" and i > 0 and w[i - 1] == "q" and i + 1 < n and w[i + 1] in ALL_VOWELS:
            i += 1
            continue
        if ch == "i" and i == 0 and i + 1 < n and w[i + 1] in ALL_VOWELS:
            # Initial consonantal i (Iūlia -> Yulia)
            i += 1
            continue
        if ch in ALL_VOWELS:
            # Check Classical diphthongs (only when neither vowel has a macron breaking them)
            pair_plain = strip_macrons(w[i : i + 2])
            if (
                i + 1 < n
                and pair_plain in ("ae", "oe", "au", "eu")
                and w[i] not in LONG_VOWELS
                and w[i + 1] not in LONG_VOWELS
            ):
                nuclei.append((i, i + 2, True))
                i += 2
                continue
            nuclei.append((i, i + 1, False))
        i += 1

    if not nuclei:
        return [{"text": w, "nucleus": w, "is_diphthong": False, "has_macron": False, "coda": ""}]

    syllables = []
    for idx, (start, end, is_diph) in enumerate(nuclei):
        onset_start = 0 if idx == 0 else nuclei[idx - 1][1]
        next_start = nuclei[idx + 1][0] if idx + 1 < len(nuclei) else n
        cluster = w[end:next_start]

        # Compute coda of current syllable for heavy/light weight test
        if idx == len(nuclei) - 1:
            coda = cluster
        else:
            c_plain = strip_macrons(cluster)
            if len(c_plain) <= 1:
                coda = "" if c_plain not in ("x", "z") else c_plain
            elif len(c_plain) == 2 and c_plain in MUTE_LIQUID:
                coda = ""
            else:
                coda = c_plain[0]

        nuc_text = w[start:end]
        syllables.append({
            "onset_start": onset_start,
            "start": start,
            "end": end,
            "nucleus": nuc_text,
            "is_diphthong": is_diph,
            "has_macron": any(c in LONG_VOWELS for c in nuc_text),
            "coda": coda,
        })
    return syllables


def stressed_syllable_index(word: str) -> int:
    """Applies the Classical Latin penultimate stress rule."""
    sylls = split_syllables(word)
    count = len(sylls)
    if count <= 1:
        return 0
    if count == 2:
        return 0
    penult = sylls[-2]
    is_heavy = penult["has_macron"] or penult["is_diphthong"] or len(penult["coda"]) > 0
    return count - 2 if is_heavy else count - 3


def latin_word_to_italian_phonetic(word: str) -> str:
    """
    Converts a single Classical Latin word (with macrons) into an Italian-orthography
    phonetic respelling so Italian Neural TTS speaks authentic Restored Classical Latin:
      - Hard c (/k/) before e/i -> ch
      - Hard g (/g/) before e/i -> gh
      - Consonantal v -> u (or w before u)
      - Diphthongs ae -> ai, oe -> oi
      - gn -> ngn (/ŋn/, avoids Italian palatal /ɲ/)
      - gl + i -> g-li (avoids Italian /ʎ/)
      - Explicit Italian stress accent on the exact Classical stressed syllable
    """
    if not word:
        return word

    orig_cap = word[0].isupper()
    sylls = split_syllables(word)
    stress_idx = stressed_syllable_index(word) if len(sylls) >= 2 else -1

    w = word.lower()
    # Mark stressed vowel span before phonetic transforms using a temporary sentinel
    if 0 <= stress_idx < len(sylls):
        st = sylls[stress_idx]
        v_pos = st["start"]
        w = w[:v_pos] + "§" + w[v_pos:]

    # 1. Strip macrons/breves now that stress is computed (keep § sentinel)
    out = []
    i = 0
    n = len(w)

    def plain_at(pos):
        if pos < 0 or pos >= n:
            return ""
        ch = w[pos]
        if ch == "§":
            return plain_at(pos + 1)
        return strip_macrons(ch)

    def raw_char_no_sentinel(pos):
        if pos < 0 or pos >= n:
            return ("", pos)
        if w[pos] == "§":
            return raw_char_no_sentinel(pos + 1)
        return (w[pos], pos)

    while i < n:
        ch = w[i]
        if ch == "§":
            # Apply Italian stress accent to the immediately following vowel
            if i + 1 < n:
                nxt = w[i + 1]
                # Check diphthong ae/oe/au
                nxt2_raw, _ = raw_char_no_sentinel(i + 2)
                pair = strip_macrons(nxt + nxt2_raw)
                if pair == "ae" and nxt not in LONG_VOWELS and nxt2_raw not in LONG_VOWELS:
                    out.append("ài")
                    i += 3
                    continue
                if pair == "oe" and nxt not in LONG_VOWELS and nxt2_raw not in LONG_VOWELS:
                    out.append("òi")
                    i += 3
                    continue
                out.append(ACCENT_MAP.get(nxt, strip_macrons(nxt)))
                i += 2
                continue
            i += 1
            continue

        p = strip_macrons(ch)
        nxt_p = plain_at(i + 1)

        # Diphthongs ae -> ai, oe -> oi (unstressed)
        if p == "a" and nxt_p == "e" and ch not in LONG_VOWELS and (i + 1 < n and w[i + 1] not in LONG_VOWELS and w[i + 1] != "§"):
            out.append("ai")
            i += 2
            continue
        if p == "o" and nxt_p == "e" and ch not in LONG_VOWELS and (i + 1 < n and w[i + 1] not in LONG_VOWELS and w[i + 1] != "§"):
            out.append("oi")
            i += 2
            continue

        # Aspirated digraphs: ph -> f (clearer than silent h), ch -> c/ch, th -> t
        if p == "p" and nxt_p == "h":
            out.append("f")
            i += 2
            continue
        if p == "t" and nxt_p == "h":
            out.append("t")
            i += 2
            continue
        if p == "c" and nxt_p == "h":
            # Classical ch is aspirated /kʰ/; in Italian keep 'ch' before e/i, 'c' before a/o/u/consonant
            after_h = plain_at(i + 2)
            out.append("ch" if after_h in ("e", "i", "y") else "c")
            i += 2
            continue

        # Classical gn -> g-n (prevents Italian palatal gn /ɲ/ as in lasagna)
        if p == "g" and nxt_p == "n":
            out.append("g-n")
            i += 2
            continue

        # Avoid Italian gl+i palatal /ʎ/
        if p == "g" and nxt_p == "l" and plain_at(i + 2) == "i":
            out.append("g-l")
            i += 2
            continue

        # Hard c before e/i/y -> Italian 'ch' (/k/)
        if p == "c":
            if nxt_p in ("e", "i", "y"):
                out.append("ch")
            else:
                out.append("c")
            i += 1
            continue

        # Hard g before e/i/y -> Italian 'gh' (/g/)
        if p == "g":
            if nxt_p in ("e", "i", "y"):
                out.append("gh")
            else:
                out.append("g")
            i += 1
            continue

        # Consonantal v -> Classical /w/ ('w' is unambiguously /w/ even before stressed vowels)
        if p == "v":
            out.append("w")
            i += 1
            continue

        # Classical consonantal initial i before vowel -> j/i
        if p == "y":
            out.append("i")
            i += 1
            continue

        out.append(p)
        i += 1

    res = "".join(out)
    # Handle double 'c' before e/i (e.g. ecce -> ecche)
    res = res.replace("cch", "cch")
    if orig_cap and res:
        res = res[0].upper() + res[1:]
    return res


def latin_text_to_italian_phonetic(text: str) -> str:
    """Converts a full Latin phrase/sentence to Italian-neural Restored Classical phonetic text."""
    # Remove parenthetical notes or dictionary abbreviations if any slipped in
    cleaned = re.sub(r"\([^)]*\)", "", text).strip()
    tokens = re.split(r"([A-Za-zāēīōūȳĀĒĪŌŪȲăĕĭŏŭĂĔĬŎŬ]+)", cleaned)
    converted = [
        latin_word_to_italian_phonetic(tok) if i % 2 == 1 else tok
        for i, tok in enumerate(tokens)
    ]
    return "".join(converted)


# Curated 5-word + 2-sentence Voice Audition Sample from Galore Park Latin for Common Entrance One (Ch. 1–6)
VOICE_AUDITION_SAMPLES = [
    {
        "id": "sample_w1_regina",
        "latin": "rēgīna",
        "en": "queen",
        "kind": "word",
        "ipa": "/reːˈɡiː.na/",
        "ruleNote": "Hard 'g' before 'ī' (/ɡiː/, never 'jee') + penultimate long-vowel stress.",
    },
    {
        "id": "sample_w2_puellae",
        "latin": "puellae",
        "en": "girls / of the girl",
        "kind": "word",
        "ipa": "/puˈel.lai̯/",
        "ruleNote": "Crisp double 'll' + Restored Classical 'ae' diphthong (/ai̯/, like 'eye').",
    },
    {
        "id": "sample_w3_video",
        "latin": "videō",
        "en": "I see",
        "kind": "word",
        "ipa": "/ˈwi.de.oː/",
        "ruleNote": "Classical 'v' pronounced as 'w' (/w/) + pure vowels + antepenultimate stress.",
    },
    {
        "id": "sample_w4_dicere",
        "latin": "dīcere",
        "en": "to say",
        "kind": "word",
        "ipa": "/ˈdiː.ke.re/",
        "ruleNote": "Hard 'c' before 'e' (/k/, never 'ch' or 's') + rolled 'r' + stress on 'dī'.",
    },
    {
        "id": "sample_w5_magnus",
        "latin": "magnus",
        "en": "big, great",
        "kind": "word",
        "ipa": "/ˈmaŋ.nus/",
        "ruleNote": "Classical 'gn' pronounced /ŋn/ ('ng-n', like 'hangnail', not Italian 'ny').",
    },
    {
        "id": "sample_s1_puellae",
        "latin": "Puellae pulchrae librōs legēbant.",
        "en": "The beautiful girls were reading books.",
        "kind": "sentence",
        "ipa": "/puˈel.lai̯ ˈpul.kʰrai̯ ˈli.broːs leˈɡeː.bant/",
        "ruleNote": "Galore Park Ch. 6 (Ex. 6.5): tests 'ae' (/ai̯/), 'ch' (/k/), hard 'g' in 'legēbant', and rolling cadence.",
    },
    {
        "id": "sample_s2_romani",
        "latin": "Rōmānī equōs dūcēbant et oppida oppugnābant.",
        "en": "The Romans were leading horses and attacking the towns.",
        "kind": "sentence",
        "ipa": "/roːˈmaː.niː ˈe.kwoːs duːˈkeː.bant et ˈop.pi.da op.puŋˈnaː.bant/",
        "ruleNote": "Galore Park Ch. 3–6: tests 'qu' (/kw/), hard 'c' in 'dūcēbant', double 'pp', and 'gn' in 'oppugnābant'.",
    },
]


async def synthesize_clip(phonetic_text: str, voice_id: str, out_path: Path, rate: str = "-8%"):
    out_path.parent.mkdir(parents=True, exist_ok=True)
    communicate = edge_tts.Communicate(phonetic_text, voice_id, rate=rate)
    await communicate.save(str(out_path))


async def generate_batch(items, voice_keys, rate="-8%", concurrency=6):
    sem = asyncio.Semaphore(concurrency)
    total = len(items) * len(voice_keys)
    done = 0

    async def worker(item, voice_key):
        nonlocal done
        voice_id = VOICES[voice_key]
        phonetic = item.get("phonetic") or latin_text_to_italian_phonetic(item["latin"])
        out_path = AUDIO_OUT_ROOT / voice_key / f"{item['id']}.mp3"
        async with sem:
            await synthesize_clip(phonetic, voice_id, out_path, rate=rate)
            done += 1
            size_kb = out_path.stat().st_size / 1024
            print(f"  [{done}/{total}] {voice_key}/{item['id']}.mp3 ({size_kb:.1f} KB) <- \"{phonetic}\"")

    tasks = [worker(item, vk) for vk in voice_keys for item in items]
    await asyncio.gather(*tasks)


def main():
    parser = argparse.ArgumentParser(description="Generate Restored Classical Latin neural MP3 clips")
    parser.add_argument("--samples", action="store_true", help="Generate the 5-word + 2-sentence voice audition sample")
    parser.add_argument("--all", action="store_true", help="Generate clips for all chapters in latinCurriculum.json")
    parser.add_argument("--chapter", type=int, default=None, help="Generate clips for a single chapter number (1-6)")
    parser.add_argument("--voice", choices=["marcus", "livia", "both"], default="both")
    parser.add_argument("--rate", default="-8%", help="Edge TTS speaking rate (default -8%% for crisp Latin clarity)")
    args = parser.parse_args()

    voice_keys = ["marcus", "livia"] if args.voice == "both" else [args.voice]

    items = []
    if args.samples or (not args.all and args.chapter is None):
        items.extend(VOICE_AUDITION_SAMPLES)

    if args.all or args.chapter is not None:
        if not CURRICULUM_PATH.exists():
            print(f"ERROR: Curriculum JSON not found at {CURRICULUM_PATH}", file=sys.stderr)
            sys.exit(1)
        data = json.loads(CURRICULUM_PATH.read_text(encoding="utf-8"))
        for ch in data.get("chapters", []):
            if args.chapter is not None and ch.get("number") != args.chapter:
                continue
            for lesson in ch.get("lessons", []):
                for it in lesson.get("items", []):
                    items.append({
                        "id": it["id"],
                        "latin": it.get("speakText") or it["la"],
                        "phonetic": it.get("phonetic"),
                    })

    print(f"Generating {len(items)} items × {len(voice_keys)} voice(s) [{', '.join(voice_keys)}] at rate {args.rate}...")
    asyncio.run(generate_batch(items, voice_keys, rate=args.rate))
    print("Done!")


if __name__ == "__main__":
    main()
