"""The four app icon proposals (RW.ART.PROPOSALS): a stylized helmet in Charles Leclerc's colours, drawn as SVG.

python art/blender/icons.py art/proposals/icons      (any Python 3; Blender's bundled one will do)

Per design n (1 to 4) three files:
  icon-<n>.svg           the icon (512 viewBox, rounded-square tile), for 512 and 192
  icon-<n>-48.svg        the same design simplified for 48 px: no number, thicker lines, fewer highlights
  icon-<n>-maskable.svg  full-bleed square, the helmet inside the central 80 percent safe circle
Colours, shapes and numbers only: no logo, no wordmark. The digits are stroked paths, not font text.
"""
import os
import sys

RED = '#CE1126'
WHITE = '#F5F5F5'
BLUE = '#89CFF0'
VISOR = '#14161A'
RIM = '#2A2D33'

# "16" in a 68 x 60 unit box, strokes with round ends
DIGITS_16 = ('M 8 14 L 22 1 L 22 59 '
             'M 66 8 C 61 2 55 0 50 0 C 38 0 32 14 32 32 L 32 40 C 32 52 39 60 50 60 '
             'C 61 60 68 52 68 41 C 68 30 61 23 50 23 C 39 23 32 30 32 40')


def digits(x, y, h, color, weight=9.0):
    s = h / 60.0
    return ('<path d="%s" transform="translate(%.1f %.1f) scale(%.4f)" fill="none" stroke="%s" '
            'stroke-width="%.2f" stroke-linecap="round" stroke-linejoin="round"/>' % (DIGITS_16, x, y, s, color, weight))


# ---------------------------------------------------------------- 1: classic side profile, dark navy

def d1_bg(uid):
    return ('<radialGradient id="bg%s" cx="40%%" cy="35%%" r="75%%"><stop offset="0" stop-color="#1A3358"/>'
            '<stop offset="1" stop-color="#0A1830"/></radialGradient>' % uid, 'url(#bg%s)' % uid)


def d1(uid, detail):
    shell = ('M 112 350 C 96 236 168 124 288 120 C 388 117 436 196 428 276 L 424 334 '
             'C 422 362 404 378 376 380 L 150 386 C 128 386 114 372 112 350 Z')
    o = ['<clipPath id="c%s"><path d="%s"/></clipPath>' % (uid, shell)]
    if detail:   # rear spoiler, behind the shell
        o.append('<path d="M 160 182 L 140 150 C 162 128 194 116 226 114 L 214 140 Z" fill="%s"/>' % VISOR)
    o.append('<g clip-path="url(#c%s)">' % uid)
    o.append('<rect x="80" y="80" width="380" height="340" fill="%s"/>' % WHITE)
    o.append('<path d="M 80 306 C 150 254 232 214 302 206 L 460 206 L 460 80 L 80 80 Z" fill="%s"/>' % RED)
    o.append('<path d="M 80 %d C 150 %d 232 %d 302 %d L 460 %d" fill="none" stroke="%s" stroke-width="%d"/>'
             % ((322, 270, 230, 222, 222, BLUE, 14) if detail else (324, 272, 232, 224, 224, BLUE, 24)))
    o.append('<path d="M 290 236 C 340 228 400 230 440 240 L 440 304 C 398 308 336 306 296 300 '
             'C 278 284 278 250 290 236 Z" fill="%s"/>' % VISOR)
    o.append('<rect x="80" y="362" width="380" height="60" fill="%s" transform="rotate(-1.6 256 380)"/>' % RIM)
    if detail:
        o.append('<path d="M 312 252 C 352 246 392 248 424 254" fill="none" stroke="#4A5E78" stroke-width="7" '
                 'stroke-linecap="round" opacity="0.8"/>')
        o.append('<path d="M 176 172 C 212 146 260 134 312 136" fill="none" stroke="#FFFFFF" stroke-width="14" '
                 'stroke-linecap="round" opacity="0.32"/>')
        o.append('<path d="M 300 328 C 340 330 380 328 412 322" fill="none" stroke="%s" stroke-width="10" '
                 'stroke-linecap="round"/>' % RED)
        o.append(digits(168, 196, 46, WHITE, 10))
    o.append('</g>')
    o.append('<path d="%s" fill="none" stroke="#050B16" stroke-opacity="0.55" stroke-width="6"/>' % shell)
    return ''.join(o)


