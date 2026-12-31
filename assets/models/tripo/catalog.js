// Pixel Anime 3D · Tripo 资产目录（手写零构建 ES 模块；不依赖主站打包）
// 每条对应 source 目录 deliverables/tripo3d 的一个标准 GLB，均按字节原样复制到 assets/models/tripo/
// scale / yawOffsetDeg 由三视图探针 + 在主场景中实际摆放后校准；可逐条调整。
export const MODEL_BASE = './assets/models/tripo/';
export const CATALOG = {
  // ── 主角组：可操控主角由 new_hero04 担任（若加载失败会回退 v1 程序化主角）；其余作为可选主角皮肤 ──
  new_hero04: {
    id: 'new_hero04', file: 'mir2-new_hero04.glb', label: '新主角04', labelEn: 'new hero 04', group: 'hero',
    state: 'ready', targetHeight: 1.55, yawOffsetDeg: 0, rig: 'biped65', idle: { bob: 0.015, sway: 0.03, rate: 1.6 },
    tags: ['主角', 'hero', 'player'], note: 'Tripo 自动绑定（mixamorig 65 关节，0 动画片段）',
  },
  new_warrior: {
    id: 'new_warrior', file: 'mir2-new_warrior.glb', label: '新战士', labelEn: 'new warrior', group: 'npcdemo',
    state: 'ready', targetHeight: 1.48, yawOffsetDeg: 0, rig: 'biped65', idle: { bob: 0.015, sway: 0.025, rate: 1.5 },
    tags: ['战士', 'warrior'], note: '可作为玩家/守卫备选；0 动画片段',
  },
  new_warrior3: {
    id: 'new_warrior3', file: 'mir2-new_warrior3.glb', label: '新战士3', labelEn: 'new warrior 3', group: 'npcdemo',
    state: 'ready', targetHeight: 1.5, yawOffsetDeg: 0, rig: 'biped65', idle: { bob: 0.014, sway: 0.02, rate: 1.4 },
    tags: ['战士', '重甲'], note: '49706 三角（较贵，演示区 1 只）；0 动画片段',
  },
  medieval_knight: {
    id: 'medieval_knight', file: 'mir2-medieval_knight.glb', label: '中世纪骑士', labelEn: 'medieval knight', group: 'npcdemo',
    state: 'ready', targetHeight: 1.48, yawOffsetDeg: 0, rig: 'biped65', idle: { bob: 0.012, sway: 0.02, rate: 1.4 },
    tags: ['骑士', '重甲'], note: '16 分件 16 PNG 贴图（唯一多分件角色）',
  },
  // ── 人形怪 ──
  half_orc: {
    id: 'half_orc', file: 'mir2-half_orc.glb', label: '半兽人', labelEn: 'half-orc', group: 'enemy',
    state: 'ready', targetHeight: 1.5, yawOffsetDeg: 0, rig: 'biped65', idle: { bob: 0.018, sway: 0.03, rate: 1.4 },
    tags: ['怪物', '半兽人'], ai: 'slow',
  },
  rake_cat: {
    id: 'rake_cat', file: 'mir2-rake_cat.glb', label: '钉耙猫', labelEn: 'rake cat', group: 'enemy',
    state: 'ready', targetHeight: 1.15, yawOffsetDeg: 0, rig: 'biped65', idle: { bob: 0.014, sway: 0.028, rate: 2.2 },
    tags: ['怪物', '猫人'], ai: 'fast',
  },
  scarecrow: {
    id: 'scarecrow', file: 'mir2-scarecrow.glb', label: '稻草人', labelEn: 'scarecrow', group: 'enemy',
    state: 'ready', targetHeight: 1.45, yawOffsetDeg: 0, rig: 'biped65', idle: { bob: 0.018, sway: 0.045, rate: 1.2 },
    tags: ['怪物', '稻草人'], ai: 'still',
  },
  chicken: {
    id: 'chicken', file: 'mir2-chicken.glb', label: '鸡', labelEn: 'chicken', group: 'enemy',
    state: 'ready', targetHeight: 0.62, yawOffsetDeg: 0, rig: 'biped65', idle: { bob: 0.012, sway: 0.02, rate: 3.0 }, ai: 'peck',
    tags: ['动物', '鸡'], note: 'Tripo 把禽类绑成 biped（不可直接套人形步态），代码仅做包装节点待机',
  },
  deer: {
    id: 'deer', file: 'mir2-deer.glb', label: '鹿', labelEn: 'deer', group: 'enemy',
    state: 'ready', targetHeight: 1.25, yawOffsetDeg: 0, rig: 'biped65', idle: { bob: 0.01, sway: 0.015, rate: 1.5 }, ai: 'nod',
    tags: ['动物', '鹿'], note: 'Tripo 把四足绑成 biped；仅包装节点待机',
  },
  azure_wolf: {
    id: 'azure_wolf', file: 'mir2-azure_wolf.glb', label: '苍狼', labelEn: 'azure wolf', group: 'enemy',
    state: 'ready', targetHeight: 1.1, yawOffsetDeg: 0, rig: 'biped65', idle: { bob: 0.012, sway: 0.03, rate: 1.8 }, ai: 'slow',
    tags: ['动物', '狼'], note: '四足体（原高 0.58）；biped 绑定不做骨旋转',
  },
  fluffy_rabbit: {
    id: 'fluffy_rabbit', file: 'mir2-fluffy_rabbit.glb', label: '柔毛兔', labelEn: 'fluffy rabbit', group: 'enemy',
    state: 'ready', targetHeight: 0.82, yawOffsetDeg: 0, rig: 'biped65', idle: { bob: 0.02, sway: 0.025, rate: 2.6 }, ai: 'hop',
    tags: ['动物', '兔'], note: '圆毛球造型（非兔人）；biped 绑定仅包装待机',
  },
  rabbit_boss: {
    id: 'rabbit_boss', file: 'mir2-rabbit_boss.glb', label: '兔子BOSS', labelEn: 'rabbit boss', group: 'enemy',
    state: 'ready', targetHeight: 1.85, yawOffsetDeg: 0, rig: 'boss78', idle: { bob: 0.02, sway: 0.022, rate: 1.2 }, ai: 'slow',
    tags: ['Boss', '兔'], note: '78 关节（自定义命名 BoneRoot/Hip/…，非 mixamorig），代码不去写骨只做包装',
  },
  rabbit_boss2: {
    id: 'rabbit_boss2', file: 'mir2-rabbit_boss2.glb', label: '兔子BOSS2', labelEn: 'rabbit boss 2', group: 'enemy',
    state: 'ready', targetHeight: 1.95, yawOffsetDeg: 0, rig: 'boss78', idle: { bob: 0.022, sway: 0.024, rate: 1.1 }, ai: 'slow',
    tags: ['Boss', '肌肉兔'], note: '78 关节自定义命名；包装节点待机',
  },
  // ── 武器道具（武器架区，旋转展示）──
  greatsword: {
    id: 'greatsword', file: 'mir2-greatsword.glb', label: '大剑', labelEn: 'greatsword', group: 'weapon',
    state: 'ready', targetHeight: 1.55, yawOffsetDeg: 0, rig: 'biped65',
    tags: ['武器', '大剑'], note: 'Tripo 给武器也套了 biped 绑定，保持静止摆件姿态，不做骨旋转',
  },
  dwarf_sword: {
    id: 'dwarf_sword', file: 'mir2-dwarf_sword.glb', label: '矮人配剑', labelEn: 'dwarf sword', group: 'weapon',
    state: 'ready', targetHeight: 1.35, yawOffsetDeg: 0, rig: 'static',
    tags: ['武器', '矮人配剑'], note: '静态道具（无 skin/骨骼），单张 4096² JPEG',
  },
  dwarf_sword1: {
    id: 'dwarf_sword1', file: 'mir2-dwarf_sword1.glb', label: '矮人配剑1', labelEn: 'dwarf sword 1', group: 'weapon',
    state: 'ready', targetHeight: 1.35, yawOffsetDeg: 0, rig: 'static',
    tags: ['武器', '矮人配剑'],
    note: '唯一带 PBR 三贴图的源（baseColor 4096 JPEG + metallicRoughness(ORM) JPEG + normalGL PNG，共 15.6 MB）→ 在浏览器里首次解码/上传价格最高，故默认先不自动加载（state=deferred）；点“加载”按钮即可上架展示',
  },
};
export const ORDER = ['new_hero04','half_orc','rake_cat','scarecrow','deer','chicken','azure_wolf','fluffy_rabbit','rabbit_boss','rabbit_boss2','new_warrior','new_warrior3','medieval_knight','greatsword','dwarf_sword','dwarf_sword1'];
export const GROUP_NAMES = { hero: '主角（可操控）', npcdemo: '人形 · 可选主角/NPC', enemy: '敌人 / 动物', weapon: '武器（装备摆件）' };
