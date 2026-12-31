// ═══════════════════════════════════════════════════════════════════════════
// Pixel Anime 3D · Tripo 资产同台展示层（零构建原生模块，仅作用于线上站点）
//  • 主站默认保持 v1/v2 轻量原型；点「加载 Tripo 实测」后才 fetch 真实 GLB（首屏不背 56 MB）
//  • 用真实 GLTFLoader/SkeletonUtils 把 16 只 Tripo 模型导入现有 __PA3D.scene，复用主站的
//    像素化+Toon管线、构图层与深度描边；脚本同时驱动主相机取景、脚步投影阴影与铭牌。
//  • 代码不改主站源码（dist-single 单文件不可改 ESM 引用）→ 以普通 <script type=module> 注入站点副本。
// ═══════════════════════════════════════════════════════════════════════════
import * as THREE from 'three';
import { CATALOG, ORDER, GROUP_NAMES } from './catalog.js';
import { loadModel, instantiate, loadedIds, loadedRecord, disposeAllTripo } from './glbLoad.js';

const APP = () => window.__PA3D;
const app = APP();
if (!app) throw new Error('__PA3D missing');
const scene = app.scene, camera = app.camera, rig = app.rig, pipeline = app.pipeline, actors = app.actors, world = app.world;
const canvas = document.getElementById('scene');
const hud = document.getElementById('hud');
const S = { mode: 'proto', loading: false, loaded: new Set(), failed: new Set(), instances: [], labels: [], t: 0, viewH: 10.8, focus: new THREE.Vector3(0.4, 0, 0.9), camReady: false, chosenHero: null, busy: false };
window.__TRIPO__ = S;

// ── UI 注入 ──
const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = './assets/models/tripo/tripoStage.css'; document.head.appendChild(css);
const toggle = document.createElement('button'); toggle.id = 'tripo-toggle'; toggle.type = 'button';
toggle.innerHTML = '<span class="gem"></span>加载 Tripo 实测 <small>16 个真实 GLB</small>';
(hud || document.body).appendChild(toggle);
const panel = document.createElement('aside'); panel.id = 'tripo-panel';
panel.innerHTML = `<div class="tp-head"><div class="tp-title"><span class="gem"></span>Tripo 模型台 · 实测</div>
  <div class="tp-sub" id="tp-sub">真实 GLB 导入现有像素动漫场景 · 三档 Toon · 像素化/描边可随主站开关</div>
  <div class="tp-progress"><i id="tp-bar"></i></div></div>
  <div class="tp-tabs" id="tp-tabs"></div><div class="tp-list" id="tp-list"></div>
  <div class="tp-foot" id="tp-foot">待机为程序化包装节点（源文件无动画片段）· 不修改源 GLB</div></div>`;
(hud || document.body).appendChild(panel);
const labelsEl = document.createElement('div'); labelsEl.id = 'tripo-labels'; (hud || document.body).appendChild(labelsEl);
const toast = document.createElement('div'); toast.id = 'tripo-toast'; (hud || document.body).appendChild(toast);
let toastTimer = 0;
function say(msg, ms = 2200) { toast.textContent = msg; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), ms); }

const tabsEl = document.getElementById('tp-tabs'), listEl = document.getElementById('tp-list'), barEl = document.getElementById('tp-bar'), subEl = document.getElementById('tp-sub'), footEl = document.getElementById('tp-foot');
let activeFilter = 'all';
const FILTERS = [['all', '全部'], ['hero', '主角'], ['npcdemo', '人形'], ['enemy', '怪物/动物'], ['weapon', '武器']];
for (const [key, label] of FILTERS) {
  const b = document.createElement('button'); b.className = 'tp-tab' + (key === 'all' ? ' active' : ''); b.textContent = label; b.dataset.f = key;
  b.onclick = () => { activeFilter = key; for (const t of tabsEl.children) t.classList.toggle('active', t.dataset.f === key); renderList(); };
  tabsEl.appendChild(b);
}

// ── 场景改动：进度、铭牌、舞台分组 ──
const stageRoot = new THREE.Group(); stageRoot.name = 'TripoStage'; stageRoot.visible = false; scene.add(stageRoot);
const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const shadowMat = new THREE.MeshBasicMaterial({ map: world && world.groundTex ? null : null, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false, color: 0x1f1a2a });
// 画一个渐变椭圆阴影贴图（复用站点 CanvasTexture 技术）
function makeSoftShadowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
shadowMat.map = makeSoftShadowTex(); shadowMat.color.set(0xffffff); shadowMat.blending = THREE.NormalBlending; shadowMat.opacity = 1; shadowMat.needsUpdate = true;

