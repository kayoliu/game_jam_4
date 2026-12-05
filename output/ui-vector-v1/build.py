from pathlib import Path
import zipfile
p=Path(__file__).parent
def svg(name,w,h,body):
    data=f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{body}</svg>'
    (p/f'{name}.svg').write_text(data,encoding='utf-8')
def panel(w,h,color='#fff1d9',edge='#ddc7a6'):
    return f'<path d="M20 4H{w-20}L{w-4} 20V{h-20}L{w-20} {h-4}H20L4 {h-20}V20Z" fill="{edge}"/><path d="M20 4H{w-20}L{w-4} 20L{w-16} 28H28L16 20Z" fill="#fffaf0"/><path d="M28 16H{w-28}L{w-16} 28V{h-28}L{w-28} {h-16}H28L16 {h-28}V28Z" fill="{color}"/><path d="M4 {h-20}L20 {h-4}H{w-20}L{w-4} {h-20}L{w-28} {h-12}H28Z" fill="#bda98b"/>'
svg('panel',480,240,panel(480,240))
svg('task-card',360,160,panel(360,160))
svg('task-card-active',360,160,panel(360,160,'#fff0df','#f37e73'))
svg('button',200,80,panel(200,80))
svg('icon-button',80,80,panel(80,80))
svg('header',360,72,panel(360,72))
svg('meter-track',400,40,'<rect x="2" y="2" width="396" height="36" rx="16" fill="#b1a799"/><rect x="5" y="6" width="390" height="29" rx="13" fill="#ded6c9"/>')
for name,color,light in [('stress-fill','#f47770','#ffafa0'),('stamina-fill','#54c89d','#a2efd0'),('perfect-fill','#f4bb44','#ffe39a')]:
    svg(name,400,32,f'<rect width="400" height="32" rx="12" fill="{color}"/><path d="M12 3H388L395 10H5Z" fill="{light}"/>')
svg('pointer',40,40,'<path d="M20 2L38 32L33 38H7L2 32Z" fill="#fff6e7" stroke="#3b4557" stroke-width="2"/><path d="M20 9L32 30H8Z" fill="#f47770"/>')
svg('stress-icon',64,64,'<path d="M12 42L4 31L9 18L22 16L31 5L45 9L50 20L60 25L58 41Z" fill="#ef827a"/><path d="M9 18L22 16L31 5L34 27L4 31Z" fill="#ffb1a0"/><path d="M32 28L22 47H33L28 61L47 39H35L41 28Z" fill="#f6c84f"/>')
svg('stamina-icon',64,64,'<path d="M24 3H40V11H24Z" fill="#389e80"/><path d="M16 11H48L54 17V55L48 61H16L10 55V17Z" fill="#57cba4"/><path d="M16 11H48L44 19H20L10 17Z" fill="#a5efd2"/><path d="M35 20L20 38H30L27 53L45 31H34Z" fill="#fff0a7"/>')
svg('pause-icon',64,64,'<rect x="15" y="12" width="12" height="40" rx="3" fill="#344257"/><rect x="37" y="12" width="12" height="40" rx="3" fill="#344257"/>')
items=['panel','header','task-card','task-card-active','button','icon-button','meter-track','stress-fill','stamina-fill','perfect-fill','pointer','stress-icon','stamina-icon','pause-icon']
html='''<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>無文字 UI 元件</title><style>*{box-sizing:border-box}body{margin:0;padding:32px;background:#e8e5de;font-family:system-ui;color:#344257}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px}figure{margin:0;padding:24px;border-radius:16px;background:#f6f4ef;display:grid;place-items:center;gap:18px}img{max-width:100%;max-height:180px}figcaption{font-size:13px}a{color:inherit}</style><main>'''
for name in items: html+=f'<figure><img src="{name}.svg"><figcaption><a href="{name}.svg" download>{name}.svg</a></figcaption></figure>'
(p/'preview.html').write_text(html+'</main></html>',encoding='utf-8')
(p/'README.txt').write_text('無文字 SVG UI 素材。透明背景，向量可無損放大。每個檔案可獨立用於 HTML img 或 CSS background。\n維持原始寬高比例，避免直接拉扁或拉長。需要任意長寬的面板請用 CSS border-image 九宮格：border: 24px solid transparent; border-image: url(panel.svg) 24 fill / 24px / 0 stretch;\n數值、文字用 HTML 覆蓋；進度條用容器 overflow:hidden，改變容器寬度裁切 fill。SVG 是重新繪製的同風格向量版本，並非先前 PNG 的自動向量化。\n',encoding='utf-8')
with zipfile.ZipFile(p.parent/'ui-vector-v1.zip','w',zipfile.ZIP_DEFLATED) as z:
    for f in p.iterdir():
        if f.suffix in ['.svg','.html','.txt']: z.write(f,f.name)
print(f'{len(items)} SVG assets created')
