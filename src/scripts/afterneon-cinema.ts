/* ==========================================================================
   AFTER // NEON · GSAP Cinema Engine
   - 3.2s「时间的形状」Boot Intro: 圆点 → 蓝块 → 唱片环 → 圆撕开（每会话一次，可重播）
   - CODEX VESPERA 5.0s Gothic Lancet Portal Transition (into /before-neon/)
   - 1.35s Star-Curtain Return Transition (back to /night-city/ or /)
   ========================================================================== */

import { VESPERA_BACKDROPS, VESPERA_ROLES } from "@/data/vesperaData";

const BOOT_SESSION_KEY = "afterneon_boot_seen_v1";

interface CinemaAPI {
	playBoot: (opts?: { force?: boolean }) => Promise<void>;
	playPortal: (targetUrl?: string) => Promise<void>;
	playReturn: (targetUrl?: string) => Promise<void>;
	skip: () => void;
	isPlaying: () => boolean;
	isSoundEnabled: () => boolean;
	toggleSound: () => boolean;
}

declare global {
	interface Window {
		__afterneonCinema?: CinemaAPI;
		__afterneonLivingBg?: { setPaused?: (paused: boolean) => void };
		swup?: {
			navigate?: (url: string) => void;
			hooks?: {
				on: (event: string, cb: () => void) => void;
			};
		};
	}
}

const rng = (n: number) => {
	const a = Math.sin(n * 479.331) * 43527;
	return a - Math.floor(a);
};

const list = (n: number, fn: (i: number) => string) =>
	Array.from({ length: n }, (_, i) => fn(i)).join("");

let busy = false;
let currentMode: "boot" | "portal" | "back" = "boot";
let timeline: any = null;
let prevOverflow = "";
let soundEnabled = false;
let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let pendingNavTimer: number | null = null;
let overlayRoot: HTMLElement | null = null;

function silence() {
	if (masterGain) {
		try {
			masterGain.disconnect();
		} catch {}
		masterGain = null;
	}
}

