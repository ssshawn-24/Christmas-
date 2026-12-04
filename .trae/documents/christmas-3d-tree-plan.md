# 圣诞互动 3D 圣诞树网站 — 实施计划

## 1. 摘要

在空的 `/workspace` 中从零搭建一个 Next.js（App Router）网站：核心是一个用 Three.js 实现的**可互动 3D 圣诞树**场景（夜空、飘雪、彩灯、树顶星、树下礼物），配合 HTML 覆盖层 UI（标题、祝福卡片、礼物面板）。用户可以拖拽旋转、点击彩灯点亮并弹出祝福语、点击礼物盒开盖并查看礼物内容。视觉要求「动效拉满、精细」，整体风格为**经典红绿**（墨绿 + 圣诞红 + 金色，暖光），具体色值见第 3.1 节。

已确认的需求（用户答复）：
- 用途：一个可互动的、动效拉满的、浪漫的圣诞树，带祝福和礼物，视觉与交互都要好
- 视觉风格：**经典红绿**（墨绿 + 圣诞红 + 金色，暖光）——不采用粉紫/极光等风格
- 技术栈：**Next.js**
- 树的表现：**3D WebGL（Three.js）**
- 背景音乐：**不需要**
- 内容管理：**集中写在一个配置文件里**
- 第一轮「效果功能」多选未选 → 倒计时等额外功能不纳入范围（见第 8 节）

## 2. 当前状态分析

- `/workspace` 只有 `README.md`（内容为一行 `# Christmas-`），无 `package.json`、无 `src/`、无 `.uploads/`。
- 是 git 仓库（`main`、`trae/agent-1eiegy` 分支，仅一个 `Initial commit`），工作区干净。
- 环境：Node `v24.1.0`、npm `11.4.2`，registry 为 `https://registry.npmmirror.com`（可访问）。
- 结论：**绿地项目**，全部文件新建；`README.md` 保留不动（不在本次范围）。

## 3. 技术决策

| 项 | 决定 | 理由 |
|---|---|---|
| 框架 | `next@16.5.0`（App Router，`src/` 目录） | 用户指定 Next.js；要求 Node >= 20.9，当前 24 满足 |
| React | `react@19.3.1` / `react-dom@19.3.1` | Next 16 peer 依赖允许 `^19.0.0` |
| 3D | `three@0.187.0` + `@types/three@0.187.0`，**直接用命令式 Three.js**（不用 @react-three/fiber） | 规避 R3F 与 React 19 / Next 16 的 reconciler 版本耦合风险；场景是单一画布 + 自建动画循环，命令式更直接 |
| 后处理 | `three/addons/postprocessing`（EffectComposer + RenderPass + UnrealBloomPass + OutputPass） | 暖光辉光让彩灯/星星有真实发光感，是「精细」观感的关键；随 three 包提供，无额外依赖 |
| 视觉风格 | **经典红绿**：墨绿夜空 + 深绿树冠 + 圣诞红/金色点缀 + 暖光；配色集中定义在 `src/content/christmas.ts` 的 `palette` | 用户指定；全部色值见 3.1 |
| 样式 | **手写 CSS**（`globals.css` + CSS 变量），不引入 Tailwind | 覆盖层 UI 元素少（约 6 个），手写 CSS 可控且少两个构建依赖 |
| TypeScript | `typescript@^5.9.3`（**不**用 latest 7.0.2） | TS 7 为原生移植版，`next build` 的类型检查依赖 TS JS API，兼容性未知；5.9 是稳妥版本 |
| 类型包 | `@types/react@^19.3.3`、`@types/react-dom@^19.3.0`、`@types/node@^24`（24 不存在则用 latest） | 与运行时版本对齐 |
| Lint | 不装 ESLint | 未要求；Next 16 的 `next build` 不再默认跑 lint，减少依赖 |
| 字体 | 系统字体栈（衬线中文优先），**不**用 `next/font/google` | 构建期需访问 Google，镜像环境下有失败风险 |
| 动画 | 场景内自写缓动（基于 rAF 循环），不引入 GSAP / framer-motion | 避免为几十行动画增加依赖 |
| 渲染 | `WebGLRenderer` + `ACESFilmicToneMapping` + sRGB 输出；DPR 上限 2（移动端 1.5） | 辉光 + 电影感色调；限制像素比保证帧率 |

### 3.1 视觉规范（经典红绿，色值直接使用，不要另行发挥）

