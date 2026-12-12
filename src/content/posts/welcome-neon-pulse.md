---
title: "AFTER // NEON 赛博个人站启动日志"
published: 2026-11-29
updated: 2026-11-29
description: "欢迎来到 AFTER // NEON！本站基于 Astro + Svelte + Tailwind 构建，融合黑底霓虹青/粉紫渐变视觉、霓虹雨滴特效、光影相册与全局音乐播放器。"
aiSummary: "本文记录了 AFTER // NEON 赛博霓虹风格个人空间的初始化配置与核心交互特性，包括霓虹雨滴特效、外观实时定制、光影相册与全局音乐播放器。"
image: "/assets/images/cyberpunk/cover-2077-gpt-rain-city.webp"
tags: ["赛博霓虹", "小站日志", "日常拾光"]
category: "夜行随笔"
pinned: false
pinnedOrder: 3
---

## 终端接入成功

欢迎来到 **AFTER // NEON** —— 一座构建在霓虹雨夜与日常微光之上的赛博个人空间。

> **核心特性已就绪**：你可以点击右上角悬浮工具栏，实时体验搜索、音乐播放器、背景壁纸切换、外观调色盘与暗/亮模式切换。

### 本站已启用的核心功能（1 ~ 12）

1. **全屏赛博欢迎页**：点击或滚动平滑进入主页。
2. **多模式背景系统**：支持横幅壁纸、全屏壁纸、全屏透明与纯色深黑模式。
3. **霓虹雨滴特效**：纯 Canvas 2D 渲染的霓虹青/电光紫/赛博粉雨滴与涟漪，可在外观设置中随时开关。
4. **外观实时定制面板**：支持自由拖动主色相、切换字体与卡片装饰风格。
5. **Swup 无刷新过渡**：文章切换丝滑连贯，后续配置歌单后切页音乐不断音。
6. **Pagefind 本地搜索** & **右侧悬浮阅读进度/目录**。
7. **侧边栏全家桶**：个人名片、公告栏、赛博随机语录、全局音乐播放器、分类/标签云与实时时钟统计。

### 如何添加你的歌单？

打开项目中的 `src/config/musicConfig.ts`，你可以：

```ts
// 方式一：使用网易云 / QQ 音乐歌单 ID
mode: "meting",
meting: {
  server: "netease",
  type: "playlist",
  id: "你的歌单ID",
}

// 方式二：使用本地 MP3 文件
mode: "local",
local: {
  playlist: [
    {
      title: "Nightcall (Synthwave)",
      artist: "CyberRunner",
      url: "/assets/music/nightcall.mp3",
      cover: "/assets/images/cyberpunk/avatar.svg",
    },
  ],
}
```

接下来，只需在 `src/content/posts/` 目录下新建 `.md` 文件，即可发布属于你的赛博文章！