# ---------------------------------------------------------------- 2: glossy three-quarter, baby blue

def d2_bg(uid):
    return ('<linearGradient id="bg%s" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#BFE7F8"/>'
            '<stop offset="1" stop-color="#5AAAD6"/></linearGradient>' % uid, 'url(#bg%s)' % uid)


def d2(uid, detail):
    shell = ('M 104 318 C 88 196 170 100 282 98 C 392 96 444 186 436 290 C 432 352 404 398 352 408 '
             'L 176 414 C 134 414 110 372 104 318 Z')
    o = ['<radialGradient id="sh%s" cx="34%%" cy="30%%" r="80%%"><stop offset="0.45" stop-color="#000" stop-opacity="0"/>'
         '<stop offset="1" stop-color="#000" stop-opacity="0.32"/></radialGradient>' % uid,
         '<clipPath id="c%s"><path d="%s"/></clipPath>' % (uid, shell),
         '<ellipse cx="272" cy="432" rx="156" ry="18" fill="#0B3A5C" opacity="0.28"/>',
         '<g clip-path="url(#c%s)">' % uid,
         '<rect x="80" y="80" width="380" height="360" fill="%s"/>' % WHITE,
         '<path d="M 60 236 C 160 198 300 188 470 218 L 470 60 L 60 60 Z" fill="%s"/>' % RED,
         '<path d="M 60 %d C 160 %d 300 %d 470 %d" fill="none" stroke="%s" stroke-width="%d"/>'
         % ((246, 210, 200, 230, BLUE, 14) if detail else (248, 212, 202, 232, BLUE, 24)),
         '<path d="M 90 264 C 160 238 290 228 396 250 C 410 268 410 304 398 326 C 300 308 170 314 100 338 Z" '
         'fill="%s"/>' % VISOR]
    if detail:
        o.append('<path d="M 150 376 C 220 362 300 360 380 368" fill="none" stroke="%s" stroke-width="16" '
                 'stroke-linecap="round"/>' % RED)
        o.append('<path d="M 134 274 C 200 256 280 250 360 258" fill="none" stroke="#FFFFFF" stroke-width="7" '
                 'stroke-linecap="round" opacity="0.45"/>')
        o.append(digits(318, 124, 50, WHITE, 10))
    o.append('<rect x="80" y="80" width="380" height="360" fill="url(#sh%s)"/>' % uid)
    o.append('<ellipse cx="214" cy="148" rx="%d" ry="%d" transform="rotate(-16 214 148)" fill="#FFFFFF" '
             'opacity="0.5"/>' % ((104, 34) if detail else (90, 30)))
    o.append('</g>')
    o.append('<path d="%s" fill="none" stroke="#0B3A5C" stroke-opacity="0.35" stroke-width="5"/>' % shell)
    return ''.join(o)


# ---------------------------------------------------------------- 3: flat front emblem, white helmet, deep red

def d3_bg(uid):
    return ('', '#7E0A12')


def d3(uid, detail):
    shell = ('M 256 96 C 356 96 414 168 414 262 L 414 350 C 414 386 390 408 356 408 L 156 408 '
             'C 122 408 98 386 98 350 L 98 262 C 98 168 156 96 256 96 Z')
    visor = ('M 128 226 C 128 216 136 210 146 210 L 366 210 C 376 210 384 216 384 226 L 384 280 '
             'C 384 298 370 306 352 306 L 160 306 C 142 306 128 298 128 280 Z')
    o = ['<circle cx="256" cy="256" r="214" fill="#99101A"/>' if detail else '',
         '<clipPath id="c%s"><path d="%s"/></clipPath>' % (uid, shell),
         '<g clip-path="url(#c%s)">' % uid,
         '<rect x="90" y="90" width="340" height="330" fill="%s"/>' % WHITE,
         '<path d="M 104 206 C 150 150 362 150 408 206" fill="none" stroke="%s" stroke-width="%d"/>'
         % (RED, 18 if detail else 28),
         '<rect x="90" y="384" width="340" height="40" fill="%s"/>' % RIM,
         '<path d="M 150 %d L 256 %d L 362 %d" fill="none" stroke="%s" stroke-width="%d" stroke-linejoin="round" '
         'stroke-linecap="round"/>' % ((344, 372, 344, RED, 18) if detail else (340, 370, 340, RED, 26)),
         '</g>',
         '<path d="%s" fill="none" stroke="%s" stroke-width="%d"/>' % (visor, BLUE, 22 if detail else 30),
         '<path d="%s" fill="%s"/>' % (visor, VISOR)]
    if detail:
        o.append('<path d="M 156 238 L 236 238" stroke="#4A5E78" stroke-width="9" stroke-linecap="round"/>')
        o.append(digits(222, 112, 40, RED, 11))
    o.append('<path d="%s" fill="none" stroke="#4A0509" stroke-width="6"/>' % shell)
    return ''.join(o)