function playScore(isGold: boolean, offsetSec = 0) {
	silence();
	if (!soundEnabled || !audioCtx) return;
	masterGain = audioCtx.createGain();
	masterGain.gain.value = 0.22;
	masterGain.connect(audioCtx.destination);

	const note = (
		at: number,
		dur: number,
		f: number,
		to: number,
		vol: number,
		type: OscillatorType = "sine",
		rise = 0.03,
	) => {
		if (!audioCtx || !masterGain || at < offsetSec - 0.06) return;
		const s = audioCtx.currentTime + Math.max(0, at - offsetSec);
		const a = audioCtx.createGain();
		const o = audioCtx.createOscillator();
		o.type = type;
		o.frequency.setValueAtTime(f, s);
		o.frequency.exponentialRampToValueAtTime(to, s + dur);
		a.gain.setValueAtTime(0, s);
		a.gain.linearRampToValueAtTime(vol, s + rise);
		a.gain.exponentialRampToValueAtTime(0.0001, s + dur);
		o.connect(a);
		a.connect(masterGain);
		o.start(s);
		o.stop(s + dur);
	};

	const wind = (at: number, d: number, f: number, to: number, v: number) => {
		if (!audioCtx || !masterGain || at < offsetSec - 0.05) return;
		const s = audioCtx.currentTime + Math.max(0, at - offsetSec);
		const a = audioCtx.createGain();
		const b = audioCtx.createBuffer(
			1,
			Math.ceil(audioCtx.sampleRate * d),
			audioCtx.sampleRate,
		);
		const r = b.getChannelData(0);
		for (let i = 0; i < r.length; i += 1) r[i] = Math.random() * 2 - 1;
		const o = audioCtx.createBufferSource();
		const q = audioCtx.createBiquadFilter();
		o.buffer = b;
		q.type = "bandpass";
		q.frequency.setValueAtTime(f, s);
		q.frequency.exponentialRampToValueAtTime(to, s + d);
		a.gain.setValueAtTime(0, s);
		a.gain.linearRampToValueAtTime(v, s + d * 0.45);
		a.gain.exponentialRampToValueAtTime(0.0001, s + d);
		o.connect(q);
		q.connect(a);
		a.connect(masterGain);
		o.start(s);
	};

	if (isGold) {
		wind(0.14, 0.9, 360, 5700, 0.45);
		wind(0.64, 0.69, 4100, 400, 0.22);
		wind(2.75, 1.18, 190, 3400, 0.31);
		[293.66, 440, 587.33, 880, 1174.66, 146.83].forEach((f, i) => {
			const at = [0.39, 1.79, 1.93, 2.07, 2.21, 3.4][i];
			[1, 2.01, 3.94].forEach((k, j) =>
				note(
					at,
					Math.min(2.9, 5 - at),
					f * k,
					f * k,
					0.52 / (j + 1) / (i === 5 ? 1 : 2),
				),
			);
		});
		note(3.46, 1.52, 440, 440, 0.22, "sine", 0.25);
	} else {
		// 3.2s「时间的形状」开屏音效（与新时间轴对齐）
		// 1) 圆点亮起 0.10–0.78
		note(0.12, 0.5, 1040, 1040, 0.12);
		note(0.14, 0.34, 520, 520, 0.07, "sine");
		// 2) 电光蓝块爆发 0.78–1.50
		note(0.8, 0.5, 98, 42, 0.85);
		wind(0.78, 0.74, 180, 5200, 0.42);
		[0.82, 1.0, 1.18, 1.36].forEach((a, i) => {
			note(a, 0.2, [440, 660, 880, 1320][i], 220, 0.09, "triangle", 0.004);
		});
		// 3) 唱片环锁定 1.50–2.30
		note(1.5, 0.5, 80, 40, 0.75);
		[197.55, 293.66, 392, 587.33].forEach((f) => {
			note(1.5, 0.78, f, f, 0.2, "sine");
		});
		// 4) 圆撕开 2.30–3.20
		wind(2.3, 0.86, 4200, 260, 0.36);
		[261.63, 392, 523.25, 783.99].forEach((f, i) => {
			note(2.32 + i * 0.055, 0.8, f, f, 0.18, "triangle", 0.02);
		});
	}
}

function toggleSoundInternal(): boolean {
	if (!audioCtx && typeof AudioContext !== "undefined") {
		audioCtx = new AudioContext();
	}
	audioCtx?.resume().catch(() => {});
	soundEnabled = !soundEnabled;
	const btn = overlayRoot?.querySelector<HTMLButtonElement>(".an-sound-btn");
	if (btn) {
		btn.setAttribute("aria-pressed", String(soundEnabled));
		btn.textContent = `音效 ${soundEnabled ? "开" : "关"}`;
	}
	if (!soundEnabled) {
		silence();
	} else if (busy && currentMode !== "back" && timeline) {
		playScore(currentMode === "portal", timeline.time());
	}
	return soundEnabled;
}

function ensureOverlay(): HTMLElement {
	if (overlayRoot && document.body.contains(overlayRoot)) return overlayRoot;
	const el = document.createElement("div");
	el.id = "an-cinema-root";
	el.hidden = true;
	el.innerHTML = `
		<div class="an-fx" aria-hidden="true"></div>
		<button type="button" class="an-ctrl-btn an-sound-btn" aria-pressed="false" aria-label="切换开屏音效">音效 关</button>
		<button type="button" class="an-ctrl-btn an-skip-btn" aria-label="跳过动画">跳过 ›</button>
		<div class="an-progress"></div>
	`;
	document.body.appendChild(el);

	el.querySelector(".an-skip-btn")?.addEventListener("click", () => finishCinema());
	el.querySelector(".an-sound-btn")?.addEventListener("click", () => {
		toggleSoundInternal();
	});

	overlayRoot = el;
	return el;
}

