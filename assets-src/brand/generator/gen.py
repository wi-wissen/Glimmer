"""Glimmer logo round 2: builds SVG wordmarks (light/dark) and icons.
Glyphs are converted to paths with fontTools, so the SVGs need no fonts.
Usage: python3 gen.py FONT_DIR OUT_DIR
"""
import sys, os, math
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

FD, OUT = sys.argv[1], sys.argv[2]
_cache = {}

INK = '#2B2128'      # warm near-black plum
CREAM = '#F5EDE0'
DARKBG = '#1C181B'
GOLD = '#DE9B32'
GOLD_L = '#F4BE58'
GLOW = '#FFE3A1'


def font(name, axes=None):
    key = (name, tuple(sorted((axes or {}).items())))
    if key not in _cache:
        f = TTFont(os.path.join(FD, name))
        if axes:
            f = instancer.instantiateVariableFont(f, axes)
        _cache[key] = f
    return _cache[key]


def word(name, axes, text, track=0):
    """Return glyph list in a 1000-unit em, y down (svg), baseline 0."""
    f = font(name, axes)
    gs = f.getGlyphSet(); cmap = f.getBestCmap(); s = 1000 / f['head'].unitsPerEm
    x = 0; out = []
    for ch in text:
        g = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        gs[g].draw(TransformPen(pen, (s, 0, 0, -s, x, 0)))
        bp = BoundsPen(gs); gs[g].draw(bp)
        b = bp.bounds or (0, 0, 0, 0)
        out.append(dict(ch=ch, x=x, d=pen.getCommands(),
                        x0=x + b[0] * s, x1=x + b[2] * s, top=-b[3] * s, bot=-b[1] * s))
        x += gs[g].width * s + track
    xh = f['OS/2'].sxHeight * s
    return dict(g=out, w=x - track, xh=xh, d=' '.join(o['d'] for o in out))


def sparkle(cx, cy, r, waist=0.13, rot=0):
    w = r * waist
    pts = []
    for k in range(4):
        a = math.radians(rot + 90 * k - 90)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    d = f'M{pts[0][0]:.1f},{pts[0][1]:.1f}'
    for k in range(4):
        p1, p2 = pts[k], pts[(k + 1) % 4]
        c = (cx + (p1[0] + p2[0] - 2 * cx) * waist, cy + (p1[1] + p2[1] - 2 * cy) * waist)
        d += f' Q{c[0]:.1f},{c[1]:.1f} {p2[0]:.1f},{p2[1]:.1f}'
    return d + 'Z'


def svg(vb, body, defs='', style=''):
    x, y, w, h = vb
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x:.0f} {y:.0f} {w:.0f} {h:.0f}" '
            f'width="{w:.0f}" height="{h:.0f}"><defs>{defs}</defs>'
            f'{"<style>"+style+"</style>" if style else ""}{body}</svg>')


def save(name, s):
    open(os.path.join(OUT, name), 'w').write(s)


def save2(name, vb, body, defs, style):
    """static file (no animation) + -anim variant"""
    save(name, svg(vb, body, defs))
    save(name.replace('.svg', '-anim.svg'), svg(vb, body, defs, style))


def wm_box(W, top=-820, bot=260, pad=60):
    return (-pad, top, W['w'] + 2 * pad, bot - top)


def icon(name, body, bg, defs='', style='', r=48):
    s = svg((0, 0, 256, 256), f'<rect width="256" height="256" rx="{r}" fill="{bg}"/>' + body, defs, style)
    save(name, s)


def glyph(W, ch, n=0):
    return [g for g in W['g'] if g['ch'] == ch][n]


