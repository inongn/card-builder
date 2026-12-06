#!/usr/bin/env python3
"""Rebuilds the self-hosted fonts in src/fonts from the Google Fonts v2 latin files.

Run manually when the set of used icons or characters changes (needs `pip install fonttools brotli`):

    python3 tools/fonts/subset.py

* Roboto Flex (the app typeface, M3 Expressive) and Google Sans (normal + italic) and Google Sans Flex (both print-route only): reduced to the characters the app can render (printable ASCII,
  Latin-1, plus every other Latin-range character present in data/, locales/ and src/). Google Sans Flex is narrowed to wdth 60-100
  (the print layout asks for wdth 60; the default is 100). Roboto Flex keeps only the wght (300-800) and slnt (-10-0)
  axes; every other axis is pinned to its default.
* Material Icons: ligature rules for icon names that do not occur in the code or data are removed, then the font is
  reduced to the glyphs that remain. The characters of the names (a-z, 0-9, _) stay mapped so text is unaffected.

Roboto and Roboto Condensed are not used by any style and are not shipped.
"""
import io
import json
import re
import sys
import urllib.request
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'src' / 'fonts'
SRC = {
    'google-sans-normal': 'https://fonts.gstatic.com/s/googlesans/v76/4UaRrENHsxJlGDuGo1OIlJfC6l_24rlCK1Yo_Iq2vgCI.woff2',
    'google-sans-italic': 'https://fonts.gstatic.com/s/googlesans/v76/4UaXrENHsxJlGDuGo1OIlL3L2JB874GPhFI9_IqmuTCKjsg.woff2',
    'roboto-flex': 'https://fonts.gstatic.com/s/robotoflex/v31/NaNTepOXO_NexZs0b5QrzlOHb8wCikXpYqmZsWI-__OGbt8jZktqc2V3Zs0KvDLdBP8SBZtOs2IifRuUZQMsPJtUsR4DEK6cULNeUx9XgTnH37Ha_FIAp4Fm0PP1hw45DntW2x0wZGzhPmr1YNMYKYn9_1IQXGwJAiUJVUMdN5YUW4O8HtSCUhhK.woff2',
    'google-sans-flex': 'https://fonts.gstatic.com/s/googlesansflex/v28/t5tQIQcYNIWbFgDgAAzZ34auoVyXkJCOvoOmPWNbN5hF8Ju1x5tKByN2l9sI40swNJwGqXtYAZzz0jbmDYatsQ.woff2',
    'material-icons': 'https://fonts.gstatic.com/s/materialicons/v145/flUhRq6tzZclQEJ-Vdg-IuiaDsNc.woff2',
}
# unicode-range Google serves for the `latin` subset.
LATIN = [(0x0, 0xFF), (0x131, 0x131), (0x152, 0x153), (0x2BB, 0x2BC), (0x2C6, 0x2C6), (0x2DA, 0x2DA), (0x2DC, 0x2DC),
         (0x304, 0x304), (0x308, 0x308), (0x329, 0x329), (0x2000, 0x206F), (0x20AC, 0x20AC), (0x2122, 0x2122),
         (0x2191, 0x2191), (0x2193, 0x2193), (0x2212, 0x2212), (0x2215, 0x2215), (0xFEFF, 0xFEFF), (0xFFFD, 0xFFFD)]


def in_latin(cp):
    return any(a <= cp <= b for a, b in LATIN)


def read_files(exts, *dirs):
    for d in dirs:
        for p in sorted((ROOT / d).rglob('*')):
            if p.is_file() and p.suffix in exts and 'node_modules' not in p.parts and 'fonts' not in p.parts:
                yield p.read_text(encoding='utf8', errors='ignore')


def used_chars():
    chars = set(range(0x20, 0x7F)) | set(range(0xA0, 0x100))
    for text in read_files({'.yml', '.json', '.js', '.jsx', '.ts', '.tsx', '.css', '.md'}, 'data', 'locales', 'src'):
        chars |= {ord(c) for c in text if in_latin(ord(c)) and ord(c) >= 0x20}
    return chars


def used_icon_names():
    """Every quoted lowercase identifier in src (superset of the icon names) plus `icon:` values in the data."""
    names = set()
    for text in read_files({'.js', '.jsx', '.ts', '.tsx', '.html'}, 'src'):
        names |= set(re.findall(r"""['"`]([a-z][a-z0-9_]*)['"`]""", text))
    for text in read_files({'.yml'}, 'data'):
        names |= set(re.findall(r'^\s*icon:\s*([a-z][a-z0-9_]*)\s*$', text, re.M))
    return names


def download(name):
    cache = Path('/tmp') / f'aspida-font-{name}.woff2'
    if not cache.exists():
        cache.write_bytes(urllib.request.urlopen(SRC[name]).read())
    return TTFont(io.BytesIO(cache.read_bytes()))


def save(font, name):
    font.flavor = 'woff2'
    path = OUT / f'{name}.woff2'
    font.save(path)
    print(f'{name}: {path.stat().st_size} bytes')


def subset_text(font, codepoints):
    opts = subset.Options()
    opts.layout_features = ['*']
    opts.notdef_outline = True
    opts.name_IDs = [1, 2, 3, 4, 6]
    # Keep the hinting program (`prep`). Google serves it to desktop browsers and omits it for mobile user agents; desktop
    # Chromium lays text out differently with and without it, so the desktop variant keeps desktop rendering unchanged.
    opts.hinting = True
    s = subset.Subsetter(opts)
    s.populate(unicodes=sorted(codepoints))
    s.subset(font)
    return font


def material_icons(used):
    font = download('material-icons')
    cmap = font.getBestCmap()
    rev = {v: k for k, v in cmap.items()}
    kept = set()
    for lookup in font['GSUB'].table.LookupList.Lookup:
        for st in lookup.SubTable:
            st = getattr(st, 'ExtSubTable', st)
            for first in list(st.ligatures):
                keep = []
                for lig in st.ligatures[first]:
                    name = ''.join(chr(rev[g]) for g in [first] + lig.Component)
                    if name in used:
                        keep.append(lig)
                        kept.add(name)
                if keep:
                    st.ligatures[first] = keep
                else:
                    del st.ligatures[first]
    base = {ord(c) for c in 'abcdefghijklmnopqrstuvwxyz0123456789_'}
    subset_text(font, base)
    return font, kept


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    chars = used_chars()
    for name in ('google-sans-normal', 'google-sans-italic'):
        save(subset_text(download(name), chars), name)
    roboto = subset_text(download('roboto-flex'), chars)
    limits = {a.axisTag: a.defaultValue for a in roboto['fvar'].axes}
    limits.update({'wght': (300, 800), 'slnt': (-10, 0)})
    save(instancer.instantiateVariableFont(roboto, limits), 'roboto-flex')
    flex = subset_text(download('google-sans-flex'), chars)
    save(instancer.instantiateVariableFont(flex, {'wdth': (60, 100)}), 'google-sans-flex')
    icons, kept = material_icons(used_icon_names())
    save(icons, 'material-icons')
    (ROOT / 'tools' / 'fonts' / 'icons.json').write_text(json.dumps(sorted(kept), indent=1) + '\n')
    print(f'{len(kept)} icons kept, {len(chars)} text characters')


if __name__ == '__main__':
    sys.exit(main())