| 用途 | 色值 |
|---|---|
| 夜空（顶部 → 地平线） | `#04110c` → `#0c2a20`，地平线处再叠一圈很淡的暖色辉光 `#3a2612` |
| 树冠 | 主色 `#0f5132`（墨绿），暗部 `#0a3a24`，层缘积雪 `#e8f2ee` |
| 树干 | `#4a2c17` |
| 圣诞红 | 主红 `#c8102e`，暗红 `#8f0b20` |
| 金色 | 亮金 `#f5c542`，暗金 `#b8860b` |
| 暖白 | `#fff3d6` |
| 彩灯四色（循环使用） | 红 `#ff3b30`、金 `#ffd166`、暖白 `#fff3d6`、亮绿 `#3ddc84` |
| 装饰球 | 圣诞红 `#c8102e`、亮金 `#f5c542`、暖白 `#fff3d6`（约 5:3:2） |
| 雪 | `#f4f8fb` |
| 礼物盒默认组合 | 红盒金丝带、绿盒红丝带、白盒红丝带、金盒红丝带（颜色在配置里可改） |
| UI 卡片 | 底 `rgba(6, 28, 20, 0.55)` + `backdrop-filter: blur(14px)` + 描边 `rgba(245, 197, 66, 0.35)` |
| UI 主按钮 | 圣诞红 `#c8102e`（hover `#e0213f`），文字暖白；次按钮为透明底 + 金色描边 |
| UI 标题 | 金色渐变文字 `#fff3d6 → #f5c542`；正文 `#f7f1e3` |

风格约束：整体偏暗、偏暖，靠彩灯与树顶星的暖色辉光提亮；不使用粉、紫、青蓝等冷调霓虹色；不加极光色带；雪花保持中性白。

## 4. 目录结构（全部新建）

```
/workspace
├── package.json
├── tsconfig.json
├── next.config.ts
├── .gitignore
└── src/
    ├── app/
    │   ├── layout.tsx              # 根布局：lang="zh-CN"、metadata、深色背景
    │   ├── page.tsx                # 服务端组件：读配置 → 渲染 <ChristmasExperience />
    │   └── globals.css             # CSS 变量、玻璃拟态卡片、淡入动效、reduced-motion
    ├── content/
    │   └── christmas.ts            # 唯一内容源：文案、祝福语、礼物、配色 + 类型
    └── components/
        ├── ChristmasExperience.tsx # 客户端总容器：UI 状态 + 组装场景与 UI
        ├── scene/
        │   ├── ChristmasTreeCanvas.tsx # 挂载/卸载 three 画布的客户端组件
        │   ├── ChristmasScene.ts       # 场景编排：渲染循环、相机、拾取、对外 API
        │   ├── buildTree.ts            # 树冠、树干、彩灯、树顶星
        │   ├── buildGifts.ts           # 礼物盒（含盒盖枢轴）、开盖动画、光柱
        │   └── buildAtmosphere.ts      # 渐变夜空、星空、飘雪、雪地
        └── ui/
            ├── Hud.tsx             # 标题、提示、底部按钮栏
            ├── BlessingCard.tsx    # 祝福卡片弹层
            ├── GiftPanel.tsx       # 礼物列表面板 + 礼物详情卡片
            └── FallbackTree.tsx    # WebGL 不可用时的静态降级视图
```

## 5. 实施步骤

### 步骤 1 — 脚手架与依赖

新建 `package.json`（`dev`/`build`/`start` 脚本，依赖与版本见第 3 节）、`tsconfig.json`（strict、`moduleResolution: "bundler"`、`jsx: "preserve"`、`paths: { "@/*": ["./src/*"] }`、`plugins: [{ "name": "next" }]`）、`next.config.ts`（`reactStrictMode: true`）、`.gitignore`（`node_modules/`、`.next/`、`next-env.d.ts`、`*.tsbuildinfo`、`.env*.local`）。

不要用 `create-next-app`：目录非空（含 `README.md`）会被判为冲突而失败，且会带入不需要的 ESLint/Tailwind 配置。

安装后立刻确认 three 的 addon 路径存在（若 `three/addons/...` 解析失败，改用 `three/examples/jsm/...`）：
`node_modules/three/examples/jsm/controls/OrbitControls.js`、`postprocessing/{EffectComposer,RenderPass,UnrealBloomPass,OutputPass}.js`。
`@types/three@0.187.0` 的 exports 已包含 `./addons/*`，类型可直接解析。

### 步骤 2 — 内容配置 `src/content/christmas.ts`

导出类型与一份默认内容：