// 以「主角站 C 位、其它按类别沿后弧展开」的陈列方案，保证 16 只都在默认镜头内且不挡住主角
const STAGE = {
  new_hero04:   { x:  0.00, z: 1.35, yaw: 0.10, hero: true },
  // 后排：人形（上）/ 怪物（右后）/ 动物（左后）
  new_warrior:  { x: -3.05, z: -0.75, yaw:  0.20 },
  new_warrior3: { x: -1.55, z: -1.45, yaw:  0.05 },
  medieval_knight:{ x:  0.05, z: -1.80, yaw:  0.0 },
  half_orc:     { x:  1.75, z: -1.55, yaw: -0.25 },
  rabbit_boss2: { x:  3.25, z: -1.05, yaw: -0.35 },
  rabbit_boss:  { x:  4.35, z: -0.05, yaw: -0.45 },
  // 中排：左侧稻草人 + 猫；右侧狼 + 鹿、兔
  scarecrow:    { x: -4.05, z:  0.75, yaw:  0.32 },
  rake_cat:     { x: -2.55, z:  0.45, yaw:  0.22 },
  deer:         { x:  2.95, z:  0.75, yaw: -0.30 },
  azure_wolf:   { x:  4.05, z:  1.05, yaw: -0.42 },
  fluffy_rabbit:{ x:  1.75, z:  0.95, yaw: -0.12 },
  chicken:      { x: -1.55, z:  1.45, yaw:  0.25 },
  // 前排右：武器架（大剑 / 矮人配剑 / 矮人配剑1）
  greatsword:   { x:  0.95, z:  2.75, yaw: -0.20, weapon: true },
  dwarf_sword:  { x:  1.95, z:  2.85, yaw: -0.10, weapon: true },
  dwarf_sword1: { x:  2.88, z:  2.70, yaw:  0.05, weapon: true },
};
const GROUP_ORDER = { hero: 0, npcdemo: 1, enemy: 2, weapon: 3 };

function addLabelFor(id, def) {
  const el = document.createElement('div'); el.className = 'tp-label ' + def.group; el.dataset.id = id;
  const b = document.createElement('b'); b.textContent = def.label;
  const sm = document.createElement('small'); sm.textContent = id === 'new_hero04' ? 'HERO · WASD 走动' : (def.group === 'weapon' ? 'EQUIP · 摆件' : (def.rig === 'boss78' ? 'BOSS · 78 骨' : 'Tripo GLB'));
  el.append(b, sm); labelsEl.appendChild(el); return el;
}

async function loadOne(id, { quiet = false } = {}) {
  if (S.loaded.has(id)) return loadedRecord(id);
  if (S.failed.has(id)) { if (!quiet) say('该模型上次加载失败：' + CATALOG[id].label); return null; }
  cardState(id, 'loading');
  try {
    const rec = await loadModel(id);
    S.loaded.add(id);
    const def = CATALOG[id];
    const rig = instantiate(id, {});
    const box = STAGE[id];
    rig.root.position.set(box.x, 0, box.z); rig.root.rotation.y = box.yaw;
    // 椭圆接触影（脚下）
    const sh = new THREE.Mesh(shadowGeo, shadowMat.clone()); sh.material.opacity = 0.62; sh.renderOrder = 1;
    const bw = rec.info.bbox.size[0] * rig.resolvedScale, bd = rec.info.bbox.size[2] * rig.resolvedScale;
    const rx = Math.max(0.28, Math.min(1.0, bw * 0.72 + 0.18)), rz = Math.max(0.24, Math.min(0.8, bd * 0.62 + 0.12));
    sh.scale.set(rx * 2, rz * 2, 1); sh.position.set(box.x, 0.022 + (box.weapon ? 0.01 : 0), box.z);
    stageRoot.add(rig.root, sh);
    const label = def.group === 'weapon' ? null : addLabelFor(id, def);
    S.instances.push({ id, def, rig, box, shadow: sh, label, skelInfo: rec.info });
    if (!quiet) say('已加载：' + def.label + '（' + rec.loadMs + ' ms）');
    cardState(id, 'loaded');
    updateProgress();
    return rec;
  } catch (err) {
    S.failed.add(id); cardState(id, 'failed', String(err && err.message || err).slice(0, 120));
    if (!quiet) say('加载失败：' + CATALOG[id].label);
    return null;
  }
}
function updateProgress() { barEl.style.width = Math.round(S.loaded.size / ORDER.length * 100) + '%'; subEl.dataset.n = S.loaded.size; }