# ---------------------------------------------------------------- 4: brick-style helmet with a stud, charcoal

def d4_bg(uid):
    return ('<linearGradient id="bg%s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34373D"/>'
            '<stop offset="1" stop-color="#1C1E22"/></linearGradient>' % uid, 'url(#bg%s)' % uid)


def d4(uid, detail):
    body = ('M 118 206 C 118 134 178 104 256 104 C 334 104 394 134 394 206 L 394 376 '
            'C 394 400 378 414 354 414 L 158 414 C 134 414 118 400 118 376 Z')
    o = ['<rect x="200" y="64" width="112" height="58" fill="#A80E1F"/>',
         '<ellipse cx="256" cy="64" rx="56" ry="16" fill="#E8364A"/>',
         '<clipPath id="c%s"><path d="%s"/></clipPath>' % (uid, body),
         '<g clip-path="url(#c%s)">' % uid,
         '<rect x="110" y="96" width="300" height="330" fill="%s"/>' % WHITE,
         '<rect x="110" y="96" width="300" height="128" fill="%s"/>' % RED,
         '<rect x="110" y="224" width="300" height="%d" fill="%s"/>' % (14 if detail else 22, BLUE),
         '<rect x="110" y="382" width="300" height="40" fill="%s"/>' % RIM,
         '<rect x="350" y="96" width="60" height="330" fill="#000000" opacity="0.14"/>',
         '</g>',
         '<rect x="148" y="%d" width="216" height="80" rx="26" fill="%s"/>' % (246 if detail else 250, VISOR)]
    if detail:
        o.append('<rect x="142" y="124" width="18" height="84" rx="9" fill="#FFFFFF" opacity="0.38"/>')
        o.append('<path d="M 174 268 L 232 268" stroke="#4A5E78" stroke-width="9" stroke-linecap="round"/>')
        o.append(digits(222, 138, 44, WHITE, 11))
        for x in (196, 256, 316):
            o.append('<circle cx="%d" cy="360" r="9" fill="#C9CCD1"/>' % x)
    o.append('<path d="%s" fill="none" stroke="#0C0D10" stroke-width="6"/>' % body)
    return ''.join(o)


DESIGNS = {1: (d1_bg, d1), 2: (d2_bg, d2), 3: (d3_bg, d3), 4: (d4_bg, d4)}


def svg(n, variant):
    bg_fn, fn = DESIGNS[n]
    uid = '%d%s' % (n, {'full': 'f', 'small': 's', 'mask': 'm'}[variant])
    grad, fill = bg_fn(uid)
    inner = fn(uid, variant != 'small')
    if variant == 'mask':
        back = '<rect width="512" height="512" fill="%s"/>' % fill
        art = '<g transform="translate(256 256) scale(0.8) translate(-256 -256)">%s</g>' % inner
    else:
        back = '<rect width="512" height="512" rx="112" fill="%s"/>' % fill
        art = inner
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">'
            '<defs>%s</defs>%s%s</svg>\n' % (grad, back, art))


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else 'art/proposals/icons'
    os.makedirs(out, exist_ok=True)
    for n in DESIGNS:
        for variant, suffix in (('full', ''), ('small', '-48'), ('mask', '-maskable')):
            path = os.path.join(out, 'icon-%d%s.svg' % (n, suffix))
            with open(path, 'w', encoding='utf-8', newline='\n') as f:
                f.write(svg(n, variant))
            print('ICON', path)


if __name__ == '__main__':
    main()