```ts
export type Blessing = { id: string; text: string; from?: string }
export type Gift = {
  id: string; name: string; message: string
  box: string; ribbon: string   // 颜色 hex
}
export type ChristmasContent = {
  title: string; subtitle: string; hint: string
  recipient?: string; sender?: string
  blessings: Blessing[]          // 建议 8–12 条
  gifts: Gift[]                  // 3D 场景中每个礼物对应一项，建议 4–6 个（上限 8）
  palette: { nightTop: string; nightBottom: string; horizonGlow: string;
             tree: string; treeDark: string; trunk: string; snow: string;
             crimson: string; crimsonDark: string; gold: string; goldDark: string;
             warmWhite: string; ornamentColors: string[];
             lightColors: string[] }   // 色值全部取自 3.1 节
}
export const christmasContent: ChristmasContent = { /* 中文文案 */ }
```

所有 UI 文案、祝福语、礼物名与祝福、配色只从这里读取；后续换内容只改这一个文件。默认礼物配色按 3.1 的四种组合循环（红盒金丝带、绿盒红丝带、白盒红丝带、金盒红丝带）。

### 步骤 3 — 3D 场景

**`buildAtmosphere.ts`**
- 夜空：`SphereGeometry` + `BackSide` + `ShaderMaterial`，竖直方向从地平线 `nightBottom`（`#0c2a20`）渐变到天顶 `nightTop`（`#04110c`），在地平线附近叠一圈很淡的暖色辉光 `horizonGlow`（`#3a2612`，强度随高度衰减，静态不流动），`depthWrite: false`。**不做极光色带**。
- 星空：远处 `Points`（约 600），暖白色，固定位置，各自闪烁相位。
- 飘雪：`Points`（桌面 3000 / 移动 1200）+ 自定义 `ShaderMaterial`；下落循环在**顶点着色器**里用 `uTime` + 每粒子 `aSpeed/aSeed/aSize` 做 `mod` 循环，不在 CPU 更新；片元用 `gl_PointCoord` 画柔边圆点，粒子颜色固定为中性白 `#f4f8fb`；近处粒子更大更亮（景深感）。`uPixelRatio` 保证不同 DPR 下大小一致。
- 雪地：`CircleGeometry` 圆盘，顶点做轻微起伏，颜色 `#f4f8fb`，接收树的暖光后边缘自然偏暖。

**`buildTree.ts`**
- 树冠：5 层 `ConeGeometry`（半径、高度自下而上递减，`radialSegments` 20–24，`flatShading: true`），对顶点做小幅噪声扰动让轮廓不呆板；材质 `MeshStandardMaterial`，主色 `#0f5132`、层内侧偏暗 `#0a3a24`；层间露出下层边缘形成层次；边缘顶点混一点积雪白 `#e8f2ee`（用 `vertexColors`）。
- 树干：`CylinderGeometry`，`#4a2c17`。
- 彩灯：沿螺旋线（自下而上，绕树约 5 圈）均匀分布 N 个（桌面 140 / 移动 80）`InstancedMesh` 小球（半径 ~0.055）；颜色从 `palette.lightColors`（红 `#ff3b30`、金 `#ffd166`、暖白 `#fff3d6`、亮绿 `#3ddc84`）循环取；每个灯记录 `phase`、`lit` 状态与基准色。
  - 未点亮：颜色压到 8% 亮度；点亮：颜色乘以 >1 的 HDR 系数（配合 bloom 产生暖色辉光）。
  - 每帧按 `sin(uTime * speed + phase)` 做呼吸闪烁；悬停的灯额外放大 1.8 倍。
- 装饰球：树冠表面再撒一层 `InstancedMesh` 小球，圣诞红 `#c8102e`、亮金 `#f5c542`、暖白 `#fff3d6` 按约 5:3:2 随机，略带金属感（`metalness` 0.6 / `roughness` 0.35），静态，仅提供质感。
- 树顶星：五角星 `Shape` → `ExtrudeGeometry`，亮金 `#f5c542` 自发光 + `PointLight`（暖色 `#ffd9a0`，照亮树冠上部和周围），缓慢自转并轻微上下浮动；点亮时有一圈向外迸发的金色星芒粒子。

**`buildGifts.ts`**
- 每个礼物一个 `Group`：盒体 `BoxGeometry` + 十字两条丝带 `BoxGeometry` + 盒盖 `Group`（枢轴放在盒子后上边缘，便于绕 X 轴翻开）。
- 位置在树周围雪地上呈扇形分布，各自尺寸/朝向取自配置；盒体与丝带颜色用配置的 `box`/`ribbon`（默认红盒金丝带、绿盒红丝带、白盒红丝带、金盒红丝带四种循环），丝带加一点金属感。
- 开盖动画：盒盖绕枢轴转到约 -110°（自写 easeOutBack），盒内升起一束暖金色光柱（`CylinderGeometry` 开口圆台 + `AdditiveBlending` 透明材质，颜色 `#ffd9a0`，高度渐显）+ 向上飘的金色粒子；再次点击可合上（状态可逆）。
- 打开过的礼物盒体保持轻微暖色发光，便于 UI 标记「已拆」。