// ── 面板列表 ──
function cardState(id, state, msg = '') {
  const el = listEl.querySelector(`.tp-card[data-id="${id}"]`); if (!el) return;
  el.classList.remove('loaded', 'loading', 'failed', 'deferred'); if (state) el.classList.add(state);
  const stEl = el.querySelector('.tp-state'); if (stEl) stEl.textContent = ({ loaded: '已加载', loading: '加载中…', failed: '失败' })[state] || (state === 'deferred' ? '未加载' : '未加载');
  if (msg) { const m = el.querySelector('.tp-meta'); if (m) m.textContent = '错误：' + msg; }
}
function renderList() {
  listEl.innerHTML = '';
  for (const id of ORDER) {
    const d = CATALOG[id]; if (activeFilter !== 'all' && d.group !== activeFilter) continue;
    const rec = loadedRecord(id);
    const card = document.createElement('div'); card.className = 'tp-card ' + d.group + (S.loaded.has(id) ? ' loaded' : (S.failed.has(id) ? ' failed' : '')) + (d.state === 'deferred' && !rec ? ' deferred' : ''); card.dataset.id = id;
    const idx = ORDER.indexOf(id) + 1;
    let meta = '';
    if (rec) meta = `${rec.info.triangles.toLocaleString()} tris · ${rec.info.meshes} mesh · ${rec.info.bones} 骨 · 贴图 ${rec.info.textures.map(t => t[0]).join('+')} · scale ${d.targetHeight}/${rec.info.measuredHeight}=${(d.targetHeight / rec.info.measuredHeight).toFixed(3)} · ${rec.loadMs} ms`;
    else meta = (d.state === 'deferred' ? '默认暂缓：' : '') + (d.note || '未加载');
    card.innerHTML = `<div class="tp-row"><span class="tp-idx">${String(idx).padStart(2, '0')}</span><span class="tp-name">${d.label}<small>${d.labelEn}</small></span><span class="tp-state">${S.loaded.has(id) ? '已加载' : (S.failed.has(id) ? '失败' : '未加载')}</span></div><div class="tp-meta">${meta}</div>`;
    const acts = document.createElement('div'); acts.className = 'tp-actions';
    const loadBtn = document.createElement('button'); loadBtn.className = 'tp-btn' + (S.loaded.has(id) ? '' : ' primary'); loadBtn.textContent = S.loaded.has(id) ? '已载入 ✓' : '加载展示'; loadBtn.disabled = S.loaded.has(id) || S.loading;
    loadBtn.onclick = () => { if (!S.loaded.has(id)) loadOne(id).then(() => refreshAfterChange()); };
    acts.appendChild(loadBtn);
    if (id === 'new_hero04' && S.loaded.has(id)) {
      const use = document.createElement('button'); use.className = 'tp-btn' + (S.chosenHero === id ? ' primary' : ''); use.textContent = S.chosenHero === id ? '主角：已启用' : '设为主角（WASD）';
      use.onclick = () => { S.chosenHero = id; say('WASD 现在操控 Tripo 新主角04'); STAGE.hero.yaw = 0; refreshAfterChange(); };
      acts.appendChild(use);
    }
    if (id === 'new_hero04' && d.state === 'deferred') { /* noop */ }
    card.appendChild(acts); listEl.appendChild(card);
  }
  // 加载全部按钮在底部：临时追加
  const all = document.createElement('button'); all.className = 'tp-btn primary'; all.style.marginTop = '4px'; all.textContent = '一键加载全部尚未加载的模型（含暂缓项）'; all.disabled = S.loading;
  all.onclick = () => loadAll(true); listEl.appendChild(all);
}
function refreshAfterChange() { renderList(); updateProgress(); }
function makeHeroControl() {
  // 主角 movement：A/D 让 hero 沿舞台 X 轴走；W/S 沿 Z。只在 Tripo 模式接管（主站 v1 actors 的 update 已禁用）。
  // 注：主站 v1 的 update 仍会调用它的 rig.updatePose，再用我们隐藏的 override 坐标（-999）写回 v1 原型根节点；
  // 这不会碰到 Tripo 实例的 rig.root（不同对象），但为了避免 v1 主角 updatePose 里含 undefined.x 的副作用，我们下面仅在 v1 模式让 v1 自己跑。
  const keys = new Set();
  window.addEventListener('keydown', (e) => { if (S.mode !== 'tripo') return; if (['KeyW','KeyA','KeyS','KeyD'].includes(e.code)) { keys.add(e.code); } });
  window.addEventListener('keyup', (e) => keys.delete(e.code)); window.addEventListener('blur', () => keys.clear());
  return { keys };
}
const heroKeys = makeHeroControl();

