from pathlib import Path
import json, zipfile, xml.etree.ElementTree as ET
p=Path(__file__).parent
assets=p/'assets'; assets.mkdir(exist_ok=True)
manifest=[]
def save(name,w,h,body,kind='icon'):
    text=f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{body}</svg>'
    ET.fromstring(text)
    (assets/f'{name}.svg').write_text(text,encoding='utf-8')
    manifest.append(dict(name=name,file=f'assets/{name}.svg',width=w,height=h,kind=kind,slice=20 if kind=='panel' else None))
def panel(name,base,edge,shadow):
    save(name,120,100,f'<path d="M16 0H104L120 16V84L104 100H16L0 84V16Z" fill="{shadow}"/><path d="M16 0H104L120 16V78L104 94H16L0 78V16Z" fill="{edge}"/><path d="M19 7H101L113 19V75L101 87H19L7 75V19Z" fill="{base}"/><path d="M19 7H101L113 19H7Z" fill="#fffaf0" opacity=".65"/><path d="M7 75L19 87H101L113 75L103 81H17Z" fill="{shadow}" opacity=".35"/>','panel')
for name,base,edge,shadow in [('task-normal','#fff0da','#ddc7a8','#b3a18b'),('task-selected','#fff2de','#f08476','#be645e'),('task-warning','#fff0d6','#edb84e','#ba8e3b'),('task-disabled','#e0ded6','#b9b9b2','#92988f'),('status-panel','#fff3df','#ddc7a8','#b3a18b'),('button-normal','#fff0da','#ddc7a8','#b3a18b'),('button-hover','#fff8e9','#77ccbb','#499c8b'),('button-pressed','#e4efde','#4cb39d','#3e8879'),('button-disabled','#dddcd6','#bebeb6','#a3a59e')]: panel(name,base,edge,shadow)
colors={'stress':('#ef7973','#ffc0ad'),'stamina':('#50c49e','#a6efd0'),'performance':('#79aee1','#c2def8'),'expectation':('#ecad4a','#ffe09a'),'countdown':('#a496cf','#d9d0f1'),'progress':('#50c49e','#a6efd0')}
save('meter-track',120,24,'<path d="M8 0H112L120 8V16L112 24H8L0 16V8Z" fill="#c1b7a8"/><path d="M8 4H112L116 8V16L112 20H8L4 16V8Z" fill="#e1d9ca"/>','track')
for name,(base,light) in colors.items():
    save(name+'-fill',120,16,f'<path d="M5 0H115L120 5V11L115 16H5L0 11V5Z" fill="{base}"/><path d="M5 1H115L119 5H1Z" fill="{light}"/>','fill')
for name,col in [('normal','#79c9b1'),('urgent','#edb84e'),('critical','#ef7973')]:
    save('badge-'+name,80,32,f'<path d="M10 0H70L80 10V22L70 32H10L0 22V10Z" fill="{col}"/><path d="M10 2H70L77 9H3Z" fill="#fff" opacity=".3"/>','badge')
