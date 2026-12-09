import json, html
F = "file:///home/claude/bloom-coffe-/web/assets/fonts/"
LOGO = "file:///home/claude/bloom-coffe-/web/assets/img/logo-bloom.webp"
S = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"'
ICONS = {
 "cafe": f'<svg viewBox="0 0 100 70"><g {S}><ellipse cx="46" cy="58" rx="34" ry="6"/><ellipse cx="46" cy="57" rx="18" ry="2.5"/><path d="M26 26h40v8c0 13-9 22-20 22S26 47 26 34z"/><ellipse cx="46" cy="26" rx="20" ry="4"/><path d="M66 31c8-2 13 2 12 8s-8 9-14 8"/><path d="M38 18c-4-5 4-7 0-12M47 17c-4-5 4-7 0-12M56 18c-4-5 4-7 0-12"/><path d="M40 26c3 2 9 2 12 0" /></g></svg>',
 "infusion": f'<svg viewBox="0 0 100 70"><g {S}><path d="M24 30h44l-3 22c-1 5-5 8-10 8H37c-5 0-9-3-10-8z"/><path d="M68 34c9-1 12 5 9 11s-9 7-13 6"/><ellipse cx="46" cy="64" rx="30" ry="4"/><path d="M52 30V12"/><rect x="47" y="6" width="10" height="7" rx="1.5"/><path d="M34 22c-3-4 3-6 0-10M42 22c-3-4 3-6 0-10"/><path d="M33 40c4 3 22 3 26 0"/></g></svg>',
 "tapas": f'<svg viewBox="0 0 100 70"><g {S}><ellipse cx="50" cy="50" rx="44" ry="13"/><ellipse cx="50" cy="48" rx="34" ry="8.5"/><path d="M30 46c-6-6 2-12 10-10 4-6 16-5 18 1 8-1 12 7 6 11-4 5-14 5-20 3-6 2-12 1-14-5z"/><ellipse cx="46" cy="42" rx="5" ry="3.2"/><path d="M64 36l14-6M66 40l15-4M62 32l12-8"/><path d="M24 44l-6-8M28 40l-8-6"/></g></svg>',
 "burger": f'<svg viewBox="0 0 100 70"><g {S}><path d="M22 34c0-14 12-22 28-22s28 8 28 22z"/><path d="M36 20l2 1M48 17l2 1M60 21l2 1M42 27l2 1M56 27l2 1"/><path d="M19 38c4 4 8-2 12 1s8-3 12 1 8-3 12 1 8-3 12 1 8-3 12-1"/><rect x="21" y="42" width="58" height="6" rx="3"/><path d="M24 50l6 4 4-4 6 4 4-4 6 4 4-4 6 4 4-4 6 4 4-4"/><path d="M22 56h56c0 5-4 8-9 8H31c-5 0-9-3-9-8z"/></g></svg>',
 "gofre": f'<svg viewBox="0 0 100 70"><g {S}><ellipse cx="50" cy="56" rx="42" ry="9"/><path d="M26 30l22-14 26 12-22 16z"/><path d="M33 26l25 12M40 21l25 12M37 37l18-13M44 41l18-13"/><path d="M58 18c4-8 14-8 16-2 2 7-6 13-12 12"/><path d="M68 14l3-5M66 12l-3-4"/><path d="M30 46c6 4 30 4 40-2"/><path d="M22 40c-2 6 6 8 10 4"/></g></svg>',
 "tostada": f'<svg viewBox="0 0 100 70"><g {S}><ellipse cx="50" cy="58" rx="42" ry="8"/><path d="M24 52V30c-6-2-6-14 4-16 6-8 30-8 38 0 10 2 10 14 4 16v22z"/><path d="M30 48V33c-4-2-3-9 3-10 5-5 22-5 28 0 6 1 7 8 3 10v15"/><circle cx="40" cy="36" r="5"/><circle cx="54" cy="40" r="5"/><circle cx="47" cy="30" r="3"/></g></svg>',
 "raciones": f'<svg viewBox="0 0 100 70"><g {S}><path d="M30 26h40l-8 38H38z"/><path d="M30 26l6 12h28l6-12"/><path d="M36 26l-2-18M42 26l1-22M48 26l-2-16M54 26l2-21M60 26l-1-17M65 26l4-14"/><path d="M40 48c6 3 14 3 20 0"/></g></svg>',
 "dulces": f'<svg viewBox="0 0 100 70"><g {S}><ellipse cx="50" cy="60" rx="38" ry="7"/><path d="M24 54V34l52-12v32z"/><path d="M24 34c10-3 40-12 52-12"/><path d="M24 44c14-2 38-8 52-10"/><path d="M24 34c0 6 4 4 6 8 2-4 6-4 8 0 2-4 6-5 8-1 2-4 6-5 8-1 2-4 6-5 8-1 2-3 6-5 8-3"/><path d="M60 16c0-6 8-6 8 0s-8 8-8 0z"/><path d="M64 10v-4"/></g></svg>',
 "bolleria": f'<svg viewBox="0 0 120 70"><g {S}><path d="M10 52c8-22 30-38 50-38s42 16 50 38c-8 6-18 2-22-4-6 6-16 8-28 8s-22-2-28-8c-4 6-14 10-22 4z"/><path d="M38 18c4 10 6 22 4 38M60 14v42M82 18c-4 10-6 22-4 38"/><path d="M22 30c6 6 8 14 8 22M98 30c-6 6-8 14-8 22"/><ellipse cx="60" cy="62" rx="52" ry="5"/></g></svg>',
}
ILL = "file:///home/claude/bloom-coffe-/carta/ilustraciones/"
ICONS = {k: f'<img src="{ILL}{k}.png" alt="">' for k in ICONS}
DATA = [
 ("Cafés y chocolates","cafe",[("Café solo","1,40"),("Cortado","1,50"),("Café con leche pequeño","1,60"),("Café con leche grande","1,70"),("Americano","1,60"),("Chocolate","3,00"),("Café bombón","2,80"),("Capuchino","2,80"),("Chocolate con churros pequeño","3,20"),("Chocolate con churros grande","3,80")]),
 ("Infusiones","infusion",[(n,"1,70") for n in ["Té negro","Té verde","Té rojo","Jengibre y limón","Mojito","Tila","Menta poleo","Manzanilla","Frutos rojos","Red Velvet","Piña Colada"]]),
 ("Tapas","tapas",[("Patatas fritas con huevos rotos y jamón serrano","8,50"),("Huevos revueltos con bacon","8,70")]),
 ("Sándwiches y hamburguesas","burger",[("Sándwich mixto","3,60"),("Hamburguesa completa","7,20"),("Hamburguesa de carne y queso","6,00")]),
 ("Gofres y crepes","gofre",[("Gofre de fresa, nata y Nutella","5,50"),("Crepe de fresa, nata y Nutella","6,50")]),
 ("Tostadas","tostada",[("Tostada de aguacate y jamón","6,20"),("Tostada de aguacate, huevo revuelto y bacon","8,20"),("Tostada de tomate","4,20"),("Tostada de fresa y nata","5,50"),("Tostada de Nutella, plátano y fresas","7,20"),("Tostada de pistacho, plátano y fresas","7,50")]),
 ("Raciones","raciones",[("Ración de patatas","4,50"),("Gambas empanadas","6,50"),("Ración de churros","2,30")]),
 ("Dulces","dulces",[("Pastel de Brasil","7,50"),("Bizcocho de chocolate",None)]),
 ("Bollería","bolleria",[("Croissant","1,80"),("Napolitana de chocolate","1,80"),("Bollo de leche con crema","2,20")]),
]
json.dump([{"cat":c,"items":[{"name":n,"price":p} for n,p in it]} for c,_,it in DATA], open("/tmp/carta/carta.json","w"), ensure_ascii=False, indent=1)
e = html.escape
def wide(i):
    c, ic, items = DATA[i]
    rows = "".join(f'<li><span class="n">{e(n)}</span><span class="d"></span><span class="p">{(p+' €') if p else ''}</span></li>' for n,p in items)
    return f'<section class="card card--wide"><div class="ill">{ICONS[ic]}</div><div class="body"><h2><span>{e(c)}</span></h2><ul>{rows}</ul></div></section>'