async function loadAll(includeDeferred = false) {
  if (S.loading) return;
  S.loading = true; toggle.classList.add('busy'); renderList();
  const ids = ORDER.filter(id => includeDeferred || CATALOG[id].state !== 'deferred' || S.loaded.has(id));
  let done = 0;
  for (const id of ids) {
    if (S.loaded.has(id) || S.failed.has(id)) { done++; continue; }
    subEl.textContent = `正在加载 ${++done}/${ids.length}：${CATALOG[id].label} …`;
    await loadOne(id, { quiet: true });
    refreshAfterChange();
    await new Promise(r => setTimeout(r, 0));
  }
  S.loading = false; toggle.classList.remove('busy');
  subEl.textContent = `已载入 ${S.loaded.size} / ${ORDER.length} 个 Tripo GLB${S.failed.size ? '（失败 ' + S.failed.size + '）' : ''} · 三档 Toon 与主场景同一光照`;
  refreshAfterChange();
}

// ── 进入 / 退出 Tripo 模式 ──
async function enterTripo() {
  if (S.mode === 'tripo') { say('已在 Tripo 实测模式 · 点右下角按钮或按 Esc 返回原型'); return; }
  if (S.loading) { say('正在加载，请稍候…'); return; }
  S.mode = 'tripo'; hud.classList.add('tripo-open'); toggle.classList.add('active'); toggle.innerHTML = '<span class="gem"></span>返回 v1 原型 <small>Esc</small>';
  // 主站 v1 actors.update 仍会把 hero.x 写 undefined（其 x 状态在构建时未定义），故将 v1 全组 setOverride 到一个隐藏位，避免每帧覆盖舞台主角坐标
  for (const a of actors.list) { a.rig.setVisible(false); a.override = true; a.x = -999; a.z = -999; a.state = 'idle'; }
  stageRoot.visible = true;
  if (S.loaded.size === 0) {
    S.loading = true; toggle.classList.add('busy'); renderList();
    const ids = ORDER.filter(id => CATALOG[id].state !== 'deferred');
    let i = 0;
    for (const id of ids) {
      subEl.textContent = `正在导入 Tripo 真实 GLB ${i + 1}/${ids.length}：${CATALOG[id].label} …`;
      await loadOne(id, { quiet: true }); i++; refreshAfterChange();
      await new Promise(r => setTimeout(r, 0));
    }
    S.loading = false; toggle.classList.remove('busy');
    if (S.loaded.size > 0) chooseHero('new_hero04');
    subEl.textContent = `已载入 ${S.loaded.size} / ${ORDER.length} 个 Tripo GLB · 可点列表逐只加/看 · 按 Esc 返回 v1`;
  }
  refreshAfterChange(); say('Tripo 实测模式：真实 GLB × ' + S.loaded.size + '（同一像素管线）');
}
function chooseHero(id) { if (S.loaded.has(id)) { S.chosenHero = id; STAGE[id].hero = true; } }
function exitTripo() {
  if (S.mode !== 'tripo') return;
  S.mode = 'proto'; hud.classList.remove('tripo-open'); toggle.classList.remove('active'); toggle.innerHTML = '<span class="gem"></span>加载 Tripo 实测 <small>16 个真实 GLB</small>';
  stageRoot.visible = false;
  // 恢复主站 actors（包括原程序化主角坐标，修回 v2 原值：hero.x/z 在 v2 本应有效）
  for (const a of actors.list) { a.rig.setVisible(true); a.override = false; a.x = a.home.x; a.z = a.home.z; a.facing = a.home.facing; a.vx = a.vz = 0; a.state = 'idle'; a.atk = null; }
  const h = actors.hero; if (typeof h.x !== 'number' || isNaN(h.x)) { h.x = h.home.x; h.z = h.home.z; } h.rig.root.position.set(h.x, 0, h.z);
  // 恢复主相机由 rig 控制
  S.camReady = false; rig.reset();
  say('已返回 v1 程序化原型（Tripo 模型保留在内存，可随时切回）');
}
toggle.onclick = () => { if (S.mode === 'tripo') exitTripo(); else enterTripo(); };

// ── 让主相机在 Tripo 模式取景（复用 rig 正交相机与像素吸附） ──
function aimCamera(dt) {
  if (S.mode !== 'tripo') { S.camReady = false; return; }
  const aspect = pipeline.size.cssW / Math.max(1, pipeline.size.cssH) || 16/10;
  const fitH = Math.min(11.6, Math.max(8.4, 17.4 / Math.max(0.75, aspect))); // 让 9.2 宽 × 6.2 深舞台在 16:10 全入画
  rig.focus.copy(S.focus);
  rig.viewH = THREE.MathUtils.lerp(rig.viewH || fitH, fitH, S.camReady ? 0.2 : 1); rig.applyProjection();
  S.camReady = true;
}