function preloadWithTimeout(urls: string[], timeoutMs = 1100): Promise<void> {
	const loaders = urls.map(
		(src) =>
			new Promise<void>((resolve) => {
				const img = new Image();
				img.onload = () => resolve();
				img.onerror = () => resolve();
				img.src = src;
			}),
	);
	return Promise.race([
		Promise.all(loaders).then(() => {}),
		new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
	]);
}

function navigateBehindCurtain(targetUrl?: string) {
	if (!targetUrl) return;
	const current = window.location.pathname.replace(/\/+$/, "") || "/";
	const target = targetUrl.replace(/\/+$/, "") || "/";
	if (current === target) return;
	try {
		if (window.swup && typeof window.swup.navigate === "function") {
			window.swup.navigate(targetUrl);
		} else {
			window.location.href = targetUrl;
		}
	} catch {
		window.location.href = targetUrl;
	}
}

function bgLayer(src: string, cls: string) {
	return `<div class="an-full an-bg ${cls}" style="background-image:url('${src}')"></div>`;
}

function buildLancetMarkup(idx: number): string {
	const role = VESPERA_ROLES[idx];
	const arch = "M8 414V128Q8 63 105 6Q202 63 202 128V414L105 430Z";
	const [x, y, width] = role.crop;
	return `<div class="an-lancet"><svg viewBox="0 0 210 432" fill="none" stroke="#c7a065">
		<defs>
			<clipPath id="an-arch-${idx}"><path d="${arch}"/></clipPath>
			<linearGradient id="an-wash-${idx}" x2="0" y2="1">
				<stop stop-color="${role.color}"/>
				<stop offset=".31" stop-color="#120612" stop-opacity="0"/>
				<stop offset=".56" stop-color="#09030a" stop-opacity="0"/>
				<stop offset=".93" stop-color="#0b0815"/>
			</linearGradient>
		</defs>
		<g clip-path="url(#an-arch-${idx})">
			<path d="${arch}" fill="${role.color}"/>
			<image href="${role.bookImg}" x="${x}" y="${y}" width="${width}" height="${width * 1.5}" preserveAspectRatio="xMidYMid slice"/>
			<path d="${arch}" fill="url(#an-wash-${idx})"/>
			<path d="M8 160Q30 84 105 6Q179 84 202 160M8 111Q52 114 105 6Q155 114 202 111M8 256Q16 328 105 351Q194 328 202 256" fill="none"/>
			<path d="M8 301Q40 303 52 389L8 372ZM202 301Q170 303 158 389L202 372ZM8 220L22 189 8 147ZM202 220L188 189 202 147Z" fill="${role.color}" fill-opacity=".58"/>
			<g transform="translate(105 63)"><circle r="23" fill="#090816"/><circle r="28"/>${role.emblemSvg}</g>
			<g text-anchor="middle" stroke="none" fill="#ffe2a5" font-family="Georgia">
				<text x="105" y="370" font-size="12">${role.roman}</text>
				<text x="105" y="397" font-size="22" letter-spacing="1">${role.name}</text>
			</g>
		</g>
		<path d="${arch}" stroke-width="4"/>
		<path d="${arch}" transform="translate(6 7) scale(.943 .97)"/>
		<path d="M4 425V114M206 425V114M0 134H24M186 134H210" stroke-width="2"/>
	</svg></div>`;
}

/** 3.2s「时间的形状」开屏（圆点 → 蓝块 → 唱片环 → 中心圆洞向外真撕开） */
function buildTimeShapeBoot(): string {
	return `
		<div class="an-boot-scene">
			<div class="an-flood"></div>
			<div class="an-watermark" aria-hidden="true">AFTER // NEON</div>
			<div class="an-dot"></div>
			<div class="an-boot-loading">LOADING TRACK...</div>
			<div class="an-boot-slogan">夜之城<br /><i>2077</i></div>
			<div class="an-lock">
				<div class="an-side is-left">
					<span class="an-side-mono">ARCHIVE // 2077</span>
					<span class="an-side-big">接入<i>夜之城</i></span>
				</div>
				<div class="an-side is-right">
					<span class="an-side-mono">AFTER // NEON</span>
					<span class="an-side-big">BOOT<i>SEQ</i></span>
				</div>
			</div>
		</div>
		<div class="an-ring-layer" aria-hidden="true">
			<div class="an-ring">
				<svg viewBox="0 0 400 400">
					<circle class="an-disc" cx="200" cy="200" r="188"/>
					<circle class="an-line" cx="200" cy="200" r="172"/>
					<circle class="an-line" cx="200" cy="200" r="138"/>
					<g class="an-spin"><circle class="an-arc" cx="200" cy="200" r="156"/></g>
				</svg>
			</div>
		</div>
	`;
}

