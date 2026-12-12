# AFTER // NEON 体验优化记录（2026-12-11）

按 8 项清单执行，分阶段提交。每条都写了**改了什么、为什么、怎么验证**。

- 基线备份：`backups/cyberpunk-blog-src-20261211.zip`（仓库无 git，这份是唯一回滚点）
- 校验：`npx astro check` → **0 errors**；`npx astro build` → 通过
- 断点验证：375 / 390 / 768 / 1024 / 1280 / 1440 / 1920，全部 `scrollWidth == 视口宽`（无横向溢出）

---

## 1. Gallery 1280px 布局

**现象**：卡片被压到约 150px，标题 `line-clamp-1` 裁切，「3 张照片」角标压住标题与地点文字。

**根因（实测）**：`#main-grid` 在 xl 是 `17.5rem + 1fr + 17.5rem` 三列，内容列只剩约 480px；相册网格却是硬编码 `lg:grid-cols-3`，三列各约 150px。卡片信息全部绝对定位压在图上，高度不够就互相重叠。

**改动**

| 文件 | 内容 |
|---|---|
| `src/pages/gallery/index.astro` | 外层加 `.gallery-page`；网格 `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3` → `.gallery-grid`；卡片区 padding 改 `px-4 sm:px-6 lg:px-9` |
| `src/styles/gallery.css` | 新增 `.gallery-grid { grid-template-columns: repeat(auto-fill, minmax(min(260px,100%),1fr)) }`；相册页 ≥1280 取消第三列、隐藏 `#right-sidebar`、`#content-wrapper` 留 10.5rem 右侧安全带；相册页桌宠缩到 132px |
| `src/components/pages/gallery/AlbumCard.astro` | 重构：图片固定 4:3，信息块移到图片下方**正常文档流**；标题 `line-clamp-2` + `break-words`；地点 `truncate`；标签改主题色胶囊 |

**验证**（CDP 实测卡片宽）

```
375 → 331   390 → 346   768 → 394   1024 → 303
1280 → 296  1440 → 369  1920 → 287
```

全部 ≥ 260px，且 7 个断点均无横向溢出。

---

## 2. 星轨沙盒移动端

**改动**

| 文件 | 内容 |
|---|---|
| `public/aether-app/index.html` | ① 提示条拆成 `.hint-mouse` / `.hint-touch`，`@media (pointer:coarse)` 切换；② 预设栏 ≤1180 改单行横向滚动（隐藏滚动条、`-webkit-overflow-scrolling:touch`）；③ 新增 `#dock-toggle`，≤900px 可折叠工具面板，折叠状态存 `localStorage`，小屏默认折叠；④ 提示条 8 秒后自动淡出；⑤ `prefers-reduced-motion` 关闭脉冲动画 |
| `src/pages/aether.astro` | 移动端画布 `height: min(78dvh, 720px)`、`min-height: 380px`；操作按钮改为等宽并排；说明卡片单列 |

**验证**：375px 触屏模拟下提示文案变为「轻点唤醒宇宙交响 · 单指拖拽发射星体 · 切到星尘画笔后拖拽播撒星尘」；预设栏单行可横滑；工具面板折叠成一个小胶囊按钮，星空可视区显著变大。

---

## 3. 全局悬浮组件避让

**改动**

| 文件 | 内容 |
|---|---|
| `src/components/features/GeminiPet.astro` | ≤1024 缩到 124px、抬高到 `bottom: 84px`；≤480 缩到 104px、气泡限宽；**滚动时淡出**（停止滚动 700ms 恢复）；新增 `body.reading-immersive` 收起规则 |
| `src/components/features/WelcomeToast.astro` | 桌面抬到 `bottom: 11.75rem`（避开桌宠与悬浮按钮）；≤1024 改左右留边 + `bottom: 13.5rem` |
| `src/styles/gallery.css` | 相册页宽屏时给内容列 10.5rem 右侧安全带，卡片不再被桌宠压住 |

**验证**：1280px 相册页里卡片右边界止于桌宠左侧；375px 下欢迎弹窗不再覆盖卡片（截图对照）；桌宠滚动淡出生效。

---

## 4. 沉浸阅读模式

**新增** `src/components/controls/ImmersiveToggle.astro`，挂在 `FloatingControls` 竖排里（快捷键 `I`）。

一次点击做四件事：
1. `window.__afterneonLivingBg.setPaused(true)` 暂停背景轮播
2. 隐藏 `#canvas_sakura`（霓虹雨滴）
3. `body.reading-immersive` → 桌宠淡出
4. `#wallpaper-wrapper` / `.living-bg-root` 压暗到 `brightness(0.45)`

偏好存 `localStorage['afterneon.immersive']`，刷新保持。

| 文件 | 内容 |
|---|---|
| `src/components/features/LivingBackground.astro` | 抽出 `setRotationPaused()` 并暴露 `setPaused` API；`prefers-reduced-motion` 时不自动轮播 |
| `src/components/controls/FloatingControls.astro` | 插入开关 |
| `src/components/controls/ImmersiveToggle.astro` | 新增组件（含类型声明，`astro check` 0 error） |

**验证**（CDP 点击实测）

