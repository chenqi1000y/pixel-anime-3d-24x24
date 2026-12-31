# Tripo 建模资产 · 像素动漫 3D 同台实测

主站顶部紫按钮「**加载 Tripo 实测 · 16 个真实 GLB**」→ 在同一个 Three.js 像素管线（最近邻像素化 / 三档 Toon / 构图层 / 深度描边 / 实时阴影）里进站。
- 首次进入只加载 **15 只**（`dwarf_sword1` 是 15.6 MB PBR 三贴图，默认暂缓；点列表里的「加载展示」或「一键加载全部」可上架）。
- 按 **WASD** 让 Tripo 新主角 04 走动；`Esc` 或右下角按钮返回 v1 程序化原型。
- **默认不背 56 MB**：不点按钮，首屏与之前 v1 完全一样快。

## 16 只资产（全部自源目录字节原样复制；全链路只接不带 meshopt 的标准 GLB）

| # | id | 标签 | 文件 | 三角面 | 贴图 | 骨骼 | Toon 目标高 / 实测高 → scale | 备注 |
|---:|---|---|---|---:|---|---|---|---|
| 1 | new_hero04 | 新主角04 | mir2-new_hero04.glb | 29,122 | 4096²→LOD 1024 | 65 mixamorig | 1.55 / 0.9815 = 1.579 | 可操控主角（WASD） |
| 2 | half_orc | 半兽人 | mir2-half_orc.glb | 19,642 | 2048² | 65 | 1.50 / 0.9816 = 1.528 | 敌人陈列 |
| 3 | rake_cat | 钉耙猫 | mir2-rake_cat.glb | 19,690 | 2048² | 65 | 1.15 / 0.9822 = 1.171 | |
| 4 | scarecrow | 稻草人 | mir2-scarecrow.glb | 19,366 | 15 PNG（64²–1024²） | 65 | 1.45 / 0.9773 = 1.484 | DoubleSide 原材质 |
| 5 | deer | 鹿 | mir2-deer.glb | 19,980 | 4096²→LOD 1024 | 65 biped | 1.25 / 0.9803 = 1.275 | 站姿（不写骨） |
| 6 | chicken | 鸡 | mir2-chicken.glb | 19,848 | 4096²→LOD 1024 | 65 biped | 0.62 / 0.8126 = 0.763 | |
| 7 | azure_wolf | 苍狼 | mir2-azure_wolf.glb | 29,906 | 4096²→LOD 1024 | 65 biped | 1.10 / 0.5807 = 1.894 | 原高 0.58 四足 |
| 8 | fluffy_rabbit | 柔毛兔 | mir2-fluffy_rabbit.glb | 19,464 | 2048² | 65 biped | 0.82 / 0.9813 = 0.836 | 毛球不是兔人 |
| 9 | rabbit_boss | 兔子BOSS | mir2-rabbit_boss.glb | 29,750 | 4096²→LOD 1024 | 78 自定义 | 1.85 / 0.9810 = 1.886 | **非 mixamorig** |
| 10 | rabbit_boss2 | 兔子BOSS2 | mir2-rabbit_boss2.glb | 29,486 | 4096²→LOD 1024 | 78 自定义 | 1.95 / 0.9814 = 1.987 | **非 mixamorig** |
| 11 | new_warrior | 新战士 | mir2-new_warrior.glb | 29,176 | 4096²→LOD 1024 | 65 | 1.48 / 0.9798 = 1.511 | 可选主角/NPC |
| 12 | new_warrior3 | 新战士3 | mir2-new_warrior3.glb | 49,706 | 4096²→LOD 1024 | 65 | 1.50 / 0.9810 = 1.529 | 最重网格（单只 ~50k 三角） |
| 13 | medieval_knight | 中世纪骑士 | mir2-medieval_knight.glb | 19,156 | 16 PNG | 65 | 1.48 / 0.9803 = 1.510 | 16 分件 16 材质 |
| 14 | greatsword | 大剑 | mir2-greatsword.glb | 19,006 | 2048² | 65（Tripo 给武器也套 biped） | 1.55 / 0.9808 = 1.580 | 摆件，不写骨 |
| 15 | dwarf_sword | 矮人配剑 | mir2-dwarf_sword.glb | 19,900 | 4096²→LOD 1024 | 静态无骨 | 1.35 / 0.9809 = 1.376 | 无 skin |
| 16 | dwarf_sword1 | 矮人配剑1 | mir2-dwarf_sword1.glb | 19,778 | 4096² ×3（baseColor JPEG + ORM JPEG + normalGL PNG） | 静态无骨 | 1.35 / 0.9811 = 1.376 | 15.6 MB PBR 三贴图，默认暂缓 |

## 与 v2 程序化原型同时在线的意义

- 每只实际 import 都是官方 `GLTFLoader`（`vendor/loaders/GLTFLoader.js`）→ `SkeletonUtils.clone`；材质统一为 `MeshToonMaterial` + 三阶 `gradientMap`，**保留**贴图（sRGB）、`DoubleSide`、哑光。
- 光：与主场景同一个 `scene`、同一套主光/半球光/`NoToneMapping/sRGB`；构图层（环境压层）与深度剪影描边同样作用于 Tripo 模型。
- 首次实测（无 HUD，1440×900，Chrome headless Intel UHD D3D11）：16 只全加载后 **187 draw calls / 827,016 三角面 / 21 shader program**；mean V=0.562、P95=0.812、V≥0.9=1.58%；回退 v1 后恢复。
- 程序化包装待机：bob ±0.015–0.022、sway ±0.015–0.045 rad、rate 1.1–3.0 Hz；头/身/四肢 **rest pose 不动**（所有 GLB `animations=[]`）。

## 派生 LOD（仅写到 lod/，不改 GLB）

`assets/models/tripo/lod/<id>_base1024.jpg`：9 张 4096² 单贴图经 LANCZOS 缩到 1024²（各约 138–325 KB，共 1.88 MB）。加载时以派生 LOD 上传 GPU，并把 4096² ImageBitmap `close()`；详 `lod/lod_manifest.json`、脚本 `scripts/art-study/build_tripo_lod.py`（主库 docs/art-study 路径同）。`dwarf_sword1` 3 张 4096² 默认不上传。

## 文件

- `assets/models/tripo/catalog.js` — 16 条资产目录（id/文件/标签/高/scale/yaw/待机/备注）
- `assets/models/tripo/glbLoad.js` — GLTFLoader 只加载一次 + SkeletonUtils 克隆 + Toon 化 + LOD 切换
- `assets/models/tripo/tripoStage.js` + `tripoStage.css` — 舞台陈列、UI 面板、标签、WASD 主角、相机取景
- `assets/models/tripo/vendor/` — Three r188 ES 模块 + 官方 GLTFLoader/BufferGeometryUtils/SkeletonUtils/math
- `assets/models/tripo/mir2-*.glb` ×16 + `models_manifest.json` — 源文件字节原样
- `assets/models/tripo/lod/` — 9 张 1024² 派生贴图 + lod_manifest.json
