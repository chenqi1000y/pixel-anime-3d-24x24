// Pixel Anime 3D · Tripo GLB 原生 ES 模块加载层（零构建；import map 指向站点 vendor 内 Three r188 与官方 GLTFLoader/SkeletonUtils）
// 关键约束（来自源 GLB 实测）：
//  - 大多为单网格单材质 1 张 4096² JPEG；16 只总计 56 MB，全量预加载会堵首屏 → 只在用户 enterTripo() 时按需加载；
//  - 每个 URL 只 fetch + parse 一次并缓存；每个角色用 SkeletonUtils.clone(gltf.scene) 克隆骨架与节点，共享 geometry/texture；
//  - 所有共享 GLB 无动画片段（animations=0），运行时用包装节点 (root→pose→model) 做轻微程序化待机，不触碰骨骼；
//  - 材质统一改为 Toon 三阶（与站点 world 一致），保留贴图、金属=0、粗糙=1、side=双面（透明零件不裁切），不修改源文件。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { CATALOG, ORDER, MODEL_BASE } from './catalog.js';

let gradMap = null;
function gradientMap() {
  if (!gradMap) {
    gradMap = new THREE.DataTexture(new Uint8Array([110, 110, 110, 255, 180, 180, 180, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
    gradMap.minFilter = THREE.NearestFilter; gradMap.magFilter = THREE.NearestFilter; gradMap.needsUpdate = true;
  }
  return gradMap;
}

const loader = new GLTFLoader();
// 有 1024² 派生 LOD 的 4096² 单贴图 id（见 assets/models/tripo/lod/lod_manifest.json）
const LOD_IDS = new Set(['new_hero04','new_warrior','new_warrior3','deer','chicken','azure_wolf','rabbit_boss','rabbit_boss2','dwarf_sword']);
const cache = new Map();      // id -> Promise<record>
const records = Object.create(null);

function toToon(src, opts = {}) {
  const m = new THREE.MeshToonMaterial({ gradientMap: gradientMap() });
  m.name = src.name || '';
  if (src.map) {
    const map = src.map;
    map.colorSpace = THREE.SRGBColorSpace;
    // 贴图已烘焙明暗：用 mipmap + Nearest 放大，降低 4096² 在 2× 像素化下的闪烁与摩尔纹
    map.generateMipmaps = true;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.NearestFilter;
    flipTex(map, true);
    m.map = map;
  }
  if (src.color) m.color.copy(src.color);
  m.side = THREE.DoubleSide;           // 披风/发片/薄甲片，双面可见；成本可接受
  m.alphaTest = 0.01;
  m.transparent = false;
  m.roughness = 1; m.metalness = 0;
  // 把原 PBR 三贴图信息记录下来（不在像素化风里启用高频法线；见 dwarf_sword1 说明）
  m.userData.src = { hasNormal: !!src.normalMap, hasRoughnessMap: !!src.roughnessMap, hasMetalnessMap: !!src.metalnessMap, pbr: !!(src.normalMap || src.roughnessMap) };
  if (opts.lodMap || src.map) m.needsUpdate = true;
  return m;
}

function flipTex(tex, v) { tex.flipY = v; tex.needsUpdate = true; }

function normalizeGltf(gltf, id, lodTex = null) {
  const info = { meshes: 0, skinned: 0, triangles: 0, bones: 0, anims: gltf.animations.length, materials: 0, textures: [], materialSides: [], originalMats: [], lod: false };
  const matCache = new Map();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (o.isMesh) {
      info.meshes++;
      if (o.isSkinnedMesh) info.skinned++;
      const g = o.geometry;
      info.triangles += Math.round((g.index ? g.index.count : g.attributes.position.count) / 3);
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const toonMats = mats.map((src) => {
        if (!src) return src;
        let tm = matCache.get(src.uuid);
        if (!tm) {
          info.originalMats.push({ name: src.name, type: src.type, map: src.map ? [src.map.image.width, src.map.image.height] : null, normalMap: !!src.normalMap, roughnessMap: !!src.roughnessMap, metalnessMap: !!src.metalnessMap, side: src.side, metalness: src.metalness, roughness: src.roughness });
          if (src.map && !info.textures.find(t => t[0] === src.map.image.width + 'x' + src.map.image.height)) info.textures.push([src.map.image.width + 'x' + src.map.image.height, src.map.image.width]);
          tm = toToon(src);
          // 高分辨率单贴图 GLB（4096²，共 9 个）：用派生 1024² LOD 替换 GPU 上传（内存 85.33→5.33 MiB/张），源 GLB 与原件不动；
          // 若 LOD 不存在（如 future 新模型）则用原内嵌贴图（matCache 原逻辑）。
          if (lodTex && src.map) {
            tm.map = lodTex; // 所有匹配此材质的网格共用同一张 LOD 贴图
            info.textures = [[lodTex.image.width + 'x' + lodTex.image.height + ' (LOD→原 ' + src.map.image.width + '²)', lodTex.image.width]];
            info.lod = '1024 from ' + src.map.image.width;
            // 原 4096² ImageBitmap 不被上传，归还内存
            const img = src.map.image; if (img && typeof img.close === 'function') { try { img.close(); } catch (_) {} }
            src.map.dispose();
          }
          matCache.set(src.uuid, tm);
        }
        return tm;
      });
      o.material = Array.isArray(o.material) ? toonMats : toonMats[0];
      info.materialSides = [...new Set(info.materialSides.concat(toonMats.map(m => m.side)))];
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    } else if (o.isSkinnedMesh) info.skinned++;
    if (o.isBone) info.bones++;
  });
  info.materials = matCache.size;
  const box = new THREE.Box3().setFromObject(gltf.scene);
  const size = box.getSize(new THREE.Vector3()); const ctr = box.getCenter(new THREE.Vector3());
  info.bbox = { min: box.min.toArray().map(v => +v.toFixed(4)), max: box.max.toArray().map(v => +v.toFixed(4)), size: size.toArray().map(v => +v.toFixed(4)), center: ctr.toArray().map(v => +v.toFixed(4)) };
  info.measuredHeight = +size.y.toFixed(4);
  info.geometryCount = new Set(); gltf.scene.traverse(o => { if (o.isMesh) info.geometryCount.add(o.geometry.uuid); }); info.geometryCount = info.geometryCount.size;
  return { gltf, info, toonMats: [...matCache.values()], rawGeos: new Set(), rawMaps: new Set() };
}

/** 按 id 加载（带缓存）。首次加载 GLB 并统一为 Toon 三阶。 */
export function loadModel(id) {
  if (!cache.has(id)) {
    const def = CATALOG[id];
    if (!def) { cache.set(id, Promise.reject(new Error('unknown id ' + id))); return cache.get(id); }
    const t0 = performance.now();
    const p = new Promise((resolve, reject) => {
      // 先尝试加载同目录 lod/<id>_base1024.jpg；仅 4096² 单贴图有 LOD 的 id 才发请求，避免 404。
      const lodName = id + '_base1024.jpg';
      const lodPromise = LOD_IDS.has(id) ? new Promise((res) => { new THREE.TextureLoader().load(MODEL_BASE + 'lod/' + lodName, (t) => {
          t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.NearestFilter; t.flipY = true; t.needsUpdate = true; res(t);
        }, undefined, () => res(null)); }) : Promise.resolve(null);
      loader.load(MODEL_BASE + def.file, async (gltf) => {
        const lodTex = await lodPromise;
        const norm = normalizeGltf(gltf, id, lodTex);
        // 采集原始几何/贴图引用以便 dispose
        gltf.scene.traverse(o => { if (o.isMesh) { norm.rawGeos.add(o.geometry); const mm = o.material; const arr = Array.isArray(mm) ? mm : [mm]; for (const m of arr) { const raw = m && m.userData && m.userData.src; if (m && m.map) norm.rawMaps.add(m.map); } } });
        const rec = { def, ...norm, loadMs: Math.round(performance.now() - t0), loadedAt: Date.now() };
        records[id] = rec; resolve(rec);
      }, undefined, (err) => reject(err));
    });
    cache.set(id, p);
  }
  return cache.get(id);
}

export function loadedRecord(id) { return records[id] || null; }
export function loadedIds() { return Object.keys(records); }
export function catalogEntries() { return ORDER.map(id => ({ ...CATALOG[id], loaded: !!records[id] })); }
export function catalogSummary() { return { total: ORDER.length, loaded: Object.keys(records).length }; }

/**
 * 实例化：SkeletonUtils.clone 克隆骨架/节点；材质克隆（单独发光以支持受击）；共享几何与贴图。
 * 返回 rig 契约：root(世界位移/朝向) → pose(程序化轻微浮动/摇摆) → pivot(yawOffset + 缩放 + 脚底对齐) → clone
 * 不写任何 bone.quaternion/position。
 */
export function instantiate(id, { height = null, castShadow = true, receiveShadow = true } = {}) {
  const rec = records[id];
  if (!rec) throw new Error('model not loaded: ' + id);
  const def = rec.def;
  const target = height || def.targetHeight;
  const s = target / rec.info.measuredHeight; // 统一：targetHeight / 实测包围盒高
  const root = new THREE.Group(); root.name = 'Tripo_' + id;
  const pose = new THREE.Group(); root.add(pose);
  const pivot = new THREE.Group(); pose.add(pivot);
  pivot.rotation.y = THREE.MathUtils.degToRad(def.yawOffsetDeg || 0);
  pivot.scale.setScalar(s);
  const model = SkeletonUtils.clone(rec.gltf.scene);
  // 脚底对齐 Y=0、水平居中到包围盒中心
  model.position.x -= rec.info.bbox.center[0];
  model.position.y -= rec.info.bbox.min[1];
  model.position.z -= rec.info.bbox.center[2];
  pivot.add(model);
  const mats = [];
  const matMap = new Map();
  const skeletons = new Set();
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = castShadow; o.receiveShadow = receiveShadow; o.frustumCulled = false;
    const srcMats = Array.isArray(o.material) ? o.material : [o.material];
    const cloned = srcMats.map((m) => { if (!m) return m; let c = matMap.get(m.uuid); if (!c) { c = m.clone(); c.needsUpdate = true; matMap.set(m.uuid, c); mats.push(c); } return c; });
    o.material = Array.isArray(o.material) ? cloned : cloned[0];
    if (o.isSkinnedMesh && o.skeleton) skeletons.add(o.skeleton);
  });
  const A = def.idle || { bob: 0.015, sway: 0.025, rate: 1.6 };
  const phase = Math.abs(id.split('').reduce((a, c) => a + c.charCodeAt(0) * 7, 0)) % 6.28;
  let yaw = root.rotation.y;
  function updatePose(_p, st, dt, t) {
    // 根节点的世界位置/朝向由舞台层用主站同一 Three 的数值写入；这里只做 pose 层程序化待机姿态，避免跨 Three 实例的 Vector 操作。
    const tt = t + phase;
    pose.position.y = Math.abs(Math.sin(tt * A.rate)) * A.bob + (st && st.state === 'walk' ? 0.06 * Math.abs(Math.sin(st.stride || 0)) : 0);
    pose.rotation.y = Math.sin(tt * A.rate * 0.5) * A.sway;
    pose.rotation.z = Math.sin(tt * A.rate * 0.37) * A.sway * 0.4;
    if (st && st.action === 'attack') {
      const u = Math.min(1, st.time / Math.max(1, st.total));
      const wind = Math.max(0, 1 - u / 0.45), hit = Math.sin(Math.min(1, Math.max(0, (u - 0.35) / 0.3)) * Math.PI);
      pose.rotation.x = -0.22 * wind + 0.36 * hit;
    } else pose.rotation.x *= 0.85;
  }
  function setEmissive(color, intensity = 0) {
    const c = new THREE.Color(color || '#000000');
    for (const m of mats) if (m.emissive) { m.emissive.copy(c); m.emissiveIntensity = intensity; }
  }
  const rig = {
    id, root, pose, pivot, model, scale: target, resolvedScale: s, measuredHeight: rec.info.measuredHeight, isGLB: true,
    updatePose, setEmissiveFlash: setEmissive, getGibTextures: () => null,
    setVisible(v) { root.visible = !!v; },
    dispose() { root.removeFromParent(); for (const m of mats) m.dispose(); for (const sk of skeletons) sk.dispose(); },
  };
  return rig;
}

/** 整体卸载（从上一场景切回 v1 时调用）：释放所有共享贴图/材质/几何并清空缓存。 */
export function disposeAllTripo() {
  for (const id of Object.keys(records)) {
    const rec = records[id];
    for (const m of rec.toonMats) { if (m.map) m.map.dispose(); m.dispose(); }
    for (const g of rec.rawGeos) g.dispose();
    for (const m of rec.rawMaps) m.dispose();
    delete records[id];
  }
  cache.clear();
}
export { ORDER };