icons={
'computer':'<path d="M7 8H57V43H7Z" fill="#53657c"/><path d="M12 13H52V37H12Z" fill="#8cbde2"/><path d="M16 18H44V21H16ZM16 26H37V29H16Z" fill="#e4f6fa"/><path d="M27 43H37V51H49V57H15V51H27Z" fill="#758397"/>',
'printer':'<path d="M17 3H47V22H17Z" fill="#fff5e3"/><path d="M7 19H57L61 25V48H3V25Z" fill="#93a1ac"/><path d="M7 19H57L52 27H12Z" fill="#becad1"/><path d="M15 37H49V61H15Z" fill="#fff5e3"/><path d="M21 44H43M21 51H39" stroke="#a0b6c3" stroke-width="3"/><circle cx="51" cy="31" r="3" fill="#70d8ad"/>',
'phone':'<path d="M14 4L27 16L20 27L37 44L48 37L60 50L50 61L37 57L8 28L3 15Z" fill="#ed8277"/><path d="M14 4L27 16L21 20L10 10ZM48 37L60 50L54 54L43 42Z" fill="#ffb4a2"/>',
'boss':'<path d="M13 7H51L57 21V49H7V21Z" fill="#f0c7a1"/><path d="M13 7H51L57 21H7Z" fill="#656276"/><path d="M10 26H28V38H10ZM36 26H54V38H36ZM28 30H36" fill="none" stroke="#344257" stroke-width="4"/><path d="M9 49H55L63 64H1Z" fill="#65758b"/><path d="M25 49H39L32 63Z" fill="#fff3dc"/>',
'stress':'<path d="M4 25L14 16H22L30 5L44 10L48 20L60 28L56 44H8Z" fill="#ed8277"/><path d="M14 16H22L30 5L35 29L4 25Z" fill="#ffb4a2"/><path d="M31 27L20 47H32L26 63L47 38H34L40 27Z" fill="#f7ca58"/>',
'stamina':'<path d="M24 2H40V10H24Z" fill="#409b80"/><path d="M16 10H48L54 16V56L48 62H16L10 56V16Z" fill="#50c49e"/><path d="M16 10H48L44 18H20Z" fill="#a6efd0"/><path d="M35 19L20 38H30L27 53L45 30H34Z" fill="#fff0b1"/>',
'performance':'<path d="M16 10H48V48L32 62L16 48Z" fill="#79aee1"/><path d="M24 10V2H40V10Z" fill="#53657c"/><path d="M32 18L36 29L48 29L39 37L42 49L32 42L22 49L25 37L16 29H28Z" fill="#fff0b1"/>',
'expectation':'<path d="M5 22H59V56H5Z" fill="#ecad4a"/><path d="M22 22V10H42V22" fill="none" stroke="#ba8736" stroke-width="6"/><path d="M5 22H59L52 31H12Z" fill="#ffe09a"/><path d="M27 30H37V41H27Z" fill="#fff4d6"/>',
'clock':'<path d="M25 2H39V8H25Z" fill="#53657c"/><circle cx="32" cy="36" r="25" fill="#a496cf"/><circle cx="32" cy="36" r="18" fill="#fff0da"/><path d="M32 22V36L43 42" fill="none" stroke="#53657c" stroke-width="4"/>',
'lock':'<path d="M18 28V17A14 14 0 0146 17V28" fill="none" stroke="#53657c" stroke-width="7"/><path d="M12 25H52L57 30V55L52 60H12L7 55V30Z" fill="#ecad4a"/><circle cx="32" cy="39" r="5" fill="#53657c"/><path d="M29 40H35V50H29Z" fill="#53657c"/>',
'mess':'<path d="M34 2L50 24L48 34L57 26L61 43L52 57L32 64L12 55L4 40L14 20L20 34Z" fill="#ef7973"/><path d="M33 29L46 46L39 58H23L17 46L25 36L27 45Z" fill="#ffe09a"/>',
'pause':'<path d="M13 10H26V54H13ZM38 10H51V54H38Z" fill="#53657c"/>',
'play':'<path d="M18 8L56 32L18 56Z" fill="#53657c"/>',
'switch':'<path d="M8 21H53M43 10L54 21L43 32M56 43H11M21 32L10 43L21 54" fill="none" stroke="#53657c" stroke-width="6" stroke-linejoin="round"/>',
'reject':'<path d="M16 16L48 48M48 16L16 48" stroke="#ef7973" stroke-width="9"/>',
'arrow':'<path d="M23 12L43 32L23 52" fill="none" stroke="#899082" stroke-width="7"/>',
'check':'<path d="M10 32L25 47L55 16" fill="none" stroke="#50c49e" stroke-width="8"/>',
}
for name,body in icons.items():save('icon-'+name,64,64,body)
for name,col in [('empty','#d7cebd'),('done','#50c49e'),('active','#ecad4a')]: save('pip-'+name,20,20,f'<path d="M6 1H14L19 6V14L14 19H6L1 14V6Z" fill="{col}"/>')
(p/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
css='''*{box-sizing:border-box}body{margin:0;background:#e9e6dd;color:#344257;font:16px system-ui;padding:32px}h1{margin:0 0 8px}p{line-height:1.6}.layout{display:grid;grid-template-columns:minmax(250px,1fr) minmax(280px,1fr);gap:24px;max-width:1000px}.panel,.task,.btn{border:20px solid transparent;border-image:url(assets/status-panel.svg) 20 fill / 20px / 0 stretch}.panel{padding:8px}.task{border-image-source:url(assets/task-normal.svg);padding:8px;margin-bottom:16px}.task.selected{border-image-source:url(assets/task-selected.svg)}.task.warning{border-image-source:url(assets/task-warning.svg)}.row{display:flex;align-items:center;gap:12px;margin:8px 0}.icon{width:40px;height:40px;object-fit:contain}.tiny{width:22px;height:22px}.badge{width:64px;height:26px;margin-left:auto}.track{height:24px;background:#ded6c8;border:3px solid #b9ad9a;border-radius:9px;overflow:hidden;flex:1;min-width:50px}.fill{height:100%;width:var(--value,65%);background:var(--color,#50c49e);border-top:3px solid #ffffff66;clip-path:polygon(0 0,calc(100% - 4px) 0,100% 50%,calc(100% - 4px) 100%,0 100%)}.btn{cursor:pointer;background:transparent;min-width:88px;min-height:64px;border-image-source:url(assets/button-normal.svg);display:inline-grid;place-items:center}.btn:hover{border-image-source:url(assets/button-hover.svg)}.btn:active{border-image-source:url(assets/button-pressed.svg);transform:translateY(2px)}.btn:disabled{border-image-source:url(assets/button-disabled.svg);cursor:not-allowed;transform:none}.btn:disabled img{opacity:.35}.btn:focus-visible{outline:3px solid #467fbc;outline-offset:3px}.controls{margin:24px 0;display:flex;gap:12px;align-items:center;flex-wrap:wrap}.gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}figure{margin:0;background:#ffffff70;border-radius:10px;padding:16px;text-align:center}figure img{width:100%;height:80px;object-fit:contain}figcaption{font-size:12px;overflow-wrap:anywhere;margin-top:10px}a{color:inherit}@media(max-width:650px){body{padding:16px}.layout{grid-template-columns:1fr}}'''
(p/'ui.css').write_text(css,encoding='utf-8')
def img(name,cls='icon'):return f'<img class="{cls}" src="assets/{name}.svg" alt="">'
html='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Too Much UI kit</title><link rel="stylesheet" href="ui.css"><h1>Too Much · 無文字元件包</h1><p>下方示範由獨立 SVG 與 CSS 組合；素材本身沒有文字。調整滑桿可檢查進度，改變視窗大小可檢查排版。</p><div class="controls"><label>示範數值 <input id="value" type="range" min="0" max="100" value="65"></label><output id="amount">65%</output></div><main class="layout"><section class="panel" aria-label="狀態條">'
for name in ['stamina','stress','performance','expectation']:
    html+=f'<div class="row" role="img" aria-label="{name}">{img("icon-"+name)}<div class="track"><div class="fill" style="--color:{colors[name][0]}"></div></div></div>'
html+='<div class="controls">'
for name,label in [('play','工作'),('switch','換一份'),('reject','推掉'),('pause','暫停')]:html+=f'<button class="btn" aria-label="{label}">{img("icon-"+name)}</button>'
html+=f'<button class="btn" disabled aria-label="停用的工作按鈕">{img("icon-play")}</button></div></section><section aria-label="工作序列">'
for i,(name,state,badge) in enumerate([('computer','selected','critical'),('printer','','normal'),('phone','warning','urgent')]):
    html+=f'<article class="task {state}" aria-label="工作卡"><div class="row">{img("icon-"+name)}{img("badge-"+badge,"badge")}</div><div class="row">{img("icon-computer")}{img("icon-arrow","tiny")}{img("icon-printer")}{img("icon-arrow","tiny")}{img("icon-boss")}</div><div class="row">{img("pip-done","tiny")}{img("pip-done","tiny")}{img("pip-active","tiny")}{img("pip-empty","tiny")}{img("icon-"+['pause','lock','mess'][i],"tiny")}</div><div class="row">{img("icon-clock","tiny")}<div class="track"><div class="fill" style="--color:#a496cf"></div></div></div></article>'
html+='</section></main><h2>獨立 SVG 素材</h2><div class="gallery">'
for a in manifest:html+=f'<figure><img src="{a["file"]}" alt="{a["name"]}"><figcaption><a download href="{a["file"]}">{a["name"]}</a></figcaption></figure>'
html+='</div><script>document.querySelector("#value").addEventListener("input",e=>{document.querySelectorAll(".fill").forEach(x=>x.style.setProperty("--value",e.target.value+"%"));document.querySelector("#amount").textContent=e.target.value+"%"})</script></html>'
(p/'preview.html').write_text(html,encoding='utf-8')
(p/'README.txt').write_text('Too Much 無文字 SVG UI 元件包 v2\n\n四種狀態：體力 stamina（綠）、壓力 stress（紅）、考績 performance（藍）、老闆期待 expectation（金）。\n卡片：普通、選取、警告、停用；急迫度徽章、工作站、鎖定、暫停、爛攤子、完成圓點、倒數與進度填色獨立。\n按鈕：normal / hover / pressed / disabled。圖示可任意組合，鍵帽和文字請用 HTML。\n\n面板使用 border:20px solid transparent; border-image:url(assets/task-normal.svg) 20 fill / 20px / 0 stretch; 不要將整張面板當作拉伸背景，否則切角會變形。\nSVG 圖示使用 object-fit:contain。SVG 可無損放大，但非等比例拉伸仍會變形。\n動態進度請使用 ui.css 的 track / fill，寬度限制 0–100%；這可保持固定高度和端點大小。fill SVG 另供靜態排版使用。\n文字、數值、計時及互動邏輯由網頁提供；素材內無文字、無示範數值、透明背景。\npreview.html 可直接開啟，不需伺服器或網路。示範按鈕只展示狀態，未接入遊戲。\nmanifest.json 列出尺寸與九宮格切片值。未修改遊戲來源或合併衝突。\n',encoding='utf-8')
for a in manifest:
    root=ET.parse(p/a['file']).getroot()
    assert not list(root.iter('{http://www.w3.org/2000/svg}text'))
with zipfile.ZipFile(p.parent/'ui-kit-v2.zip','w',zipfile.ZIP_DEFLATED) as z:
    for f in p.rglob('*'):
        if f.is_file() and f.suffix!='.py':z.write(f,f.relative_to(p))
print(f'Created and XML-validated {len(manifest)} text-free SVG assets, preview, CSS, manifest and ZIP.')
