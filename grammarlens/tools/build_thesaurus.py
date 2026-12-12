#!/usr/bin/env python3
"""Build engine/data/thes-en.js – the English synonym list used by GrammarLens.

    python3 tools/build_thesaurus.py <path to WordNet 3.0 "wordnet" folder>

Source: Princeton WordNet 3.0 (WordNet licence – free to use, copy and redistribute with
the copyright notice, see THIRD_PARTY_NOTICES.md). Needs the Python packages nltk and wordfreq.

Only common headwords (wordfreq zipf >= 3) and their most used senses are kept, and only
synonyms that are themselves reasonably common, so that suggestions read naturally.

Output format (compact JSON):
    { "<word>": [ [pos, gloss, "syn1,syn2,…"], … ] }
pos is n / v / a / r (noun, verb, adjective, adverb); gloss is a short definition, given only
when the word has several meanings, so the user can pick the right group.
"""
import json
import pathlib
import re
import sys

from nltk.corpus.reader.wordnet import WordNetCorpusReader
from wordfreq import zipf_frequency

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "engine" / "data"

MIN_HEAD = 3.2  # headword must be at least this common
MIN_SYN = 3.0  # a synonym must be at least this common
MAX_SENSES = 3
MAX_PER_SENSE = 5
WORD_RE = re.compile(r"^[a-z][a-z'-]*( [a-z][a-z'-]*)?$")

# Synonyms that are technically right but rude, offensive or confusing as a suggestion.
BLOCK = set(
    """
    ass arse bastard bitch bloody bugger cock crap damn dick fuck fucking hell piss prick pussy shit slut whore
    nigger negro retard retarded spastic cripple dyke fag faggot queer gay homo jap chink kike
    sod bum tit tits boob boobs knocker knockers screw screwing lay laid bang shag hump
    kill killing die dying
    """.split()
)
# Headwords for which WordNet's synonyms are mostly unhelpful.
SKIP_HEAD = set("be have do get go say make let will would can could shall should may might must one two".split())

POS_MAP = {"n": "n", "v": "v", "a": "a", "s": "a", "r": "r"}


def zipf(w):
    return zipf_frequency(w, "en", wordlist="large")


def clean(name):
    return name.replace("_", " ")


def short_gloss(syn):
    g = syn.definition().split(";")[0].strip()
    g = re.sub(r"\s*\([^)]*\)", "", g)
    if len(g) > 42:
        g = g[:40].rsplit(" ", 1)[0] + "…"
    return g


def lemma_count(syn, word):
    for lem in syn.lemmas():
        if lem.name().lower() == word:
            return lem.count()
    return 0


def candidates(syn, pos):
    """(name, score) pairs: synonyms in the synset, plus close adjectives of the same cluster.
    The score prefers words that are often used in this very meaning (SemCor counts)."""
    out = [(lem.name(), lem.count()) for lem in syn.lemmas()]
    if pos == "a":
        # adjective clusters: head <-> satellites ("big" ~ "large", "huge"…); only well-used ones
        for sim in syn.similar_tos():
            for lem in sim.lemmas():
                if lem.count() >= 1:
                    out.append((lem.name(), lem.count() - 1))
    return out


def senses_for(wn, word, pos):
    syns = [s for s in wn.synsets(word) if POS_MAP[s.pos()] == pos]
    if not syns:
        return []
    counts = [lemma_count(s, word) for s in syns]
    first = counts[0]
    keep = []
    for i, (s, c) in enumerate(zip(syns, counts)):
        if i == 0 or (first == 0 and i < 2) or (c >= 2 and c >= 0.15 * first):
            keep.append(s)
        if len(keep) >= MAX_SENSES + 2:
            break
    return keep


def build(wn_dir):
    import nltk

    # nltk only reads corpora from folders on its data path (…/nltk_data/corpora/wordnet).
    nltk.data.path.insert(0, str(wn_dir.resolve().parent.parent))
    wn = WordNetCorpusReader(str(wn_dir.resolve()), None)
    heads = set()
    for pos in ("n", "v", "a", "r"):
        for lem in wn.all_lemma_names(pos=pos):
            if "_" in lem or not lem.isalpha() or lem != lem.lower():
                continue
            heads.add(lem)
    print("WordNet single-word lemmas:", len(heads))
    zcache = {}

    def z(w):
        if w not in zcache:
            zcache[w] = zipf(w)
        return zcache[w]

    out = {}
    for word in sorted(heads):
        if word in SKIP_HEAD or len(word) < 2 or z(word) < MIN_HEAD:
            continue
        entry = []
        for pos in ("a", "v", "n", "r"):
            seen = {word}
            groups = []
            for syn in senses_for(wn, word, pos):
                scored = []
                for name, count in candidates(syn, pos):
                    c = clean(name)
                    if c in seen or c.lower() != c or not WORD_RE.match(c) or c in BLOCK:
                        continue
                    if any(part in BLOCK for part in c.split()):
                        continue
                    # skip simple inflections / spelling variants of the headword
                    if c.startswith(word) and len(c) - len(word) <= 2 and " " not in c:
                        continue
                    if word.startswith(c) and len(word) - len(c) <= 2:
                        continue
                    if c.endswith("ise") and z(c[:-3] + "ize") > 0:  # keep US spelling only
                        continue
                    if "-" in c and z(c) < 3.6:
                        continue
                    if z(c) < MIN_SYN:
                        continue
                    seen.add(c)
                    scored.append((min(count, 20) * 0.15 + z(c), c))
                if not scored:
                    continue
                scored.sort(reverse=True)
                groups.append((short_gloss(syn), [c for _, c in scored[:MAX_PER_SENSE]]))
                if len(groups) >= MAX_SENSES:
                    break
            for gloss, syns in groups:
                entry.append([pos, gloss, ",".join(syns)])
        if not entry:
            continue
        if len(entry) == 1:
            entry[0][1] = ""
        out[word] = entry
    return out


def main():
    wn_dir = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "wordnet")
    data = build(wn_dir)
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    text = (
        "/* English synonyms from Princeton WordNet 3.0 (WordNet 3.0 Copyright 2006 by Princeton University;\n"
        " * free to use, copy and distribute – see THIRD_PARTY_NOTICES.md), filtered with wordfreq frequencies.\n"
        " * Generated by tools/build_thesaurus.py – do not edit by hand. */\n"
        "(function (root) {\n"
        "  var E = (root.GLEngine = root.GLEngine || {});\n"
        "  E.data = E.data || {};\n"
        f"  E.data.thesEn = {body};\n"
        "})(typeof globalThis !== 'undefined' ? globalThis : this);\n"
    )
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "thes-en.js").write_text(text, encoding="utf-8")
    print("wrote engine/data/thes-en.js", len(data), "words", f"{len(text.encode()) // 1024} KB")


if __name__ == "__main__":
    main()
