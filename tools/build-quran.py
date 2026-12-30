"""Builds web/quran/v1/*.json from the published source files, changing nothing.

Usage: python tools/build-quran.py <folder with tanzil.txt, tanzil-data.js, rwwad.csv>
  tanzil.txt      https://tanzil.net/download  (Uthmani, "text with aya numbers")
  tanzil-data.js  https://tanzil.net/res/text/metadata/quran-data.js
  rwwad.csv       https://quranenc.com/en/browse/english_rwwad  (CSV)
Both licences forbid changing the text. To update, put new files under a new
version folder so nobody is left with a half-cached mix.
"""
import csv, hashlib, io, json, os, re, sys
src = sys.argv[1]; out = os.path.join(os.path.dirname(__file__), "..", "web", "quran", "v1")
read = lambda n: open(os.path.join(src, n), encoding="utf-8-sig", newline="").read()
ar = {}
for line in read("tanzil.txt").splitlines():
    p = line.split("|")
    if len(p) == 3 and p[0].isdigit(): ar.setdefault(int(p[0]), []).append(p[2])
raw = read("rwwad.csv"); version = re.search(r"\((v[\d.]+)", raw).group(1)
en = {}
for r in csv.DictReader(io.StringIO(raw[raw.index("id,sura,aya"):])): en.setdefault(int(r["sura"]), []).append([r["translation"], r["footnotes"]])
meta = read("tanzil-data.js")
block = lambda name: re.search(r"QuranData\.%s = \[(.*?)\n\];" % name, meta.replace("\r", ""), re.S).group(1)
suras = re.findall(r"\[(\d+), (\d+), (\d+), (\d+), '((?:[^'\\]|\\.)*)', [\"']((?:[^\"\\]|\\.)*?)[\"'], [\"'](.*?)[\"'], '(\w+)'\]", block("Sura"))
juz = [[int(a), int(b)] for a, b in re.findall(r"\[(\d+), (\d+)\]", block("Juz"))][:30]
assert len(suras) == 114 and len(juz) == 30, (len(suras), len(juz))
for n in range(1, 115):
    assert len(ar[n]) == len(en[n]) == int(suras[n - 1][1]), n
    json.dump({"ar": ar[n], "en": en[n]}, open(os.path.join(out, "%03d.json" % n), "w", encoding="utf-8", newline="\n"), ensure_ascii=False, separators=(",", ":"))
json.dump({"translationVersion": version, "juz": juz, "suras": [[s[4], s[5], s[6].replace("\\'", "'"), int(s[1])] for s in suras]},
          open(os.path.join(out, "index.json"), "w", encoding="utf-8", newline="\n"), ensure_ascii=False, separators=(",", ":"))
digest = lambda parts: hashlib.sha256("\n".join(parts).encode()).hexdigest()
print("verses", sum(map(len, ar.values())), "translation", version)
print("arabic sha256", digest([v for n in range(1, 115) for v in ar[n]]))
print("english sha256", digest([v + "|" + f for n in range(1, 115) for v, f in en[n]]))