# ---------------------------------------------------------------- 1 glint sweep
def c1():
    W = word('YoungSerif-Regular.ttf', None, 'Glimmer', 8)
    m1 = glyph(W, 'm')
    bx = m1['x0'] - 40
    for mode, fg, band in (('light', INK, '#FFF6E2'), ('dark', CREAM, '#FFFFFF')):
        peak = GOLD_L if mode == 'light' else GOLD
        defs = (f'<clipPath id="t"><path d="{W["d"]}"/></clipPath>'
                f'<linearGradient id="b" x1="0" x2="1"><stop offset="0" stop-color="{peak}" stop-opacity="0"/>'
                f'<stop offset=".42" stop-color="{peak}" stop-opacity=".9"/><stop offset=".5" stop-color="{band}" stop-opacity="1"/>'
                f'<stop offset=".58" stop-color="{peak}" stop-opacity=".9"/><stop offset="1" stop-color="{peak}" stop-opacity="0"/></linearGradient>')
        style = ('@keyframes s{0%%{transform:translateX(-%dpx)}60%%,100%%{transform:translateX(%dpx)}}' % (bx+900, W['w']-bx+900) +
                 '.sw{animation:s 4.5s cubic-bezier(.5,0,.3,1) infinite;animation-delay:-1.6s}'
                 '@keyframes tw{0%,30%{opacity:0;transform:scale(.2)}36%{opacity:1;transform:scale(1)}48%,100%{opacity:0;transform:scale(.3)}}'
                 '.st{transform-box:fill-box;transform-origin:center;animation:tw 4.5s infinite;animation-delay:-1.6s}')
        body = (f'<path d="{W["d"]}" fill="{fg}"/>'
                f'<g clip-path="url(#t)"><g class="sw" transform="skewX(-24)"><rect x="{bx-150}" y="-900" width="640" height="1300" fill="url(#b)"/>'
                f'<rect x="{bx+560}" y="-900" width="60" height="1300" fill="{band}" opacity=".8"/></g></g>'
                f'<g class="st"><path d="{sparkle(m1["x0"]+600, m1["top"]-120, 100, .11)}" fill="{GOLD_L}"/></g>')
        save2(f'c01-{mode}.svg', wm_box(W, -880), body, defs, style)
    defs = (f'<clipPath id="t"><rect width="256" height="256" rx="48"/></clipPath>'
            f'<linearGradient id="b" x1="0" x2="1"><stop offset="0" stop-color="{GOLD}" stop-opacity="0"/>'
            f'<stop offset=".45" stop-color="{GOLD_L}" stop-opacity=".9"/><stop offset=".55" stop-color="#FFF6E2"/><stop offset="1" stop-color="{GOLD}" stop-opacity="0"/></linearGradient>')
    body = (f'<g clip-path="url(#t)"><g transform="skewX(-24)"><rect x="140" y="0" width="100" height="256" fill="url(#b)" opacity=".75"/>'
            f'<rect x="252" y="0" width="10" height="256" fill="#FFF6E2" opacity=".6"/></g></g>'
            f'<path d="{sparkle(190, 66, 38, .11)}" fill="#FFF6E2"/>')
    icon('c01-icon.svg', body, INK, defs)


# ---------------------------------------------------------------- 2 hidden spark+
def bigspark(cx, cy, r, col, glow=True, gid='gl'):
    s = ''
    if glow:
        s += f'<circle cx="{cx}" cy="{cy}" r="{r*1.25:.0f}" fill="url(#{gid})"/>'
    s += f'<path d="{sparkle(cx, cy, r*0.55, .16, 45)}" fill="{col}" opacity=".55"/>'
    s += f'<path d="{sparkle(cx, cy, r, .12)}" fill="{col}"/>'
    return s


def c2():
    W = word('Fraunces.ttf', dict(wght=620, opsz=72, SOFT=100, WONK=0), 'Glımmer', 6)
    i = glyph(W, 'ı'); e = glyph(W, 'e')
    cx = (i['x0'] + i['x1']) / 2; cy = i['top'] - 175
    ex = (e['x0'] + e['x1']) / 2 + 6; ey = -W['xh'] * 0.70
    for mode, fg, gold in (('light', INK, GOLD), ('dark', CREAM, GOLD_L)):
        defs = (f'<radialGradient id="gl"><stop offset="0" stop-color="{GLOW}" stop-opacity=".95"/>'
                f'<stop offset="1" stop-color="{GLOW}" stop-opacity="0"/></radialGradient>')
        style = ('@keyframes tw{0%,70%,100%{opacity:.5;transform:scale(.7)}80%{opacity:1;transform:scale(1.15)}}'
                 '.h{transform-box:fill-box;transform-origin:center;animation:tw 5s infinite;animation-delay:-4s}')
        body = (f'<path d="{W["d"]}" fill="{fg}"/>' + bigspark(cx, cy, 120, gold) +
                f'<path class="h" d="{sparkle(ex, ey, 40, .14)}" fill="{gold}"/>')
        save2(f'c02-{mode}.svg', wm_box(W, -900), body, defs, style)
    defs = (f'<radialGradient id="gl"><stop offset="0" stop-color="{GLOW}" stop-opacity=".55"/>'
            f'<stop offset="1" stop-color="{GLOW}" stop-opacity="0"/></radialGradient>')
    icon('c02-icon.svg', bigspark(118, 136, 82, GOLD_L) + f'<path d="{sparkle(196, 62, 20, .14)}" fill="{GOLD_L}" opacity=".9"/>', INK, defs)