function buildPortalMarkup(): string {
	const vine = list(
		2,
		(i) =>
			`<g transform="translate(500 400) scale(${i ? -1 : 1} 1)"><path d="M0 0 Q198 -6 265 -140 C350 -310 136 -298 188 -203 Q204 -182 224 -198 C251 -237 179 -268 97 -230 M10 -22 Q172 -34 185 -110 Q206 -208 392 -213Q504 -220 430 -331" fill="none" stroke="#6d4424" stroke-width="1.6" pathLength="1"/>${list(9, (k) => `<path d="M0 -11 L1 -2 7 0 1 2 0 11 -1 2 -7 0 -1 -2Z" fill="#82531d" transform="translate(${[52, 107, 183, 245, 267, 281, 221, 343, 414][k]} ${[-6, -24, -70, -110, -148, -213, -197, -208, -214][k]})"/>`)}</g>`,
	);
	const seals = VESPERA_ROLES.map(
		(role, i) =>
			`<g transform="translate(${i % 2 ? 133 : -133} ${i < 2 ? -133 : 133})"><circle r="22" fill="#0f1323"/>${role.emblemSvg}</g>`,
	).join("");

	return `
		<div class="an-full an-bg an-lastScene" style="background-image:linear-gradient(#04000a66,#06000acc),url('${VESPERA_ROLES[3].cityImg}')"></div>
		<div class="an-goldbeam"></div>
		<div class="an-full an-parchment" style="clip-path:${tearPolygon(0)}">${bgLayer(VESPERA_BACKDROPS.parchment, "an-engraving")}<svg class="an-ink" viewBox="0 0 1000 640" preserveAspectRatio="none">${vine}</svg></div>
		<div class="an-full an-sanctum" style="clip-path:${tearPolygon(0)}">
			${bgLayer(VESPERA_BACKDROPS.sanctum, "an-sky")}
			<div class="an-full an-skyveil"></div>
			<div class="an-full an-windows">${list(4, buildLancetMarkup)}</div>
			<svg class="an-celestial" viewBox="-260 -260 520 520" fill="none" stroke="#ecc889" stroke-width=".58">
				<g class="an-orbits">
					${list(5, (i) => `<ellipse rx="238" ry="105" transform="rotate(${36 * i})"/>`)}
					<circle r="204" stroke-dasharray="1 6"/>
					<circle r="151"/>
					${list(12, (i) => `<path d="M0 -213L3 -204 0 -195 -3 -204Z" transform="rotate(${30 * i})" fill="#ffe5a9"/>`)}
				</g>
				<g class="an-seals">${seals}</g>
			</svg>
			${list(58, (i) => `<i class="an-spark" style="--an-i:${i};top:${(rng(i + 61) * 100).toFixed(2)}%;left:${(rng(i + 43) * 100).toFixed(2)}%;width:${(1 + 3 * rng(i)).toFixed(2)}px;aspect-ratio:1"></i>`)}
			<div class="an-legend">
				<span>BEFORE // NEON</span>
				<strong>CODEX VESPERA</strong>
				<small>✧　1377　·　VESPERA　✧</small>
			</div>
		</div>`;
}

