# -*- coding: utf-8 -*-
# Tripo 舞台自动验收（页面本身也是站点文件；由本地/线上 URL 调用）
import json, sys, base64, io, time, os
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'https://chenqi1000y.github.io/pixel-anime-3d-24x24/'
OUT = sys.argv[2] if len(sys.argv) > 2 else None
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11','--no-sandbox'])
    ctx = b.new_context(viewport={'width':1440,'height':900}, device_scale_factor=1, locale='zh-CN')
    pg = ctx.new_page(); logs=[]; errs=[]; bad=[]; nreq=[]; glbreqs=[]
    pg.on('console', lambda m: logs.append((m.type, m.text[:240])))
    pg.on('pageerror', lambda e: errs.append(str(e)[:400]))
    pg.on('response', lambda r: bad.append((r.status, r.url[-90:])) if r.status >= 400 else None)
    pg.on('request', lambda r: (nreq.append(r.url), glbreqs.append(r.url) if '.glb' in r.url else None))
    t0=time.time()
    pg.goto(URL, wait_until='load', timeout=60000)
    pg.wait_for_function('window.__PA3D && window.__PA3D.ready === true', timeout=45000)
    pg.wait_for_timeout(900)
    t_ready = time.time() - t0
    proto_first = pg.evaluate("() => ({ ready:window.__PA3D.ready, tripo:!!window.__TRIPO_READY__, glbRequests:0, actors:window.__PA3D.actors.list.length, mode:window.__TRIPO__ && window.__TRIPO__.mode })")
    proto_first['glbRequests'] = len(glbreqs); proto_first['requests_total'] = len(nreq)
    # 进入 Tripo 模式
    t1 = time.time()
    pg.click('#tripo-toggle')
    pg.wait_for_function('window.__TRIPO__ && window.__TRIPO__.loading === false && window.__TRIPO__.loaded.size >= 15', timeout=180000)
    t_load = time.time() - t1
    pg.wait_for_timeout(1500)
    st = pg.evaluate("() => window.__TRIPO_API__.stats()")
    st['loadedCount'] = len(st['loaded']); st['failedCount'] = len(st['failed'])
    st['console_errors'] = [l for l in logs if l[0]=='error'][:6]; st['console_warnings'] = [l for l in logs if l[0]=='warning'][:6]
    st['page_errors'] = errs; st['badResponses'] = bad; st['glbRequests'] = len(glbreqs)
    st['tripo_first_load_s'] = round(t_load, 2); st['boot_ready_s'] = round(t_ready, 2)
    st['proto_first'] = proto_first
    if OUT:
        pg.screenshot(path=os.path.join(OUT, 'tripo_all_16_hud.png'))
        pg.keyboard.press('KeyH'); pg.wait_for_timeout(400); pg.screenshot(path=os.path.join(OUT, 'tripo_all_16_clean.png'))
        pg.keyboard.press('KeyH'); pg.wait_for_timeout(200)
    # WASD 主角位移
    h0 = pg.evaluate("() => { const i=window.__TRIPO__.instances.find(i=>i.id==='new_hero04'); return {x:i.rig.root.position.x, z:i.rig.root.position.z}; }")
    pg.evaluate("() => window.__PA3D.scene.getObjectByName('TripoStage').visible")
    # 页面焦点要在 canvas 上，按 D 0.5 s
    pg.keyboard.down('KeyD'); pg.wait_for_timeout(500); pg.keyboard.up('KeyD'); pg.wait_for_timeout(250)
    h1 = pg.evaluate("() => { const i=window.__TRIPO__.instances.find(i=>i.id==='new_hero04'); return {x:i.rig.root.position.x, z:i.rig.root.position.z}; }")
    st['hero_walk'] = {'before': h0, 'after': h1, 'dx': round(h1['x'] - h0['x'], 2)}
    # FPS（3 秒 rAF）
    fps = pg.evaluate("() => new Promise(res=>{let n=0,t0=performance.now();function f(t){n++;if(t-t0<3000)requestAnimationFrame(f);else res(+(n/((t-t0)/1000)).toFixed(1));}requestAnimationFrame(f);})")
    st['fps_tripo_mode'] = fps
    # Esc 返回 v1
    pg.keyboard.press('Escape'); pg.wait_for_timeout(600)
    st['after_escape'] = pg.evaluate("() => ({mode:window.__TRIPO__.mode, panelOpen:document.querySelector('#hud').classList.contains('tripo-open'), v1Visible:window.__PA3D.actors.list.every(a=>a.rig.root.visible), heroX:window.__PA3D.actors.hero.x, heroZ:window.__PA3D.actors.hero.z, stageVisible:window.__PA3D.scene.getObjectByName('TripoStage').visible})")
    # 返回后 v1 主角 WASD 仍工作
    pg.keyboard.down('KeyD'); pg.wait_for_timeout(400); pg.keyboard.up('KeyD'); pg.wait_for_timeout(250)
    st['after_escape']['v1HeroAfterD'] = pg.evaluate("() => ({x:+window.__PA3D.actors.hero.x.toFixed(2), z:+window.__PA3D.actors.hero.z.toFixed(2)})")
    print(json.dumps(st, ensure_ascii=False, indent=1))
    if OUT: open(os.path.join(OUT, 'tripo_verify_result.json'), 'w', encoding='utf-8').write(json.dumps(st, ensure_ascii=False, indent=1))
    b.close()