# ---------------------------------------------------------------- 3 constellation
def c3():
    W = word('Outfit.ttf', dict(wght=300), 'Glımmer', 30)
    G, l, i, m1, m2, e, r = W['g']
    ic = (i['x0'] + i['x1']) / 2
    pts = [(l['x0'] - 160, l['top'] - 30, 62), (ic, i['top'] - 170, 105),
           (m2['x0'] + 40, m2['top'] - 360, 72), (e['x1'] - 20, e['top'] - 230, 56),
           (r['x1'] + 100, r['top'] - 420, 84)]
    path = 'M' + ' L'.join(f'{x:.0f},{y:.0f}' for x, y, _ in pts)
    for mode, fg, gold, line in (('light', INK, GOLD, '#CDBB9F'), ('dark', CREAM, GOLD_L, '#77695A')):
        body = (f'<path d="{W["d"]}" fill="{fg}"/>'
                f'<path d="{path}" fill="none" stroke="{line}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>'
                + ''.join(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{s*.9:.0f}" fill="{"#fff" if mode=="light" else DARKBG}"/>'
                          f'<path d="{sparkle(x, y, s, .14)}" fill="{gold}"/>' for x, y, s in pts))
        save(f'c03-{mode}.svg', svg((-60, -1200, r['x1'] + 260, 1360), body))
    P = [(56, 176, 20), (112, 104, 34), (182, 140, 24), (206, 58, 18)]
    path = 'M' + ' L'.join(f'{x},{y}' for x, y, _ in P)
    icon('c03-icon.svg', f'<path d="{path}" fill="none" stroke="#7A6B5C" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
         + ''.join(f'<circle cx="{x}" cy="{y}" r="{s*.9:.0f}" fill="{INK}"/><path d="{sparkle(x, y, s, .14)}" fill="{GOLD_L}"/>' for x, y, s in P), INK)


# ---------------------------------------------------------------- 4 star rise
def c4():
    W = word('Nunito.ttf', dict(wght=900), 'Glimmer', 10)
    m1, m2 = glyph(W, 'm'), glyph(W, 'm', 1)
    cx = (m1['x1'] + m2['x0']) / 2; cy = m1['top'] - 40
    for mode, fg, gold in (('light', INK, GOLD), ('dark', CREAM, GOLD_L)):
        defs = (f'<radialGradient id="gl"><stop offset="0" stop-color="{GLOW}" stop-opacity=".9"/>'
                f'<stop offset="1" stop-color="{GLOW}" stop-opacity="0"/></radialGradient>'
                f'<clipPath id="up"><rect x="-200" y="-2000" width="5000" height="{2000+cy+40:.0f}"/></clipPath>')
        style = ('@keyframes up{0%{transform:translateY(90px);opacity:0}30%,100%{transform:translateY(0);opacity:1}}'
                 '.r{animation:up 5s ease-out infinite}')
        body = (f'<g class="r"><circle cx="{cx}" cy="{cy-60}" r="190" fill="url(#gl)"/>'
                f'<path d="{sparkle(cx, cy-120, 110, .13)}" fill="{gold}"/></g>'
                f'<path d="{W["d"]}" fill="{fg}"/>')
        save2(f'c04-{mode}.svg', wm_box(W, -900), body, defs, style)
    defs = (f'<radialGradient id="gl"><stop offset="0" stop-color="{GLOW}" stop-opacity=".7"/>'
            f'<stop offset="1" stop-color="{GLOW}" stop-opacity="0"/></radialGradient>')
    hills = ('M40,214 L40,150 A44,44 0 0 1 128,150 A44,44 0 0 1 216,150 L216,214 Z')
    icon('c04-icon.svg', f'<circle cx="128" cy="98" r="70" fill="url(#gl)"/><path d="{sparkle(128, 78, 46, .13)}" fill="{GOLD_L}"/>'
         f'<path d="{hills}" fill="{CREAM}"/>', INK, defs)