**`ChristmasScene.ts`**（核心编排，纯 class，无 React 依赖）
- 构造：创建 `WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })`、`PerspectiveCamera(45, aspect, 0.1, 200)`、场景、`OrbitControls`（`enableDamping`、`autoRotate`、`autoRotateSpeed ≈ 0.5`、`enablePan: false`、限制 `minDistance/maxDistance` 与 `minPolarAngle/maxPolarAngle` 防止穿地）、`EffectComposer`（RenderPass → UnrealBloomPass(strength≈0.9, radius≈0.6, threshold≈0.8) → OutputPass）。
- 灯光：`HemisphereLight`（天空色偏暗绿 `#1b3a2e`、地面色偏暖 `#2a1c10`，低强度）+ 树顶星暖色 `PointLight` + 树中部一盏暖色 `PointLight`，整体偏暗以突出彩灯与树顶星的暖色辉光；不使用冷蓝/紫色补光。
- 动画循环：`requestAnimationFrame`，用 `clock.getDelta()`（限制最大 dt 防止切后台回来跳变），更新 `uTime`、彩灯闪烁、星星旋转、礼物动画、controls；`ResizeObserver` 响应容器尺寸；`document.visibilitychange` 隐藏时暂停。
- 拾取：`Raycaster`；`pointermove` 节流到每帧一次，检测彩灯 `InstancedMesh`（取 `instanceId`）与礼物组；命中则改 `canvas.style.cursor = 'pointer'` 并做悬停放大。
- 点击判定：`pointerdown` 记录坐标与时间，`pointerup` 时位移 < 6px 且时长 < 400ms 才算点击（避免拖拽旋转误触发）。
- 开场序列：整体从暗到亮，彩灯沿螺旋自下而上依次点亮（约 2.5s），随后树顶星亮起并迸发星芒，触发 `onReady`。
- 对外 API（供 React 调用）：
  - 回调：`onReady()`、`onLightClick(index)`、`onGiftClick(giftId, opened)`、`onWebGLUnavailable()`、`onHoverChange(kind | null)`
  - 方法：`lightUp(animated)`、`openGift(id)`、`closeGift(id)`、`resetGifts()`、`setAutoRotate(bool)`、`dispose()`
- `dispose()`：取消 rAF、移除事件与 observer、断开 controls、`composer.dispose()`、遍历场景 `geometry/material/texture` 释放、`renderer.dispose()`、移除 canvas。必须完整，因为 `reactStrictMode` 下开发环境会挂载两次。

**`ChristmasTreeCanvas.tsx`**
- `'use client'`；`useRef` 持容器 div，`useEffect` 里创建 `ChristmasScene`、卸载时 `dispose()`；创建前用 try/catch（及 `WebGLRenderingContext` 探测）判断 WebGL 是否可用，不可用则调用 `onWebGLUnavailable()`；把 `prefers-reduced-motion` 传给场景（关闭自动环绕与闪烁幅度）。

### 步骤 4 — 覆盖层 UI

**`ChristmasExperience.tsx`**（`'use client'`，唯一持有 UI 状态）
- 状态：`stage: 'loading' | 'ready' | 'fallback'`、`activeBlessing: Blessing | null`、`activeGift: Gift | null`、`openedGiftIds: string[]`、`lightsLit: boolean`。
- 通过 `useRef` 保存场景实例；用 `useCallback` 稳定回调避免重建场景；`onLightClick` 按顺序取下一条祝福（`blessings[nextIndex % length]`，保证每次点击都不重复直到轮完）。
- 组合：`<ChristmasTreeCanvas>` + `<Hud>` + `<BlessingCard>` + `<GiftPanel>`；`stage === 'fallback'` 时渲染 `<FallbackTree>`（CSS 圣诞树 + 完整祝福/礼物列表，保证内容可读）。

**`Hud.tsx`**
- 顶部：标题（衬线、金色渐变文字 `#fff3d6 → #f5c542`）、副标题、可选 `To: {recipient}`；标题下方一条细的红金装饰线（1px 金色渐变 + 中间一颗小红点）。
- 底部按钮栏（内联 SVG 图标，不用 emoji）：主按钮「点亮圣诞树 / 熄灯」用圣诞红 `#c8102e` 实底，次按钮「随机祝福」「礼物（已拆 n/总数）」用透明底 + 金色描边；下方一行操作提示 `hint`（拖动旋转 · 滚轮缩放 · 点击彩灯与礼物）。
- 加载阶段显示深绿淡入遮罩，`stage === 'ready'` 后淡出。
- 移动端：按钮栏换行、字号缩小，适配 375px 宽度。