// ── 每帧：由第三方脚本的 rAF 驱动（只读主站 scene/camera；不覆盖主站循环） ──
let prev = performance.now();
function tick(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000)); prev = now; S.t += dt;
  if (S.mode === 'tripo') {
    aimCamera(dt);
    // 主角 WASD 位移（舞台 XZ，限制舞台内）
    const hero = S.instances.find(i => i.id === (S.chosenHero || 'new_hero04'));
    let stride = 0;
    if (hero) {
      let mx = 0, mz = 0; if (heroKeys.keys.has('KeyA')) mx -= 1; if (heroKeys.keys.has('KeyD')) mx += 1; if (heroKeys.keys.has('KeyW')) mz -= 1; if (heroKeys.keys.has('KeyS')) mz += 1;
      const len = Math.hypot(mx, mz);
      if (len > 0.01) {
        const sp = 2.4; const nx = THREE.MathUtils.clamp(hero.box.x + mx / len * sp * dt, -4.3, 4.2), nz = THREE.MathUtils.clamp(hero.box.z + mz / len * sp * dt, -1.1, 2.25);
        hero.actual = hero.actual || { x: hero.box.x, z: hero.box.z }; hero.actual.x = nx; hero.actual.z = nz;
        hero.box.x = nx; hero.box.z = nz; hero.box.yaw = Math.atan2(mx, mz); hero.rig.root.rotation.y = hero.box.yaw; stride += sp * dt * 2.2;
        hero._stride = (hero._stride || 0) + stride;
      }
    }
    // 更新所有 Tripo 实例姿态 + 铭牌投影 + 地面接触影跟随主角
    const W = window.innerWidth, H = window.innerHeight;
    for (const it of S.instances) {
      // 不再用 it.rig.updatePose 写根坐标（该 rig 走的是 Three 的第二实例，与主站场景坐标系存在冲突）；
      // 而是让 rig.updatePose 只做包装节点的待机姿态（pose 层），root 的世界位置/朝向由这里单独写，需转成主场景同一 Three 的 Vector/欧拉数值。
      it.rig.updatePose(null, null, dt, S.t);
      const bx = Number(it.box.x) || 0, bz = Number(it.box.z) || 0, by = Number(it.box.yaw) || 0;
      it.rig.root.position.set(bx, 0, bz); it.rig.root.rotation.y = by;
      const hpx = it.box.x, hpz = it.box.z;
      it.shadow.position.set(hpx, it.box.weapon ? 0.026 : 0.022, hpz);
      if (it.label) {
        const p = app.project(it.box.x, it.rig.scale + 0.35, it.box.z);
        it.label.style.left = Math.round(p.x) + 'px'; it.label.style.top = Math.round(p.y) + 'px';
        it.label.style.display = (p.x > 0 && p.x < W && p.y > 0 && p.y < H) ? 'block' : 'none';
      }
    }
    // shadow map 每帧跟随角色 → 保持实时更新（主站已经设置 autoUpdate=true）
  }
  requestAnimationFrame(tick);
}
window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && S.mode === 'tripo') exitTripo(); });
// 第一次加载完成前也渲染 UI 占位
renderList(); updateProgress();
window.__TRIPO_READY__ = true;
requestAnimationFrame(tick);

// 供验收脚本直接调用的稳定 API（与按钮点击等价）
window.__TRIPO_API__ = {
  enterTripo, exitTripo, loadOne, loadAll,
  state: S,
  stats() {
    const a = APP(); const r = a ? a.pipeline.lastStats : null; const mem = a && a.pipeline.renderer.info.memory;
    return { mode: S.mode, loaded: [...S.loaded], failed: [...S.failed], instances: S.instances.map(i => ({ id: i.id, label: i.def.label, scale: i.rig.resolvedScale, height: i.rig.scale, measuredHeight: i.rig.measuredHeight, x: i.box.x, z: i.box.z, yawOffsetDeg: i.def.yawOffsetDeg, tris: i.skelInfo.triangles, meshes: i.skelInfo.meshes, bones: i.skelInfo.bones, anims: i.skelInfo.anims, textures: i.skelInfo.textures, materials: i.skelInfo.materials, xDoubleSided: i.skelInfo.materialSides.includes(2) })),
      render: r, memory: mem ? { geometries: mem.geometries, textures: mem.textures } : null, grade: a.pipeline.grade, pixel: a.state.pixel, gran: a.state.gran };
  },
};