# ---------------------------------------------------------------- 5 light reveal
def c5():
    W = word('Fraunces.ttf', dict(wght=560, opsz=72, SOFT=100, WONK=0), 'Glimmer', 10)
    i = glyph(W, 'i'); m = glyph(W, 'm')
    cx = m['x0'] - 20; cy = -W['xh'] * 0.45
    for mode, base, fg, pool in (('light', '#E6DED6', INK, '#FFE9B8'), ('dark', '#3A3236', CREAM, '#7A5A2A')):
        defs = (f'<radialGradient id="m" cx="{cx}" cy="{cy}" r="700" gradientUnits="userSpaceOnUse">'
                f'<stop offset=".4" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient>'
                f'<mask id="k"><rect x="-200" y="-1200" width="6000" height="2000" fill="url(#m)"/></mask>'
                f'<radialGradient id="p" cx="{cx}" cy="{cy}" r="560" gradientUnits="userSpaceOnUse">'
                f'<stop offset="0" stop-color="{pool}" stop-opacity=".9"/><stop offset="1" stop-color="{pool}" stop-opacity="0"/></radialGradient>')
        body = (f'<circle cx="{cx}" cy="{cy}" r="560" fill="url(#p)"/>'
                f'<path d="{W["d"]}" fill="{base}"/><path d="{W["d"]}" fill="{fg}" mask="url(#k)"/>')
        save(f'c05-{mode}.svg', svg((-60, cy - 600, W['w'] + 120, 1200), body, defs))
    defs = ('<radialGradient id="p"><stop offset="0" stop-color="#FFD98A" stop-opacity=".9"/>'
            '<stop offset=".6" stop-color="#C78A35" stop-opacity=".35"/><stop offset="1" stop-color="#C78A35" stop-opacity="0"/></radialGradient>')
    icon('c05-icon.svg', f'<circle cx="140" cy="118" r="110" fill="url(#p)"/><path d="{sparkle(140, 118, 40, .13)}" fill="#FFF6E0"/>'
         f'<path d="{sparkle(60, 196, 12, .14)}" fill="#4A3E44"/>', INK, defs)


# ---------------------------------------------------------------- 6 shine marks
def ticks(cx, cy, r0, r1, angles, col, sw):
    s = ''
    for a in angles:
        t = math.radians(a)
        s += (f'<line x1="{cx + r0*math.cos(t):.1f}" y1="{cy + r0*math.sin(t):.1f}" '
              f'x2="{cx + r1*math.cos(t):.1f}" y2="{cy + r1*math.sin(t):.1f}" stroke="{col}" stroke-width="{sw}" stroke-linecap="round"/>')
    return s


def c6():
    W = word('BricolageGrotesque.ttf', dict(opsz=72, wdth=100, wght=750), 'Glımmer', 4)
    i = glyph(W, 'ı')
    cx = (i['x0'] + i['x1']) / 2; R = (i['x1'] - i['x0']) * 0.62; cy = i['top'] - 70 - R
    for mode, fg, gold, hi in (('light', INK, GOLD, '#FFFFFF'), ('dark', CREAM, GOLD_L, '#FFFFFF')):
        body = (f'<path d="{W["d"]}" fill="{fg}"/>'
                f'<circle cx="{cx:.0f}" cy="{cy:.0f}" r="{R:.0f}" fill="{gold}"/>'
                f'<path d="M{cx-R*.55:.0f},{cy+R*.05:.0f} A{R*.56:.0f},{R*.56:.0f} 0 0 1 {cx-R*.05:.0f},{cy-R*.55:.0f}" fill="none" '
                f'stroke="{hi}" stroke-width="{R*.22:.0f}" stroke-linecap="round"/>'
                + ticks(cx + R * .9, cy - R * .9, 40, 150, (-95, -45, 5), gold, 26))
        save(f'c06-{mode}.svg', svg((-60, cy - R - 200, W['w'] + 180, 260 - (cy - R - 200)), body))
    icon('c06-icon.svg', f'<circle cx="112" cy="146" r="66" fill="{GOLD_L}"/>'
         f'<path d="M76,148 A38,38 0 0 1 110,110" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round"/>'
         + ticks(172, 86, 22, 62, (-95, -45, 5), CREAM, 13), INK)


