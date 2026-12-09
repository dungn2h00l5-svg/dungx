#!/usr/bin/env python3
"""Generate the data files used by the GrammarLens engine (engine/data/*.js).

This is a one-off build step; the generated files are committed, so users never
need to run it.  Requirements (build machine only):

    pip install wordfreq==3.1.1 lemminflect==0.2.3
    npm pack dictionary-en@4.0.0   # Hunspell en_US (MIT AND BSD)

    python3 tools/build_engine_data.py path/to/dictionary-en/package

Sources and licences
  * Hunspell en_US dictionary (dictionary-en 4.0.0, MIT AND BSD) – which words exist.
  * wordfreq 3.1.1 (data CC BY-SA 4.0, Robyn Speer) – how common each word is.
  * lemminflect 0.2.3 (MIT) – verb / noun / adjective inflections.
"""
import json
import pathlib
import re
import sys
import unicodedata

from wordfreq import top_n_list, zipf_frequency
import lemminflect

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "engine" / "data"

# --------------------------------------------------------------------------
# Hunspell affix expansion (enough of the format for en_US)
# --------------------------------------------------------------------------


def load_aff(path):
    rules = {}
    lines = path.read_text(encoding="utf-8").splitlines()
    i = 0
    while i < len(lines):
        parts = lines[i].split()
        if len(parts) == 4 and parts[0] in ("PFX", "SFX") and parts[2] in ("Y", "N"):
            kind, flag, cross, count = parts[0], parts[1], parts[2] == "Y", int(parts[3])
            entries = []
            for j in range(count):
                p = lines[i + 1 + j].split()
                strip = "" if p[2] == "0" else p[2]
                add = "" if p[3] == "0" else p[3].split("/")[0]
                cond = p[4] if len(p) > 4 else "."
                entries.append((strip, add, re.compile(("^" + cond) if kind == "PFX" else (cond + "$"))))
            rules[flag] = (kind, cross, entries)
            i += count + 1
            continue
        i += 1
    return rules


def expand(word, flags, rules):
    out = {word}
    sfx_forms = [word]
    for f in flags:
        r = rules.get(f)
        if not r or r[0] != "SFX":
            continue
        for strip, add, cond in r[2]:
            if cond.search(word) and (not strip or word.endswith(strip)):
                form = (word[: len(word) - len(strip)] if strip else word) + add
                out.add(form)
                if r[1]:
                    sfx_forms.append(form)
    for f in flags:
        r = rules.get(f)
        if not r or r[0] != "PFX":
            continue
        for strip, add, cond in r[2]:
            for base in sfx_forms if r[1] else [word]:
                if cond.search(base) and (not strip or base.startswith(strip)):
                    out.add(add + base[len(strip):])
    return out


def hunspell_words(pkg):
    rules = load_aff(pkg / "index.aff")
    valid, nosuggest = set(), set()
    for line in (pkg / "index.dic").read_text(encoding="utf-8").splitlines()[1:]:
        if not line.strip():
            continue
        word, _, flags = line.partition("/")
        word = word.strip()
        if not word or word[0].isdigit():
            continue
        forms = expand(word, flags.strip(), rules)
        valid |= forms
        if "!" in flags:
            nosuggest |= forms
    return valid, nosuggest


# --------------------------------------------------------------------------
# English
# --------------------------------------------------------------------------

# Frequent in wordfreq but missing from Hunspell: accepted after manual review.
EXTRA_EN = """
online offline email emails emailed emailing website websites internet blog blogs blogger vlog app apps
smartphone smartphones laptop laptops selfie selfies hashtag hashtags login logout signup username usernames
password passwords wifi bluetooth youtube google facebook instagram tiktok twitter iphone ipad android
covid coronavirus vaccine vaccines lockdown startup startups ecommerce fintech podcast podcasts
okay ok emoji emojis meme memes gameplay livestream streaming streamer streamers influencer influencers
dataset datasets database databases metadata frontend backend javascript github api apis url urls html css
json pdf pdfs jpg png gif csv xml http https www json ui ux ai ml
cannot gonna wanna gotta kinda sorta yeah yep nope hey wow hmm
""".split()

UNCOUNTABLE = """
information advice furniture equipment homework housework knowledge luggage baggage feedback software
hardware scenery machinery jewelry jewellery garbage rubbish cutlery clothing traffic research evidence
progress vocabulary news weather music money bread rice water milk electricity pollution happiness
""".split()


