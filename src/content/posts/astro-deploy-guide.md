---
title: "Astro 静态博客工程化笔记：从本地开发到零成本上线"
published: 2026-11-24
description: "整理 Astro + Tailwind CSS + Svelte 个人博客的目录结构、Markdown 写作规范与 Cloudflare Pages / Vercel 免费部署流程。"
aiSummary: "快速梳理了 Astro 博客的核心配置文件位置、文章 Frontmatter 写法以及推送到 GitHub 后自动部署上线的完整步骤。"
image: "/assets/images/cyberpunk/cover-2077-garage-collab.webp"
tags: ["Astro", "搭建笔记", "部署"]
category: "日常拾光"
---

## 核心配置速查

你只需要熟悉 `src/config/` 目录下的几个核心文件，就能掌控整座博客：

- `siteConfig.ts`：站点标题、默认色相、暗黑/亮色模式与导航栏设置
- `profileConfig.ts`：个人头像、昵称、签名与社交账号链接
- `backgroundWallpaper.ts`：桌面/移动端壁纸、背景视频与首页打字机副标题
- `musicConfig.ts`：全局音乐播放器歌单配置
- `announcementConfig.ts`：左侧栏公告内容

## 免费部署上线

1. 将项目代码推送至 GitHub 仓库。
2. 在 **Cloudflare Pages** 或 **Vercel** 中导入该仓库。
3. 构建命令填写 `npm run build`，输出目录填写 `dist`。
4. 绑定自定义域名，即可全球 HTTPS 访问！