# ---------------------------------------------------------------- 7 firefly path
def c7():
    W = word('InstrumentSerif-Italic.ttf', None, 'Glımmer', 14)
    G, l, i, m1, m2, e, r = W['g']
    # the i's dot has flown off: dotted trail from the tittle spot, one loop over "mm", firefly above the r
    sx = (i['x0'] + i['x1']) / 2 + 40; sy = i['top'] - 110
    xe = r['x1'] + 60; ye = -880
    lx = m2['x0'] + 60
    d = (f'M{sx:.0f},{sy:.0f} C{sx+120:.0f},{sy-140:.0f} {lx-160:.0f},{-700} {lx:.0f},{-760} '
         f'C{lx+190:.0f},{-820} {lx+170:.0f},{-1030} {lx+20:.0f},{-1000} '
         f'C{lx-120:.0f},{-970} {lx-40:.0f},{-760} {lx+220:.0f},{-760} '
         f'C{e["x1"]:.0f},{-760} {xe-120:.0f},{ye+40} {xe:.0f},{ye}')
    for mode, fg, gold, trail in (('light', INK, GOLD, '#C9A66B'), ('dark', CREAM, GOLD_L, '#A08A6C')):
        defs = (f'<radialGradient id="gl"><stop offset="0" stop-color="{GLOW}" stop-opacity=".95"/>'
                f'<stop offset="1" stop-color="{GLOW}" stop-opacity="0"/></radialGradient>')
        body = (f'<path d="{d}" fill="none" stroke="{trail}" stroke-width="15" stroke-dasharray="1 30" stroke-linecap="round"/>'
                f'<path d="{W["d"]}" fill="{fg}"/>'
                f'<circle cx="{xe}" cy="{ye}" r="120" fill="url(#gl)"/><circle cx="{xe}" cy="{ye}" r="30" fill="{gold}"/>')
        save(f'c07-{mode}.svg', svg((-60, ye - 150, xe + 200, 300 - ye), body, defs))
    defs = (f'<radialGradient id="gl"><stop offset="0" stop-color="{GLOW}" stop-opacity=".9"/>'
            f'<stop offset="1" stop-color="{GLOW}" stop-opacity="0"/></radialGradient>')
    icon('c07-icon.svg', f'<path d="M40,210 C110,210 150,190 140,140 C130,90 70,110 92,150 C120,200 180,120 196,70" fill="none" stroke="#8C7B68" '
         f'stroke-width="6" stroke-dasharray="1 13" stroke-linecap="round"/>'
         f'<circle cx="196" cy="66" r="44" fill="url(#gl)"/><circle cx="196" cy="66" r="13" fill="{GOLD_L}"/>', INK, defs)


# ---------------------------------------------------------------- 11 gem tittle
def gem(cx, cy, r, base, lit, line):
    # top view of a brilliant: octagon table + facets, one facet lit
    o = [(cx + r * math.cos(math.radians(22.5 + 45 * k)), cy + r * math.sin(math.radians(22.5 + 45 * k))) for k in range(8)]
    t = [(cx + r * .5 * math.cos(math.radians(22.5 + 45 * k)), cy + r * .5 * math.sin(math.radians(22.5 + 45 * k))) for k in range(8)]
    P = lambda pts: 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in pts) + 'Z'
    s = f'<path d="{P(o)}" fill="{base}"/>'
    s += f'<path d="{P([o[5], o[6], t[6], t[5]])}" fill="{lit}"/>'
    s += f'<path d="{P([o[4], o[5], t[5], t[4]])}" fill="{lit}" opacity=".45"/>'
    s += f'<path d="{P(o)} {P(t)}" fill="none" stroke="{line}" stroke-width="{r*.06:.1f}" stroke-linejoin="round"/>'
    s += ''.join(f'<line x1="{t[k][0]:.1f}" y1="{t[k][1]:.1f}" x2="{o[k][0]:.1f}" y2="{o[k][1]:.1f}" stroke="{line}" stroke-width="{r*.06:.1f}"/>' for k in range(8))
    return s


