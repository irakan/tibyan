"""Font jobs for pipeline/build/assets.ts, run with fontTools through uv (see assets.ts).

reencode  <jobs.json>                    re-encode WOFF2 files: [[in, out], ...], dropping hollow frames (below);
                                         an output whose content would not change keeps its bytes
static    <in> <out> <unicodes> [axes] [features]
                                         pin variable axes (default values unless given as tag=value),
                                         subset to the code points in <unicodes> (one U+XXXX per line),
                                         keep the OpenType layout features listed (comma-separated; default:
                                         every feature), write WOFF2.
"""
import io
import json
import os
import sys

from fontTools import subset
from fontTools.pens.recordingPen import RecordingPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer


def rectangles(glyphset, name):
    """The glyph's outline as axis-aligned rectangles (x0, y0, x1, y1), or None if it is anything else."""
    pen = RecordingPen()
    glyphset[name].draw(pen)
    ops = [op for op, _ in pen.value]
    if not ops or len(ops) % 5 or ops != ['moveTo', 'lineTo', 'lineTo', 'lineTo', 'closePath'] * (len(ops) // 5):
        return None
    out = []
    for i in range(0, len(ops), 5):
        points = [pen.value[i + j][1][0] for j in range(4)]
        xs = sorted({x for x, _ in points})
        ys = sorted({y for _, y in points})
        if len(xs) != 2 or len(ys) != 2:
            return None
        out.append((xs[0], ys[0], xs[1], ys[1]))
    return out


def hollow_frame(glyphset, name):
    """A thin hollow frame: one rectangle strictly inside another, its edge thin beside the frame's size.
    Not a solid bar drawn as two identical rectangles (the sajda overline on page 293 is one)."""
    rects = rectangles(glyphset, name)
    if not rects or len(rects) != 2:
        return False
    outer, inner = sorted(rects, key=lambda r: (r[2] - r[0]) * (r[3] - r[1]), reverse=True)
    if not (outer[0] < inner[0] and outer[1] < inner[1] and inner[2] < outer[2] and inner[3] < outer[3]):
        return False
    edge = max(inner[0] - outer[0], inner[1] - outer[1], outer[2] - inner[2], outer[3] - inner[3])
    return edge * 8 <= min(outer[2] - outer[0], outer[3] - outer[1])


def drop_frames(font):
    """QCF V4's colour glyphs draw a hollow frame, as a layer of its own, around the last vowel of a word that a pause
    sign follows (528 frames in 526 glyphs, on 279 of the 604 pages; the pause sign is the word's next glyph, untouched).
    The standard print has no such frames, and on screen they read as an empty box (spec §2, UX 12). The frame layer
    goes; the vowel and every other layer stay. A glyph is never left without layers. Returns the glyphs changed."""
    if 'COLR' not in font or font['COLR'].version != 0:
        return []
    glyphset = font.getGlyphSet()
    layers_of = font['COLR'].ColorLayers
    changed = []
    for base, layers in list(layers_of.items()):
        keep = [layer for layer in layers if not hollow_frame(glyphset, layer.name)]
        if keep and len(keep) < len(layers):
            layers_of[base] = keep
            changed.append(base)
    return changed


def same_content(a, b):
    """Whether two fonts hold the same tables, head's save date and whole-file checksum aside."""
    if set(a.reader.keys()) != set(b.reader.keys()):
        return False
    if any(a.reader[tag] != b.reader[tag] for tag in a.reader.keys() if tag != 'head'):
        return False
    skip = {'modified', 'checkSumAdjustment'}
    fields = lambda font: {k: v for k, v in vars(font['head']).items() if k not in skip and not k.startswith('table')}
    return fields(a) == fields(b)


def reencode(jobs_file):
    frames = 0
    pages = 0
    kept = 0
    for src, dst in json.load(open(jobs_file)):
        font = TTFont(src)
        changed = drop_frames(font)
        frames += len(changed)
        pages += bool(changed)
        font.flavor = 'woff2'
        data = io.BytesIO()
        font.save(data)
        # A file whose content is unchanged keeps its bytes: installed apps fetch again every page font whose
        # hash changes (content/manifest.ts), and a save date is no reason to.
        if os.path.exists(dst) and same_content(TTFont(io.BytesIO(data.getvalue())), TTFont(dst)):
            kept += 1
            os.utime(dst)  # up to date: not checked again until its source changes
        else:
            with open(dst, 'wb') as out:
                out.write(data.getvalue())
        # read back: the file has no frame left on any glyph that has other layers
        assert not drop_frames(TTFont(dst)), f'{dst}: a hollow frame is still drawn'
    print(f'hollow frames dropped: {frames} glyphs on {pages} pages; {kept} files unchanged')


def static(src, dst, unicodes_file, axes_arg='', features_arg=''):
    font = TTFont(src)
    if 'fvar' in font:
        pins = {a.axisTag: a.defaultValue for a in font['fvar'].axes}
        keep = {}
        for item in filter(None, axes_arg.split(',')):
            tag, value = item.split('=')
            lo, _, hi = value.partition(':')
            keep[tag] = (float(lo), float(hi)) if hi else float(lo)
        pins.update(keep)
        full = {a.axisTag: (a.minValue, a.maxValue) for a in font['fvar'].axes}
        limits = {tag: v for tag, v in pins.items() if v != full[tag]}
        if limits:
            font = instancer.instantiateVariableFont(font, limits)
        if limits and 'fvar' in font:
            # a font still variable after instancing (some axes pinned, some kept as ranges) is saved and reloaded:
            # pinning Noto Sans Arabic's wdth axis leaves gvar without entries for the glyphs that no longer vary,
            # and the subsetter fails on them. Fully pinned and untouched fonts skip this, so their output is as before.
            buf = io.BytesIO()
            font.save(buf)
            buf.seek(0)
            font = TTFont(buf)
    unicodes = [int(line.strip()[2:], 16) for line in open(unicodes_file) if line.strip()]
    options = subset.Options()
    options.layout_features = features_arg.split(',') if features_arg else ['*']
    options.name_IDs = ['*']
    options.notdef_outline = True
    options.hinting = False
    options.flavor = 'woff2'
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=unicodes)
    subsetter.subset(font)
    font.flavor = 'woff2'
    font.save(dst)


if __name__ == '__main__':
    cmd, *args = sys.argv[1:]
    {'reencode': reencode, 'static': static}[cmd](*args)