function tearPolygon(f: number): string {
	// 用像素而不是百分比：百分比会让 GSAP 每帧走 _convertToPx（插入探测元素 + 读 offsetHeight），
	// 每帧触发一次强制同步布局，两段 clip-path 缓动就能卡掉主线程 2 秒。
	const vw = window.innerWidth || 1440;
	const vh = window.innerHeight || 900;
	const curve = (s: number, i: number) =>
		50 + s * f * (55 + rng(i + 27) * 15 + Math.abs(i - 11) * 1.3);
	return (
		"polygon(" +
		Array.from({ length: 46 }, (_, i) => {
			const k = i < 23 ? i : 45 - i;
			const x = (curve(i < 23 ? -1 : 1, k) / 100) * vw;
			const y = (k / 22) * vh;
			return `${x.toFixed(1)}px ${y.toFixed(1)}px`;
		}).join(",") +
		")"
	);
}

let pendingTargetUrl: string | undefined;
const pausedLivingVideos: HTMLVideoElement[] = [];

function pauseLivingVideos() {
	for (const v of document.querySelectorAll<HTMLVideoElement>(
		".living-bg-video",
	)) {
		if (!v.paused) {
			try {
				v.pause();
				pausedLivingVideos.push(v);
			} catch {}
		}
	}
}

function resumeLivingBg(nextTargetUrl?: string) {
	const targetPath = (
		(nextTargetUrl || window.location.pathname).replace(/\/+$/, "") || "/"
	);
	const onSuspended =
		targetPath.startsWith("/before-neon") || targetPath.startsWith("/aether");
	const videos = pausedLivingVideos.splice(0);
	if (onSuspended) return;
	try {
		window.__afterneonLivingBg?.setPaused?.(false);
	} catch {}
	for (const v of videos) {
		try {
			void v.play().catch(() => {});
		} catch {}
	}
}

function finishCinema() {
	if (!busy) return;
	busy = false;
	if (pendingNavTimer !== null) {
		window.clearTimeout(pendingNavTimer);
		pendingNavTimer = null;
	}
	const nextUrl = pendingTargetUrl;
	pendingTargetUrl = undefined;
	if (nextUrl) {
		navigateBehindCurtain(nextUrl);
	}
	resumeLivingBg(nextUrl);
	try {
		timeline?.kill();
	} catch {}
	timeline = null;
	silence();
	if (overlayRoot) {
		overlayRoot.hidden = true;
		const fx = overlayRoot.querySelector(".an-fx");
		if (fx) {
			fx.innerHTML = "";
			(fx as HTMLElement).style.cssText = "";
		}
	}
	// Restore any homepage hero stagger properties cleanly if skipped mid-boot
	for (const el of document.querySelectorAll<HTMLElement>(
		"#banner-title, #banner-subtitle, .cyber-hero-cta",
	)) {
		el.style.opacity = "";
		el.style.transform = "";
	}
	document.documentElement.style.overflow = prevOverflow;
}

