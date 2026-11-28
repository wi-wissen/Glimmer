"""Builds ../index.html from the concept list. Run from the logos2 folder."""
C = [('01', 'Glint', 'Ein Lichtstreif wandert über die Buchstaben, am Ende blitzt ein Funke.', 'svg', 1),
     ('02', 'Hidden Spark+', 'Weiterentwicklung von „Hidden Spark“: Funkel-i-Punkt mit Schein, dazu ein versteckter Zwilling im „e“.', 'svg', 1),
     ('03', 'Sternbild', 'Der i-Punkt gehört zu einem kleinen Sternbild über dem Wort.', 'svg', 0),
     ('04', 'Sternaufgang', 'Zwischen den Bögen von „mm“ geht ein Stern auf, wie hinter Hügeln.', 'svg', 1),
     ('05', 'Lichtschein', 'Ein warmer Lichtkegel macht „lim“ sichtbar, der Rest liegt noch im Dunkeln.', 'svg', 0),
     ('06', 'Glanzperle', 'Der i-Punkt ist eine glänzende Perle mit Glanzstrichen.', 'svg', 0),
     ('07', 'Glühwürmchen', 'Der i-Punkt ist weggeflogen: gepunktete Spur mit Schleife, am Ende ein Glühwürmchen.', 'svg', 0),
     ('08', 'Goldprägung', 'Heißfolien-Gold, das Licht fängt die Kanten und blitzt am „l“ (KI-Entwurf).', 'png', 0),
     ('09', 'Perlmutt', 'Perlmutt-Tinte, die je nach Licht in Pfirsich, Mint und Gold schimmert (KI-Entwurf).', 'png', 0),
     ('10', 'Blindprägung', 'Weiß auf Weiß geprägt, nur das Streiflicht verrät die Buchstaben (KI-Entwurf).', 'png', 0),
     ('11', 'Edelstein', 'Der i-Punkt ist ein facettierter Stein, eine Facette fängt das Licht.', 'svg', 0),
     ('12', 'Such den Funken', 'Im Wort verstecken sich kleine Funken, einer davon ist golden: ein Wimmelbild im Logo.', 'svg', 1)]

cards = ''
for n, t, d, ext, anim in C:
    ic = f'c{n}-icon.{"png" if n in ("08", "10") else "svg"}'
    def im(mode):
        a = f' data-anim="c{n}-{mode}-anim.svg"' if anim else ''
        return f'<img src="c{n}-{mode}.{ext}" alt="Glimmer {t} ({mode})"{a}>'
    raster = ' raster' if ext == 'png' else ''
    tag = ' <em>Hover: Animation</em>' if anim else ''
    cards += f'''<article class="card">
<h2><span>{n}</span> {t}{tag}</h2>
<div class="wm light{raster}">{im("light")}</div><div class="wm dark{raster}">{im("dark")}</div>
<div class="icons"><img class="i72" src="{ic}" alt=""><img class="i40" src="{ic}" alt=""><img class="i32" src="{ic}" alt=""><img class="i16" src="{ic}" alt="">
<div class="ondark"><img class="i40" src="{ic}" alt=""><img class="i32" src="{ic}" alt=""><img class="i16" src="{ic}" alt=""></div></div>
<p>{d}</p></article>
'''

CSS = '''
:root{--ink:#2B2128;--muted:#7A6E73;--line:#ECE6E0;--dark:#1C181B}
*{box-sizing:border-box}
body{margin:0;background:#F7F4F0;color:var(--ink);font-family:Figtree,system-ui,sans-serif}
header{padding:36px 40px 8px} h1{margin:0;font-size:26px} header p{margin:6px 0 0;padding:0;color:var(--muted);font-size:14px}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px;padding:22px 40px 40px}
@media(max-width:1100px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:700px){.grid{grid-template-columns:1fr;padding:16px} header{padding:24px 16px 0}}
.card{background:#fff;border:1px solid var(--line);border-radius:16px;overflow:hidden}
h2{margin:0;padding:14px 18px;font-size:16px;font-weight:700} h2 span{color:#C98A2A;margin-right:4px}
h2 em{font-style:normal;font-weight:400;font-size:12px;color:var(--muted);margin-left:6px}
.wm{height:150px;display:flex;align-items:center;justify-content:center;padding:18px 26px}
.wm img{max-width:100%;max-height:100%;display:block}
.wm.light{background:#fff;border-top:1px solid var(--line)} .wm.dark{background:var(--dark)}
.wm.raster{padding:0} .wm.raster img{width:100%;height:100%;object-fit:cover}
.icons{display:flex;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid var(--line)}
.icons img{border-radius:22%;display:block} .i72{width:72px} .i40{width:40px} .i32{width:32px} .i16{width:16px}
.ondark{margin-left:auto;display:flex;align-items:center;gap:10px;background:var(--dark);padding:10px 12px;border-radius:12px}
p{margin:0;padding:12px 18px 16px;font-size:14px;line-height:1.4;color:#4A3F45}
'''
JS = '''
document.querySelectorAll('.card').forEach(function(c){
  var ims=c.querySelectorAll('img[data-anim]'); if(!ims.length) return;
  c.addEventListener('mouseenter',function(){ims.forEach(function(x){x.src=x.dataset.anim})});
  c.addEventListener('mouseleave',function(){ims.forEach(function(x){x.src=x.dataset.anim.replace('-anim','')})});
});
'''
html = f'''<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Glimmer Logos Runde 2</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;700&display=swap" rel="stylesheet">
<style>{CSS}</style></head><body>
<header><h1>Glimmer: 12 Logo-Ideen, Runde 2</h1><p>playglimmer.de · jede Idee mit eigenem Glimmer-Effekt · hell / dunkel / Icon (72, 40, 32, 16 px)</p></header>
<main class="grid">
{cards}</main>
<script>{JS}</script>
</body></html>'''
open('index.html', 'w').write(html)
print('ok')