def en_data(pkg):
    valid, nosuggest = hunspell_words(pkg)
    valid |= set(EXTRA_EN)
    # ‘ / ’ apostrophes are normalised by the engine; keep straight ones only.
    # Possessives ("John's") are handled by the engine, so they are not stored.
    words = sorted(
        w for w in valid if re.fullmatch(r"[A-Za-z][A-Za-z']*", w) and len(w) <= 30 and not w.endswith("'s")
    )

    def z(w):
        return zipf_frequency(w, "en", wordlist="large")

    # Bucket words by frequency (half-zipf steps).  Bucket 0 = unknown frequency.
    buckets = [[] for _ in range(16)]
    for w in words:
        f = max(z(w), z(w.lower()) if w[0].isupper() else 0)
        b = 0 if f <= 0 else min(15, max(1, int(f * 2) - 1))
        buckets[b].append(w)
    no_sug = sorted(w for w in nosuggest if w in valid)

    # Lexicon for grammar rules: inflections of frequent verbs / nouns / adjectives.
    common = [w for w in top_n_list("en", 60000, wordlist="large") if re.fullmatch(r"[a-z]+", w)]
    common_set = set(common)
    verbs, nouns, adjs = {}, {}, {}
    for w in common:
        lem = lemminflect.getAllLemmas(w)
        for pos, store, tags in (
            ("VERB", verbs, ("VB", "VBD", "VBN", "VBG", "VBZ")),
            ("NOUN", nouns, ("NN", "NNS")),
            ("ADJ", adjs, ("JJ", "JJR", "JJS")),
        ):
            for base in lem.get(pos, ()):
                if base in store or base not in common_set or base not in valid:
                    continue
                infl = lemminflect.getAllInflections(base, pos)
                if not infl:
                    continue
                forms = [infl.get(t, ("",))[0] for t in tags]
                if all(f == "" or f in valid for f in forms):
                    store[base] = forms
    # Keep verbs/nouns/adjectives that are common enough to be worth it.
    def keep(store, n):
        ranked = sorted(store, key=lambda b: -z(b))[:n]
        return {b: store[b] for b in ranked}

    verbs = keep(verbs, 4000)
    nouns = keep(nouns, 9000)
    adjs = keep(adjs, 2500)
    # Comparative/superlative only when it is a real single-word form.
    adjs = {b: f for b, f in adjs.items() if f[1] and f[1] != b}

    adj_adv = set()
    for w in common[:30000]:
        lem = lemminflect.getAllLemmas(w)
        if "ADJ" in lem or "ADV" in lem:
            adj_adv.add(w)

    def pack(store):
        return ";".join(b + ":" + ",".join("" if f == b else f for f in forms) for b, forms in store.items())

    return {
        "buckets": [" ".join(b) for b in buckets],
        "noSuggest": " ".join(no_sug),
        "verbs": pack(verbs),
        "nouns": pack(nouns),
        "adjs": pack(adjs),
        "adjAdv": " ".join(sorted(adj_adv)),
        "uncountable": " ".join(UNCOUNTABLE),
    }


# --------------------------------------------------------------------------
# Vietnamese syllables
# --------------------------------------------------------------------------

def vi_data():
    # The validator lives in JS (engine/src/vi.js); here we keep everything that
    # looks Vietnamese and let the engine re-validate at load time.
    letters = "a-zàáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ"
    rows = []
    for w in top_n_list("vi", 20000):
        w = unicodedata.normalize("NFC", w)
        if not re.fullmatch("[" + letters + "]{1,7}", w):
            continue
        rows.append((w, zipf_frequency(w, "vi")))
    return {"syllables": " ".join(f"{w}:{round(f * 10)}" for w, f in rows)}


def write_js(name, var, payload, note):
    OUT.mkdir(parents=True, exist_ok=True)
    body = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    text = (
        f"/* {note}\n * Generated by tools/build_engine_data.py – do not edit by hand. */\n"
        "(function (root) {\n"
        "  var E = (root.GLEngine = root.GLEngine || {});\n"
        "  E.data = E.data || {};\n"
        f"  E.data.{var} = {body};\n"
        "})(typeof globalThis !== 'undefined' ? globalThis : this);\n"
    )
    (OUT / name).write_text(text, encoding="utf-8")
    print("wrote", (OUT / name).relative_to(ROOT), f"{len(text.encode()) // 1024} KB")


def main():
    pkg = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "dictionary-en/package")
    en = en_data(pkg)
    write_js(
        "en.js",
        "en",
        en,
        "English word list: Hunspell en_US (dictionary-en 4.0.0, MIT AND BSD), word frequencies from\n"
        " * wordfreq 3.1.1 (CC BY-SA 4.0, https://github.com/rspeer/wordfreq), inflections from lemminflect (MIT).",
    )
    write_js(
        "vi.js",
        "vi",
        vi_data(),
        "Vietnamese syllable frequencies from wordfreq 3.1.1 (CC BY-SA 4.0, https://github.com/rspeer/wordfreq).",
    )


if __name__ == "__main__":
    main()