def c11():
    W = word('Outfit.ttf', dict(wght=520), 'Glımmer', 22)
    i = glyph(W, 'ı'); cx = (i['x0'] + i['x1']) / 2; cy = i['top'] - 150
    for mode, fg, base, lit, line, gold in (('light', INK, '#E3A43C', '#FFF4D8', INK, GOLD),
                                             ('dark', CREAM, '#E3A43C', '#FFF4D8', DARKBG, GOLD_L)):
        body = (f'<path d="{W["d"]}" fill="{fg}"/>' + gem(cx, cy - 15, 100, base, lit, line) +
                f'<path d="{sparkle(cx + 120, cy - 130, 58, .12)}" fill="{gold}"/>')
        save(f'c11-{mode}.svg', svg(wm_box(W, -900), body))
    icon('c11-icon.svg', gem(122, 138, 74, '#E3A43C', '#FFF4D8', INK) + f'<path d="{sparkle(196, 62, 26, .12)}" fill="{GOLD_L}"/>', INK)


# ---------------------------------------------------------------- 12 find the sparkle
def c12():
    W = word('Fraunces.ttf', dict(wght=500, opsz=40, SOFT=50, WONK=0), 'Glimmer', 40)
    G, l, i, m1, m2, e, r = W['g']
    xh = W['xh']
    spots = [  # (x, y, size, is_gold)
        ((G['x0'] + G['x1']) / 2 + 50, G['top'] + 0.42 * (G['bot'] - G['top']), 64, 0),
        ((m1['x0'] + m1['x1']) / 2 - 150, -xh * 0.36, 58, 0),
        ((m2['x0'] + m2['x1']) / 2 + 150, -xh * 0.36, 46, 1),
        ((e['x0'] + e['x1']) / 2 + 6, -xh * 0.70, 40, 0),
        (r['x1'] - 30, -xh * 0.30, 54, 0),
        (l['x1'] + 60, -xh * 1.30, 54, 0),
    ]
    for mode, fg, gold in (('light', INK, GOLD), ('dark', CREAM, GOLD_L)):
        style = ('@keyframes tw{0%,100%{opacity:.3}50%{opacity:.9}} .s{animation:tw 3s ease-in-out infinite}'
                 '.g{transform-box:fill-box;transform-origin:center;animation:g 3s ease-in-out infinite}@keyframes g{0%,100%{transform:scale(.8)}50%{transform:scale(1.25)}}')
        body = f'<path d="{W["d"]}" fill="{fg}"/>'
        for k, (x, y, s, g) in enumerate(spots):
            if g:
                body += f'<path class="g" d="{sparkle(x, y, s*2.0, .12)}" fill="{gold}"/>'
            else:
                body += f'<path class="s" style="animation-delay:-{k*0.6:.1f}s" d="{sparkle(x, y, s, .2)}" fill="{fg}" opacity=".6"/>'
        save2(f'c12-{mode}.svg', wm_box(W, -900), body, '', style)
    dots = ''
    for rr in range(4):
        for cc in range(4):
            x, y = 56 + cc * 48, 56 + rr * 48
            if (rr, cc) == (2, 1):
                dots += f'<path d="{sparkle(x, y, 26, .12)}" fill="{GOLD_L}"/>'
            else:
                dots += f'<path d="{sparkle(x, y, 9, .22)}" fill="#6B5D63"/>'
    icon('c12-icon.svg', dots, INK)


# ---------------------------------------------------------------- 9 pearl icon (svg)
def c9icon():
    defs = ('<radialGradient id="p" cx=".38" cy=".34" r=".75"><stop offset="0" stop-color="#FFFDF7"/>'
            '<stop offset=".35" stop-color="#F3E7D8"/><stop offset=".6" stop-color="#E6EDE2"/>'
            '<stop offset=".8" stop-color="#F0D9C8"/><stop offset="1" stop-color="#CFC2B4"/></radialGradient>')
    icon('c09-icon.svg', f'<circle cx="124" cy="136" r="72" fill="url(#p)"/>'
         f'<path d="{sparkle(196, 62, 24, .12)}" fill="#F3E7D8"/>', INK, defs)


for fn in (c1, c2, c3, c4, c5, c6, c7, c11, c12, c9icon):
    fn()
print('ok')