```
点击前: immersive=false  filter=none                  petOpacity=1
点击后: immersive=true   filter=brightness(0.45) saturate(0.85)  petOpacity=0
        localStorage=1  aria-pressed=true  轮播已暂停
```

---

## 5. 首屏性能

**已确认无需改动的部分**

- 首屏壁纸：首张 `loading="eager"` + `fetchpriority="high"`（原本就有）
- 动态背景视频：`preload="none"`（原本就有）
- 字体：Astro `<Font preload>` 已生效
- 系统「减少动态效果」：除原有视差/景深外，**新增背景轮播默认暂停**

**新增修复**

| 文件 | 内容 |
|---|---|
| `src/layouts/MainGridLayout.astro` | AI 摘要去掉打字机（span 初始为空，逐行撑开把正文顶走），改直接渲染 |
| `src/components/features/LivingBackground.astro` | `prefers-reduced-motion` 下 `autoRotate = false` |

**验证**

```
文章页 CLS: 0.1336 → 0.0046      （good < 0.1）
首页   CLS: 0.0034
首页   TTFB 7–52ms · FCP 152–300ms · LCP 476–640ms
```

> 注：以上均为本地静态服务（`python -m http.server`）数据，线上还有 Cloudflare 一层。

---

## 6. AI 摘要一致性

| 文件 | 内容 |
|---|---|
| `src/layouts/MainGridLayout.astro` | 正文 ≤500 字不展示摘要（`bannerPostMeta.words`）；标识统一为「AI 摘要 / 由 Gemini 生成」；免责声明改「内容由 AI 辅助生成，请以正文为准」 |
| `src/styles/banner-title.css` | 补上桌面内联摘要缺失的 `:root.dark` 规则（原先深色下还是浅底浅字） |

**验证**（逐篇实测）

```
do-androids-dream-review-neon   2814 字 → 显示
gemini-pet-and-living-scenes     953 字 → 显示
aether-cosmic-sandbox            377 字 → 隐藏
midnight-discoveries             348 字 → 隐藏
welcome-neon-pulse               336 字 → 隐藏
neon-rain-canvas                 217 字 → 隐藏
astro-deploy-guide               173 字 → 隐藏
```

---

## 7. 首页置顶 / 运行时间 / pnpm / 中英混排

| 文件 | 内容 |
|---|---|
| `src/content/posts/gemini-pet-and-living-scenes.md`<br>`src/content/posts/aether-cosmic-sandbox.md` | `pinned: true` → `false`，首页置顶从 4 条收敛到 2 条（保留读后感与雨夜随笔两篇长文） |
| `src/components/widget/SiteStats.astro` | 运行天数改为「东八区 0 点起算 + floor」，与页脚一致；服务端先算好初值，避免首屏闪 0 |
| `src/components/widget/SiteInfo.astro` | pnpm 版本：user agent → `package.json#packageManager` 回退，去掉 `unknown` |
| `src/components/widget/TimeGreeting.astro` | 星期按 `document.lang` 输出中文，中文界面不再出现 `FRIDAY` |

**验证**

```
运行时长：统计 344 天 / 页脚「已在线运行 344 天」  ← 修复前是 345 与 344 打架
构建信息：pnpm v9.14.4                              ← 修复前 pnpm unknown
```

---

## 8. 七断点复核

| 页面 | 375 | 390 | 768 | 1024 | 1280 | 1440 | 1920 |
|---|---|---|---|---|---|---|---|
| 首页 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 相册 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 沙盒 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 文章 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

判定标准：`document.scrollWidth == 视口宽`，并检查所有可见元素是否越过右边界。
唯一「越界」的是 `#living-bg-parallax` 等背景视差层（设计上的 overscan，被父容器裁剪），不产生页面横向滚动。

---

## 改动文件总览（17 个）

修改 16：
`public/aether-app/index.html`、`src/styles/gallery.css`、`src/styles/banner-title.css`、
`src/pages/gallery/index.astro`、`src/pages/aether.astro`、`src/layouts/MainGridLayout.astro`、
`src/components/pages/gallery/AlbumCard.astro`、`src/components/controls/FloatingControls.astro`、
`src/components/features/GeminiPet.astro`、`src/components/features/WelcomeToast.astro`、
`src/components/features/LivingBackground.astro`、`src/components/widget/SiteInfo.astro`、
`src/components/widget/SiteStats.astro`、`src/components/widget/TimeGreeting.astro`、
`src/content/posts/aether-cosmic-sandbox.md`、`src/content/posts/gemini-pet-and-living-scenes.md`

新增 1：
`src/components/controls/ImmersiveToggle.astro`

---

## 仍可继续的部分

- 中英混排只统一了功能性文案（星期、AI 标识）；`SIGNAL LINKED`、`INTERACTIVE LAB` 这类是设计用的英文点缀，保留未动
- 首屏 LCP 还可继续压：文章页横幅图 1.5–2.0s，可加 `<link rel="preload" as="image">` 或降低首图质量档
- 相册详情页（`/gallery/[album]/`）未做宽屏适配，仍是 `grid-cols-2`
- 仓库没有 git，建议 `git init` 后把这次改动作为第一个 commit