async function runSequence(
	mode: "boot" | "portal" | "back",
	targetUrl?: string,
) {
	if (busy) finishCinema();
	const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	if (reduced) {
		if (targetUrl) navigateBehindCurtain(targetUrl);
		return;
	}

	const root = ensureOverlay();
	const fx = root.querySelector<HTMLElement>(".an-fx");
	const prog = root.querySelector<HTMLElement>(".an-progress");
	const soundBtn = root.querySelector<HTMLButtonElement>(".an-sound-btn");
	if (!fx || !prog) return;

	currentMode = mode;
	busy = true;
	pendingTargetUrl = targetUrl;
	prevOverflow = document.documentElement.style.overflow;
	// 开屏/穿越动画期间暂停站点级动态背景的视频解码，避免和 GSAP 抢 GPU/主线程
	window.__afterneonLivingBg?.setPaused?.(true);
	pauseLivingVideos();

	const isGold = mode === "portal" || mode === "back";
	root.classList.toggle("is-gold", isGold);
	root.classList.toggle("is-boot-v2", mode === "boot");
	if (soundBtn) {
		soundBtn.hidden = mode === "back";
		soundBtn.textContent = `音效 ${soundEnabled ? "开" : "关"}`;
		soundBtn.setAttribute("aria-pressed", String(soundEnabled));
	}

	const preloadUrls =
		mode === "boot"
			? []
			: mode === "portal"
				? [
						VESPERA_BACKDROPS.parchment,
						VESPERA_BACKDROPS.sanctum,
						...VESPERA_ROLES.map((r) => r.bookImg),
					]
				: [VESPERA_BACKDROPS.sanctum];

	const [{ gsap }] = await Promise.all([
		import("gsap"),
		preloadWithTimeout(preloadUrls, 1100),
	]);

	if (!busy) return;

	document.documentElement.style.overflow = "hidden";
	root.hidden = false;
	fx.style.cssText = "";

	if (mode === "boot") {
		fx.innerHTML = buildTimeShapeBoot();
	} else if (mode === "portal") {
		fx.innerHTML = buildPortalMarkup();
	} else {
		fx.innerHTML = bgLayer(VESPERA_BACKDROPS.sanctum, "an-sky");
	}

	const duration = mode === "back" ? 1.35 : mode === "portal" ? 5 : 3.2;
	const tl = gsap.timeline({
		paused: true,
		onComplete: () => finishCinema(),
	});
	timeline = tl;

	if (mode === "boot") {
		const q = <T extends Element>(sel: string) => fx.querySelector<T>(sel);
		const scene = q<HTMLElement>(".an-boot-scene");
		const flood = q<HTMLElement>(".an-flood");
		const watermark = q<HTMLElement>(".an-watermark");
		const dot = q<HTMLElement>(".an-dot");
		const loading = q<HTMLElement>(".an-boot-loading");
		const slogan = q<HTMLElement>(".an-boot-slogan");
		const ring = q<HTMLElement>(".an-ring");
		const sideL = q<HTMLElement>(".an-side.is-left");
		const sideR = q<HTMLElement>(".an-side.is-right");
		if (scene && flood && watermark && dot && loading && slogan && ring && sideL && sideR) {
			const r0 = ring.offsetWidth / 2;
			const maxR = Math.hypot(window.innerWidth, window.innerHeight) / 2 + 80;
			const hole = { r: -2 };
			const heroItems = Array.from(
				document.querySelectorAll<HTMLElement>(
					"#banner-title, #banner-subtitle, .cyber-hero-cta",
				),
			);
			gsap.set(flood, { scale: 0 });
			gsap.set(dot, { opacity: 0, scale: 0.5 });
			gsap.set(watermark, { opacity: 0, x: 90 });
			gsap.set(loading, { opacity: 0, x: -12 });
			gsap.set(slogan, { opacity: 0, x: 26, filter: "blur(6px)" });
			gsap.set(ring, { opacity: 0, scale: 0.62 });
			gsap.set([sideL, sideR], { opacity: 0, y: 12 });
			if (heroItems.length) gsap.set(heroItems, { opacity: 0, y: 18 });
			// 1. 暗场预热 0.0–0.8
			tl.to(dot, { opacity: 1, scale: 1, duration: 0.38, ease: "power2.out" }, 0.1)
				.to(dot, { scale: 1.09, duration: 0.28, ease: "sine.inOut", yoyo: true, repeat: 1 }, 0.22)
				.to(loading, { opacity: 1, x: 0, duration: 0.5, ease: "power3.out" }, 0.14)
				.to(slogan, { opacity: 1, x: 0, filter: "blur(0px)", duration: 0.56, ease: "power3.out" }, 0.26)
				// 2. 电光蓝色块爆发 0.8–1.5
				.to(dot, { opacity: 0, duration: 0.28, ease: "power2.in" }, 0.78)
				.to(flood, { scale: 1, duration: 0.7, ease: "expo.inOut" }, 0.8)
				.to(watermark, { opacity: 0.15, x: -90, duration: 0.7, ease: "power2.inOut" }, 0.86)
				.to([loading, slogan], { opacity: 0, duration: 0.22, ease: "power2.in" }, 0.82)
				.to(watermark, { opacity: 0, duration: 0.2, ease: "power1.in" }, 1.48)
				// 3. 唱片环锚点锁定 1.5–2.3
				.to(ring, { opacity: 1, scale: 1, duration: 0.5, ease: "expo.out" }, 1.5)
				.to(sideL, { opacity: 1, y: 0, duration: 0.42, ease: "power3.out" }, 1.62)
				.to(sideR, { opacity: 1, y: 0, duration: 0.42, ease: "power3.out" }, 1.68)
				// 4. 真·中心圆洞向外撕开 + 首页内容 60ms 错落浮现 2.3–3.2（零强制布局）
				.call(() => {
					hole.r = r0 * 0.94;
					scene.style.setProperty("--an-hole", `${hole.r.toFixed(1)}px`);
				}, [], 2.3)
				.to(hole, {
					r: maxR,
					duration: 0.88,
					ease: "expo.out",
					onUpdate: () => {
						scene.style.setProperty("--an-hole", `${hole.r.toFixed(1)}px`);
					},
				}, 2.3)
				.to(q(".an-disc"), { opacity: 0, duration: 0.26, ease: "power1.in" }, 2.3)
				.to(ring, { scale: maxR / r0, duration: 0.88, ease: "expo.out" }, 2.3)
				.to(ring, { opacity: 0, duration: 0.42, ease: "power1.in" }, 2.66)
				.to([sideL, sideR], { opacity: 0, duration: 0.22, ease: "power2.in" }, 2.3);
			if (heroItems.length) {
				tl.to(heroItems, { opacity: 1, y: 0, duration: 0.52, stagger: 0.06, ease: "power3.out" }, 2.46);
			}
		}
	} else if (mode === "portal") {
		tl.to("#an-cinema-root .an-lastScene", { opacity: 0.18, duration: 0.48 }, 0)
			.fromTo("#an-cinema-root .an-goldbeam", { scaleY: 0 }, { scaleY: 1, duration: 0.42, ease: "expo.inOut" }, 0.08)
			.call(() => {
				const el = fx.querySelector<HTMLElement>(".an-parchment");
				if (el) el.style.clipPath = tearPolygon(1);
			}, [], 0.3)
			.fromTo("#an-cinema-root .an-engraving", { scale: 1.28, opacity: 0.16 }, { scale: 1, opacity: 1, duration: 1.02 }, 0.55)
			.fromTo("#an-cinema-root .an-ink path[stroke]", { attr: { "stroke-dasharray": 1, "stroke-dashoffset": 1 } }, { attr: { "stroke-dashoffset": 0 }, duration: 0.86, ease: "sine.inOut" }, 0.84)
			.fromTo("#an-cinema-root .an-ink path:not([stroke])", { opacity: 0 }, { opacity: 1, duration: 0.21, stagger: 0.024 }, 1.12)
			.call(() => {
				const el = fx.querySelector<HTMLElement>(".an-sanctum");
				if (el) el.style.clipPath = tearPolygon(1);
			}, [], 1.43)
			.fromTo("#an-cinema-root .an-sky", { scale: 1.22 }, { scale: 1, duration: 2.91, ease: "sine.out" }, 1.69)
			.fromTo("#an-cinema-root .an-lancet", { yPercent: 85, opacity: 0, rotationY: (i: number) => (i < 2 ? -62 : 62) }, { yPercent: 0, opacity: 1, rotationY: 0, stagger: 0.09, duration: 0.61, ease: "expo.out" }, 1.76)
			.fromTo("#an-cinema-root .an-windows", { scale: 0.92 }, { scale: 1.025, duration: 1.32 }, 1.79)
			.to("#an-cinema-root .an-lancet", { xPercent: (i: number) => (i - 1.5) * 225, scale: 1.6, rotationY: (i: number) => (i < 2 ? 54 : -54), opacity: 0, duration: 0.62, ease: "power3.in" }, 2.89)
			.to("#an-cinema-root .an-skyveil", { opacity: 0, duration: 0.58 }, 3)
			.fromTo("#an-cinema-root .an-celestial", { opacity: 0, scale: 0.28 }, { opacity: 1, scale: 1, duration: 0.61, ease: "expo.out" }, 3.19)
			.fromTo("#an-cinema-root .an-orbits", { rotation: -98, svgOrigin: "0 0" }, { rotation: 8, svgOrigin: "0 0", duration: 1.54, ease: "power2.out" }, 3.16)
			.to("#an-cinema-root .an-orbits", { opacity: 0.29, duration: 0.45 }, 3.48)
			.fromTo("#an-cinema-root .an-legend > *", { opacity: 0, y: 19 }, { opacity: 1, y: 0, stagger: 0.09, duration: 0.41, ease: "power3.out" }, 3.38)
			.to("#an-cinema-root .an-celestial, #an-cinema-root .an-legend", { scale: 1.23, opacity: 0, duration: 0.43, ease: "power3.in" }, 4.27)
			.to(root, { opacity: 0, duration: 0.57, ease: "sine.inOut" }, 4.43);

		if (targetUrl) {
			pendingNavTimer = window.setTimeout(() => {
				const url = pendingTargetUrl;
				pendingTargetUrl = undefined;
				navigateBehindCurtain(url);
			}, 1550);
		}
	} else {
		tl.to("#an-cinema-root .an-sky", { scale: 1.4, duration: 1.15 }, 0).to(
			root,
			{ clipPath: "inset(0% 50% 0% 50%)", duration: 0.86, ease: "power3.inOut" },
			0.16,
		);
		if (targetUrl) {
			pendingNavTimer = window.setTimeout(() => {
				const url = pendingTargetUrl;
				pendingTargetUrl = undefined;
				navigateBehindCurtain(url);
			}, 260);
		}
	}

	tl.fromTo(prog, { scaleX: 0 }, { scaleX: 1, duration, ease: "none" }, 0);
	root.style.opacity = "1";
	root.style.clipPath = "none";
	tl.play(0);

	if (mode !== "back") playScore(mode === "portal");
}