def card(i, wide=False, cls=""):
    c, ic, items = DATA[i]
    rows = "".join(f'<li><span class="n">{e(n)}</span><span class="d"></span><span class="p">{(p+' €') if p else ''}</span></li>' for n,p in items)
    return f'<section class="card {cls}"><div class="ill">{ICONS[ic]}</div><h2><span>{e(c)}</span></h2><ul>{rows}</ul></section>'
LEAF = '<svg viewBox="0 0 60 60" class="leaf"><g fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M8 52C20 40 34 22 52 8"/><path d="M18 42c-8-2-12-10-10-16 8 2 12 8 10 16zM28 32c-8-2-12-10-10-16 8 2 12 8 10 16zM38 22c-8-2-12-10-10-16 8 2 12 8 10 16zM22 46c2-8 10-12 16-10-2 8-8 12-16 10zM32 36c2-8 10-12 16-10-2 8-8 12-16 10z"/></g></svg>'
HEAD = f'''<header><div class="lg">{LEAF}</div><img src="{LOGO}" alt=""><div class="brand"><div class="t">Bloom</div><div class="s">— Coffee —</div><div class="u">Café · Brunch · Dulces</div></div><div class="lg r">{LEAF}</div></header>'''
html_doc = f'''<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Carta Bloom Coffee</title><style>
@font-face{{font-family:Bodoni;src:url({F}bodoni-moda-latin-400-normal.woff2)}}
@font-face{{font-family:Bodoni;src:url({F}bodoni-moda-latin-500-normal.woff2);font-weight:500}}
@font-face{{font-family:Bodoni;src:url({F}bodoni-moda-latin-400-italic.woff2);font-style:italic}}
@font-face{{font-family:Poppins;src:url({F}poppins-latin-400-normal.woff2)}}
@font-face{{font-family:Poppins;src:url({F}poppins-latin-500-normal.woff2);font-weight:500}}
@page{{size:A4;margin:0}}
*{{box-sizing:border-box}}
body{{margin:0;font-family:Poppins,sans-serif;color:#6E1D40}}
.page{{width:210mm;height:297mm;padding:11mm 11mm 9mm;position:relative;overflow:hidden;page-break-after:always;
 background:radial-gradient(circle at 12% 8%,#F9D3DF 0,transparent 32%),radial-gradient(circle at 92% 96%,#F9D3DF 0,transparent 30%),#FCE6EE;display:flex;flex-direction:column}}
.page::after{{content:"";position:absolute;inset:5mm;border:1px solid #F2B6C8;border-radius:6mm;pointer-events:none}}
header{{display:flex;align-items:center;justify-content:center;gap:6mm;margin:2mm 0 6mm}}
header img{{width:34mm;height:auto}}
.brand{{text-align:center}}
.brand .t{{font-family:Bodoni;font-weight:500;font-size:46pt;line-height:.9;letter-spacing:.06em;text-transform:uppercase;color:#B3285E}}
.brand .s{{font-family:Bodoni;font-size:13pt;letter-spacing:.35em;text-transform:uppercase;color:#B3285E;margin-top:1mm}}
.brand .u{{font-size:7.5pt;letter-spacing:.32em;text-transform:uppercase;margin-top:2mm;color:#C25480}}
.lg{{width:16mm;color:#E58AA8}} .lg.r{{transform:scaleX(-1)}} .leaf{{width:100%;display:block}}
.grid{{display:grid;grid-template-columns:1fr 1fr;gap:4.5mm;flex:1}}
.card{{background:#fff;border:1px solid #F6C9D7;border-radius:5mm;padding:4mm 5mm 4.5mm;position:relative;box-shadow:0 1.5mm 4mm rgba(214,90,135,.08);display:flex;flex-direction:column}}
.card--wide{{grid-column:1/-1}}
.ill{{color:#C9457A;height:25mm;display:flex;justify-content:center;margin-bottom:1mm}}
.ill svg,.ill img{{height:100%;width:auto;object-fit:contain}}
.card h2{{margin:0 0 3mm;text-align:center}}
.card h2 span{{display:inline-block;background:#F9D3DF;color:#9E2052;font:500 8.5pt Poppins;letter-spacing:.2em;text-transform:uppercase;padding:1.4mm 4.5mm;border-radius:99px}}
ul{{list-style:none;margin:0;padding:0;display:grid;gap:1.6mm}}
li{{display:flex;align-items:baseline;gap:1.5mm;font-size:9pt;line-height:1.3}} ul{{gap:2mm}}
li .n{{max-width:78%}}
li .d{{flex:1;border-bottom:1px dotted #E9A3BA;transform:translateY(-1mm);min-width:4mm}}
li .p{{font-family:Bodoni;font-weight:500;font-size:10pt;color:#B3285E;white-space:nowrap}}
.card--wide{{flex-direction:row;align-items:center;gap:8mm;padding:5mm 9mm}}
.card--wide .ill{{height:34mm;margin:0;flex:none}}
.card--wide .body{{flex:1}} .card--wide h2{{text-align:left}}
.thanks{{margin-top:5mm;text-align:center;background:#fff;border:1px solid #F6C9D7;border-radius:5mm;padding:7mm 8mm}}
.thanks .big{{font-family:Bodoni;font-style:italic;font-size:30pt;color:#B3285E;line-height:1}}
.thanks p{{margin:3mm 0 0;font-size:8pt;color:#9E4A6C;letter-spacing:.04em}}
.thanks .info{{display:flex;justify-content:center;gap:6mm;flex-wrap:wrap;margin-top:4mm;font-size:7.6pt;letter-spacing:.18em;text-transform:uppercase;color:#C25480}}
.foot{{text-align:center;font-size:6.8pt;color:#B9668A;margin-top:3mm;letter-spacing:.04em}}
.grid{{flex:none}} .g2 .tall{{grid-row:span 2}} .card{{justify-content:flex-start}}
.spacer{{flex:1}}
</style></head><body>
<div class="page">{HEAD}<div class="grid">{card(0)}{card(1)}{card(2)}{card(3)}</div><div style="height:5mm"></div>{wide(4)}
<div class="foot">Precios con IVA incluido · Si tienes alguna alergia o intolerancia, pregúntanos</div></div>
<div class="page p2">{HEAD}<div class="grid g2">{card(5,cls="tall")}{card(6)}{card(7)}</div><div style="height:5mm"></div>{wide(8)}
<div class="spacer"></div>
<div class="thanks"><div class="big">¡Gracias por tu visita!</div><p>Un pedacito de Brasil en Vigo</p><div class="info"><span>Calle Ángel Llanos 10 · Vigo</span><span>@bloom.coffee.vigo</span><span>640 24 01 76</span></div></div>
<div class="foot">Precios con IVA incluido · Si tienes alguna alergia o intolerancia, pregúntanos</div></div>
</body></html>'''
open("/tmp/carta/carta.html","w").write(html_doc)