**`BlessingCard.tsx`**
- 深绿玻璃拟态卡片（底 `rgba(6, 28, 20, 0.55)` + `backdrop-filter: blur(14px)` + 金色细描边），从下方淡入上浮；显示祝福正文（暖白 `#f7f1e3`）与金色 `from` 落款；「下一条」为圣诞红按钮，关闭按钮为金色描边；`role="dialog"`、`aria-label`，支持 `Esc` 关闭。

**`GiftPanel.tsx`**
- 深绿玻璃面板列出全部礼物（名称 + 金色「已拆」标记），点击某项 → 调用场景 `openGift(id)` 并展示礼物详情卡片（名称 + `message`）。
- 礼物详情卡片同样支持关闭与 `Esc`；移动端为底部全宽面板。

**`FallbackTree.tsx`**
- 纯 CSS/SVG 的分层墨绿圣诞树（红色装饰球 + 金色树顶星 + 白色积雪边）+ CSS 飘雪，列出所有祝福语与礼物内容；配色与 3D 场景保持一致。

### 步骤 5 — 页面与全局样式

- `layout.tsx`：`lang="zh-CN"`，`metadata`（title/description 取自配置），`body` 使用深色背景避免白闪。
- `page.tsx`：服务端组件，读取 `christmasContent` 传给 `<ChristmasExperience content={...} />`。
- `globals.css`：CSS 变量（墨绿夜空、圣诞红、金色、暖白、卡片底，色值取自 3.1）、字体栈、按钮与卡片的深绿玻璃拟态样式、`@keyframes` 淡入/上浮/光晕呼吸、`:focus-visible` 金色轮廓、`@media (prefers-reduced-motion: reduce)` 关闭 CSS 动画、`canvas` 铺满容器且 `touch-action: none`（保证触摸旋转可用）。

## 6. 场景与 UI 的接口约定（实现时严格遵守）

- 场景只通过 `ChristmasScene` 的回调把「发生了什么」告诉 React，自己不改 React 状态；React 只通过场景方法驱动 3D 变化。
- 礼物 id 与配置 `gifts[].id` 一一对应；`openedGiftIds` 由 React 维护，场景只负责按 id 播放动画。
- 彩灯数量与祝福语数量解耦：彩灯数量由性能档位决定，祝福语按点击顺序循环。

## 7. 验证步骤

1. `npm install` 成功，且第 1 步列出的 three addon 文件存在。
2. `npx tsc --noEmit` 无类型错误。
3. `npm run build` 成功（App Router 生产构建）。
4. `npm run start`（或 `dev`）后 `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000` 返回 200，页面 HTML 含配置中的标题文案。
5. 用 browser_use 子代理在浏览器中打开 `http://localhost:3000` 验证并截图：
   - 圣诞树、飘雪、彩灯辉光可见，无控制台报错；
   - 配色符合 3.1 的经典红绿（墨绿 + 圣诞红 + 金色暖光），画面中没有粉、紫、极光色；
   - 拖拽可旋转视角；
   - 点击彩灯弹出祝福卡片且文案来自配置；
   - 点击礼物盒开盖并显示礼物详情；
   - 底部按钮（点亮/随机祝福/礼物面板）可用。
6. 375×812 视口下布局不溢出、按钮可点。
7. 临时禁用 WebGL（如以 `--disable-gpu` 启动无头浏览器或强制走 fallback 分支）确认降级视图可读、祝福与礼物内容完整。
8. 修复验证中发现的问题；全部通过后交付。

## 8. 假设与不做的事

**假设**
- 视觉风格固定为经典红绿，色值以 3.1 节为准；后续若要换风格，只需改 `palette` 与 3.1 色值。
- 文案为中文（用户用中文交流）；`sender/recipient` 可选，默认内容不写具体人名。
- 面向现代浏览器（Chrome / Safari / Firefox / 移动端）；WebGL 不可用时走降级视图。
- 内容为静态配置，无后端、无数据库、无用户输入持久化。

**本次不做（可后续再加）**
- 背景音乐 / 音效（用户明确不需要）
- 圣诞倒计时（第一轮多选未选）
- URL 参数定制祝福、页面内编辑、本地存储
- 部署上线（未要求；`npm run build` 通过后可随时部署）
- 修改 `README.md`、引入 ESLint / Tailwind / 测试框架