const api: CinemaAPI = {
	async playBoot(opts) {
		const force = Boolean(opts?.force);
		if (!force) {
			try {
				if (sessionStorage.getItem(BOOT_SESSION_KEY) === "1") return;
			} catch {}
		}
		try {
			sessionStorage.setItem(BOOT_SESSION_KEY, "1");
		} catch {}
		await runSequence("boot");
	},
	async playPortal(targetUrl) {
		await runSequence("portal", targetUrl);
	},
	async playReturn(targetUrl) {
		await runSequence("back", targetUrl);
	},
	skip: finishCinema,
	isPlaying: () => busy,
	isSoundEnabled: () => soundEnabled,
	toggleSound: toggleSoundInternal,
};

window.__afterneonCinema = api;

window.addEventListener("keydown", (e) => {
	if (e.key === "Escape" && busy) finishCinema();
});

document.addEventListener("visibilitychange", () => {
	if (document.hidden && busy) finishCinema();
});

// Delegated click handlers for site-wide replay / portal triggers
document.addEventListener("click", (ev) => {
	const target = ev.target as HTMLElement | null;
	const trigger = target?.closest<HTMLElement>("[data-cinema-action]");
	if (!trigger) return;
	const action = trigger.getAttribute("data-cinema-action");
	const href =
		trigger.getAttribute("href") || trigger.getAttribute("data-cinema-href") || "";
	if (action === "boot-replay") {
		ev.preventDefault();
		void api.playBoot({ force: true });
	} else if (action === "portal") {
		ev.preventDefault();
		void api.playPortal(href || "/before-neon/");
	} else if (action === "return") {
		ev.preventDefault();
		void api.playReturn(href || "/night-city/");
	}
});

// Auto-play Night City cyber boot intro once per browser session on Homepage (/)
const normalizedPath = window.location.pathname.replace(/\/+$/, "") || "/";
if (normalizedPath === "/" && !window.location.search.includes("noboot=1")) {
	void api.playBoot({ force: false });
}
