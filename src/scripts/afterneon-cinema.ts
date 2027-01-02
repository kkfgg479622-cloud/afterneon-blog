/* ==========================================================================
   AFTER // NEON · Dual-Engine Cinema System
   - Night City 5.45s Cyber Boot Intro (GSAP — original artistry preserved)
   - CODEX VESPERA 5.0s Gothic Lancet Portal (GSAP — original artistry preserved)
   - 1.35s Star-Curtain Return Transition (GSAP — swap-behind-curtain optimized)
   - STARLIGHT REEL 5.2s / 2.4s 35mm Gallery Cinema (100% GPU WAAPI)
   ========================================================================== */

import { VESPERA_BACKDROPS, VESPERA_ROLES } from "@/data/vesperaData";

const BOOT_SESSION_KEY = "afterneon_boot_seen_v1";

const EXTRA_HOLD = 0.45;
const afterCast = (seconds: number) => seconds + EXTRA_HOLD;

const STARLIGHT_ASSETS = {
	observatory: "/gallery/gemini-starlight-cinema-2027/20-star-observatory.webp",
	cathedral: "/gallery/gemini-starlight-cinema-2027/02-cathedral-sun-shafts.webp",
	clocktower: "/gallery/gemini-starlight-cinema-2027/05-clocktower-gears.webp",
	blackLace: "/gallery/gemini-dark-editorial-2027/09-black-lace-golden-eye.webp",
	waterfallGown: "/gallery/gemini-dark-editorial-2027/12-gothic-arch-waterfall-gown.webp",
};

interface CinemaAPI {
	playBoot: (opts?: { force?: boolean }) => Promise<void>;
	playPortal: (targetUrl?: string) => Promise<void>;
	playReturn: (targetUrl?: string) => Promise<void>;
	playStarlightReel: (
		targetUrl?: string,
		opts?: { compact?: boolean; destLabel?: string },
	) => Promise<void>;
	skip: () => void;
	isPlaying: () => boolean;
	isSoundEnabled: () => boolean;
	toggleSound: () => boolean;
}

interface EarlyBootPreload {
	urls: string[];
	total: number;
	count: number;
	pinned: HTMLImageElement[];
	aborted: boolean;
	onProgress: ((count: number, total: number) => void) | null;
	promises: Promise<void>[];
}

declare global {
	interface Window {
		__afterneonCinema?: CinemaAPI;
		__afterneonCinemaInit?: boolean;
		__afterneonLivingBg?: { setPaused?: (paused: boolean) => void };
		sakuraManager?: { pause?: () => void; resume?: () => void };
		__anBootPending?: boolean;
		__anBootSkipped?: boolean;
		__anBootPreload?: EarlyBootPreload;
		__fireflySetMobileMenuOpen?: (open: boolean) => void;
		delayNeon?: (fn: () => void) => void;
		releaseNeon?: () => void;
		swup?: {
			navigate?: (url: string) => void;
			preload?: (url: string) => Promise<unknown>;
			hooks?: {
				on: (event: string, cb: () => void) => void;
				once?: (event: string, cb: () => void) => void;
			};
		};
	}
}

interface NetworkInfoLike {
	saveData?: boolean;
	effectiveType?: string;
}

type PriorityImage = HTMLImageElement & {
	fetchPriority?: "high" | "low" | "auto";
};

const rng = (n: number) => {
	const a = Math.sin(n * 479.331) * 43527;
	return a - Math.floor(a);
};

const list = (n: number, fn: (i: number) => string) =>
	Array.from({ length: n }, (_, i) => fn(i)).join("");

let busy = false;
let sequenceId = 0;
let currentMode: "boot" | "portal" | "back" | "starlight" = "boot";
let timeline: any = null;
let starlightAnims: Animation[] = [];
let starlightTimers: number[] = [];
let starlightScale = 1;
let starlightStartMs = 0;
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
		note(0.07, 0.5, 100, 44, 0.9);
		note(0.15, 0.35, 960, 960, 0.15);
		wind(0.3, 0.5, 240, 6500, 0.43);
		[
			0.58,
			1.17,
			1.3,
			1.43,
			1.56,
			afterCast(2.28),
			afterCast(3.35),
			afterCast(4.3),
		].forEach((a, i) => {
			note(a, 0.36, 176, 44, 0.8);
			note(
				a,
				0.16,
				[440, 660, 880, 990, 1320, 220, 440, 660][i],
				220,
				0.11,
				"triangle",
				0.005,
			);
		});
		wind(afterCast(1.98), 1.65, 90, 4800, 0.6);
		wind(afterCast(4), 0.92, 5600, 160, 0.45);
		[55, 110, 164.81, 220, 329.62].forEach((f) =>
			note(afterCast(3.35), 1.56, f, f, 0.23, "triangle"),
		);
	}
}

function playStarlightScore(scale = 1, offsetSec = 0) {
	silence();
	if (!soundEnabled || !audioCtx) return;
	masterGain = audioCtx.createGain();
	masterGain.gain.value = 0.17;
	masterGain.connect(audioCtx.destination);

	const note = (
		at: number,
		dur: number,
		f1: number,
		f2: number,
		vol: number,
		type: OscillatorType = "sine",
		rise = 0.035,
	) => {
		const scaledAt = at * scale;
		if (!audioCtx || !masterGain || scaledAt < offsetSec - 0.06) return;
		const s = audioCtx.currentTime + Math.max(0, scaledAt - offsetSec);
		const d = Math.max(0.05, dur * scale);
		const osc = audioCtx.createOscillator();
		const g = audioCtx.createGain();
		osc.type = type;
		osc.frequency.setValueAtTime(f1, s);
		osc.frequency.exponentialRampToValueAtTime(Math.max(24, f2), s + d);
		g.gain.setValueAtTime(0.0001, s);
		g.gain.linearRampToValueAtTime(vol, s + Math.min(rise, d * 0.4));
		g.gain.exponentialRampToValueAtTime(0.0001, s + d);
		osc.connect(g);
		g.connect(masterGain);
		osc.start(s);
		osc.stop(s + d + 0.02);
	};

	// Beat 1 (0.00-0.62s): Sub-bass lens focus ignition + horizontal flare shimmer
	note(0.04, 0.58, 92, 52, 0.42, "triangle", 0.03);
	note(0.1, 0.48, 440, 880, 0.13, "sine", 0.03);

	// Beat 2 (0.54-1.56s): Prism wave sweep + 35mm projector sprocket clicks
	note(0.56, 0.85, 174, 349, 0.18, "sawtooth", 0.06);
	[1.36, 1.48, 1.6, 1.72].forEach((at) => {
		note(at, 0.055, 1220, 400, 0.14, "square", 0.005);
	});

	// Beat 3 (1.38-3.30s): Starlight Observatory poly-chord (D4 - A4 - E5 - F#5)
	[293.66, 440.0, 659.25, 739.99].forEach((freq, i) => {
		note(1.42 + i * 0.13, 1.95, freq, freq * 1.004, 0.11, "triangle", 0.16);
	});

	// Beat 4 (3.14-4.68s): Quartet burst + Starlight Aperture climax arpeggio
	note(3.08, 0.52, 220, 587.33, 0.22, "sine", 0.04);
	[587.33, 739.99, 880.0, 1174.66].forEach((freq, i) => {
		note(3.24 + i * 0.11, 1.25, freq, freq, 0.14, "sine", 0.03);
	});

	// Beat 5 (4.54-5.20s): Twin-shutter release breath
	note(4.52, 0.65, 587.33, 293.66, 0.16, "sine", 0.04);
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
	} else if (busy && currentMode === "starlight" && starlightStartMs > 0) {
		playStarlightScore(
			starlightScale,
			Math.max(0, (performance.now() - starlightStartMs) / 1000),
		);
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

const BOOK_PREFETCH_URLS = [
	VESPERA_BACKDROPS.parchment,
	VESPERA_BACKDROPS.sanctum,
	...VESPERA_ROLES.map((r) => r.bookImg),
];

let curtain: HTMLElement | null = null;
let abortGate: (() => void) | null = null;
let warming = false;
let pinned: HTMLImageElement[] = [];

function getNormalizedPath(): string {
	return window.location.pathname.replace(/\/+$/, "") || "/";
}

function getNetworkInfo(): NetworkInfoLike | undefined {
	return (navigator as Navigator & { connection?: NetworkInfoLike }).connection;
}

function shouldSkipWarm(): boolean {
	const conn = getNetworkInfo();
	if (conn?.saveData) return true;
	if (/2g/i.test(conn?.effectiveType || "")) return true;
	return false;
}

function warm() {
	if (warming || getNormalizedPath() !== "/" || shouldSkipWarm()) return;
	warming = true;
	const run = async () => {
		for (const url of BOOK_PREFETCH_URLS) {
			if (busy || document.hidden || getNormalizedPath() !== "/" || shouldSkipWarm()) {
				warming = false;
				return;
			}
			const pic = new Image() as PriorityImage;
			pic.fetchPriority = "low";
			pic.src = url;
			await pic.decode?.().catch(() => {});
		}
	};
	const ric = (
		window as Window & {
			requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
		}
	).requestIdleCallback;
	if (typeof ric === "function") {
		ric(() => {
			void run();
		});
	} else {
		window.setTimeout(() => {
			void run();
		}, 900);
	}
}

function reveal() {
	const old = curtain;
	curtain = null;
	if (old) {
		old.classList.add("lift");
		window.setTimeout(() => old.remove(), 240);
	}
}

function endGate() {
	abortGate?.();
	abortGate = null;
	if (window.__anBootPreload) {
		window.__anBootPreload.aborted = true;
		window.__anBootPreload.onProgress = null;
		window.__anBootPreload.pinned = [];
		window.__anBootPreload = undefined;
	}
	pinned = [];
	const earlyGate = document.getElementById("an-boot-gate");
	if (earlyGate && earlyGate !== curtain) {
		earlyGate.classList.add("lift");
		window.setTimeout(() => earlyGate.remove(), 240);
	}
	reveal();
	document.documentElement.classList.remove(
		"projecting",
		"starting",
		"cinema-active",
		"cinema-revealing",
	);
	window.releaseNeon?.();
	requestAnimationFrame(() => {
		requestAnimationFrame(() => {
			if (busy) return;
			document.documentElement.classList.remove("is-transition-busy");
			try {
				window.sakuraManager?.resume?.();
			} catch {}
			try {
				window.dispatchEvent(new Event("afterneon:cinema-end"));
				window.dispatchEvent(new Event("afterneon:transition-end"));
			} catch {}
		});
	});
	warm();
}

function instrument(variant: "cyber" | "gold" | "starlight"): string {
	const repeat = (n: number, fn: (i: number) => string) =>
		Array.from({ length: n }, (_, i) => fn(i)).join("");
	const ring = (r: number, style = "") => `<circle r="${r}" ${style}/>`;
	const star =
		'<path fill="currentColor" d="M0 -50 Q3 -5 33 0 Q3 5 0 50 Q-3 5 -33 0 Q-3 -5 0 -50"/>';
	const art =
		variant === "gold"
			? `<g class="orbit">${ring(137)}${ring(132)}${repeat(12, (i) => `<ellipse rx="32" ry="63" cy="-55" transform="rotate(${i * 30})"/>`)}</g>` +
				`<g class="turn">${ring(102)}${ring(96, 'stroke-dasharray="1 4"')}${repeat(8, (i) => `<path transform="rotate(${45 * i})" d="M0 -145 L5 -124 L0 -114 L-5 -124Z" fill="currentColor"/>`)}</g>` +
				`<circle r="54" fill="#17110e"/>${ring(48)}${star}`
			: variant === "starlight"
				? `<g class="turn">${ring(136, 'stroke-dasharray="64 16 6 10" stroke-width="2"')}${repeat(24, (i) => `<line x1="0" y1="${i % 2 === 0 ? -144 : -138}" x2="0" y2="-126" transform="rotate(${i * 15})" stroke-width="${i % 6 === 0 ? 1.8 : 0.7}"/>`)}</g>` +
					`<g class="orbit">${ring(98, 'stroke-dasharray="12 8"')}${repeat(6, (i) => `<path d="M-24 -94 L56 -56" transform="rotate(${i * 60})" opacity=".8"/>`)}</g>` +
					`<circle r="44" fill="#070b1a"/>${ring(38)}${star}`
				: `<g class="turn">${ring(134, 'stroke-dasharray="95 24 4 8" stroke-width="3"')}${ring(122, 'stroke-dasharray="1 5"')}</g>` +
					`<g class="orbit">${ring(90, 'stroke-dasharray="88 54"')}<path d="M0 0L-89 -89A126 126 0 0 1 0 -126Z" fill="url(#an-gate-sweep)" stroke="none"/><path d="M0 0V-128"/><circle cy="-125" r="3" fill="white"/></g>` +
					`<path d="M-155 0H-34M34 0H155M0 -155V-34M0 34V155" opacity=".56"/>${ring(27)}<path fill="currentColor" d="M-17 12L-4 -12H3L-10 12ZM-4 12L9 -12H16L3 12Z"/>`;
	return `<svg viewBox="-160 -160 320 320" fill="none" stroke="currentColor" stroke-width=".8" aria-hidden="true"><defs><linearGradient id="an-gate-sweep"><stop stop-color="currentColor" stop-opacity="0"/><stop offset="1" stop-color="currentColor" stop-opacity=".5"/></linearGradient></defs>${ring(149, 'opacity=".3"')}${art}</svg>`;
}

async function prepare(
	urls: string[],
	mode: "boot" | "portal" | "back" | "starlight",
	id: number,
	targetUrl?: string,
): Promise<any | null> {
	const needsGsap = mode !== "starlight";
	const variant: "cyber" | "gold" | "starlight" =
		mode === "starlight" ? "starlight" : mode === "boot" ? "cyber" : "gold";
	const total = urls.length + (needsGsap ? 1 : 0);
	const earlyPanel =
		mode === "boot" ? document.getElementById("an-boot-gate") : null;
	const earlyPreload =
		mode === "boot" && window.__anBootPreload && !window.__anBootPreload.aborted
			? window.__anBootPreload
			: null;

	// Only hide underlying page immediately if an opaque early boot gate is already mounted;
	// otherwise wait until .signalGate mounts (or cinema mounts opaque) to eliminate 100-350ms blank flashes.
	if (earlyPanel) {
		document.documentElement.classList.add("projecting");
	}
	document.documentElement.style.overflow = "hidden";

	let count = earlyPreload ? earlyPreload.count : 0;
	let gsapDone = !needsGsap;
	let stopped = false;
	let timer: number | undefined;
	let show: number | undefined;

	const stop = new Promise<null>((resolve) => {
		abortGate = () => resolve(null);
		timer = window.setTimeout(() => abortGate?.(), 9500);
	});

	let panel: HTMLElement;
	if (earlyPanel) {
		panel = earlyPanel;
		curtain = earlyPanel;
	} else {
		panel = document.createElement("section");
		const gateClass =
			variant === "gold"
				? " gilded"
				: variant === "starlight"
					? " starlight"
					: "";
		panel.className = `signalGate${gateClass}`;
		panel.setAttribute("role", "status");
		const headTxt =
			variant === "gold"
				? "M C C C L X X V I I　 /　 ARCHIVUM"
				: variant === "starlight"
					? "STARLIGHT — 2027　 /　 35MM REEL"
					: "NC — 2077　 /　 UPLINK  01";
		const titleHtml =
			variant === "gold"
				? "CODEX VESPERA"
				: variant === "starlight"
					? "STARLIGHT <i>//</i> REEL"
					: "AFTER <i>//</i> NEON";
		const subTxt =
			variant === "gold"
				? "校准星轨 · 正在解封古卷"
				: variant === "starlight"
					? "校准焦距 · 预载并解码星海胶片"
					: "校准信号 · 正在接入夜之城";
		const footTxt =
			variant === "gold"
				? "✦　 STELLAE  ·  MEMORIA 　✦"
				: variant === "starlight"
					? "✦　 STARLIGHT CINEMA · 2027 　✦"
					: "LINK PROTOCOL　 //　 NIGHT CITY";
		panel.innerHTML = `<header>${headTxt}</header><button type="button" aria-label="跳过加载">跳过 ›</button><article>${instrument(variant)}<h2>${titleHtml}</h2><p>${subTxt}</p><div><b></b></div><output aria-live="polite"></output></article><footer>${footTxt}</footer>`;
		panel.querySelector("button")?.addEventListener("click", () => {
			if (id === sequenceId) finishCinema();
		});
	}

	const barEl = panel.querySelector<HTMLElement>("b");
	const outEl = panel.querySelector<HTMLElement>("output");
	const unitLabel =
		variant === "gold"
			? "　·　印记"
			: variant === "starlight"
				? "　·　胶片"
				: "　·　同步";
	const update = () => {
		const doneCount = Math.min(
			total,
			(earlyPreload ? earlyPreload.count : count) + (needsGsap && gsapDone ? 1 : 0),
		);
		if (barEl) barEl.style.transform = `scaleX(${total > 0 ? doneCount / total : 1})`;
		if (outEl) {
			outEl.textContent = `${String(doneCount).padStart(2, "0")}  /  ${String(total).padStart(2, "0")}${unitLabel}`;
		}
	};
	update();

	if (earlyPreload) {
		earlyPreload.onProgress = () => {
			if (!stopped && id === sequenceId) update();
		};
	}

	if (!earlyPanel) {
		show = window.setTimeout(
			() => {
				if (stopped || !busy || id !== sequenceId) return;
				curtain = panel;
				document.body.append(panel);
				document.documentElement.classList.add("projecting");
			},
			mode === "back" ? 350 : 100,
		);
	}

	// Preload destination HTML via Swup concurrently while assets decode
	if (targetUrl && typeof window.swup?.preload === "function") {
		try {
			void window.swup.preload(targetUrl).catch(() => {});
		} catch {}
	}

	try {
		let loads: Promise<void>[];
		if (earlyPreload) {
			pinned.push(...earlyPreload.pinned);
			loads = earlyPreload.promises;
		} else {
			loads = urls.map(async (url) => {
				if (stopped) return;
				const pic = new Image() as PriorityImage;
				pinned.push(pic);
				pic.fetchPriority = "high";
				pic.src = url;
				if (typeof pic.decode === "function") {
					await pic.decode();
				} else {
					await new Promise<void>((resolve, reject) => {
						pic.onload = () => resolve();
						pic.onerror = () => reject(new Error(`Image load failed: ${url}`));
					});
				}
				if (stopped || id !== sequenceId) return;
				count += 1;
				update();
			});
		}

		const engine = needsGsap
			? import("gsap").then((m) => {
					if (!stopped && id === sequenceId) {
						gsapDone = true;
						update();
					}
					return m.gsap;
				})
			: Promise.resolve(true);

		const result = await Promise.race([stop, Promise.all([engine, ...loads])]);
		if (!result || !busy || id !== sequenceId) return null;
		return result[0];
	} catch {
		return null;
	} finally {
		stopped = true;
		if (earlyPreload) earlyPreload.onProgress = null;
		if (show !== undefined) window.clearTimeout(show);
		if (timer !== undefined) window.clearTimeout(timer);
	}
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
		<path d="${arch}" stroke="#030008" stroke-opacity=".55" stroke-width="10"/>
		<path d="${arch}" stroke-width="4"/>
		<path d="${arch}" transform="translate(6 7) scale(.943 .97)"/>
		<path d="M4 425V114M206 425V114M0 134H24M186 134H210" stroke-width="2"/>
	</svg></div>`;
}

function buildHighwayMarkup(): string {
	const bar =
		"<span>AN — 2077</span><i></i><span>NIGHT CITY　 /　 04 SIGNALS</span><i></i><span>接 入 夜 之 城</span>";
	// Project the streaks from the vanishing point once. Only their transforms animate.
	const rays = list(28, (i) => {
		const x = (i % 2 ? 0.9 : -0.9) * window.innerWidth;
		const y = (i % 3 === 0 ? -1 : 1) * (0.03 + rng(i + 3) * 0.53) * window.innerHeight;
		const color = ["#eaffff", "#ff2d32", "#4acbff", "#3e64ff"][i % 4];
		const length = Math.hypot(x, y) * 0.16;
		return `<i style="width:${length.toFixed(1)}px;height:${(0.6 + 3 * rng(i)).toFixed(2)}px;background:${color};--angle:${Math.atan2(y, x)}rad;--delay:${i * 29}ms"></i>`;
	});
	const slices = VESPERA_ROLES.map(
		(role, i) =>
			`<div class="an-slice"><div class="an-slice-pos" style="--x:${role.slice[0] / 100};--y:${role.slice[1] / 100}"><img src="${role.cityImg}" alt=""></div><label><small>0${i + 1}　//</small>${role.name}</label></div>`,
	).join("");

	return (
		bgLayer(VESPERA_BACKDROPS.highway, "an-road") +
		`<div class="an-full an-shutter"></div>
		<div class="an-full an-drive">${rays}</div>
		<div class="an-sweepLine"></div>
		<div class="an-introID">NIGHT CITY　//　2077</div>
		<div class="an-full an-wave"></div>
		<div class="an-bigType an-typeOutline">AFTER</div>
		<div class="an-full an-tech">
			<div class="an-film top">${bar}</div>
			<div class="an-film">${bar}</div>
			<div class="an-locator">+　PACIFIC　 /　 LOCAL FEED</div>
			<div class="an-switch">NETWORK　/　2077　 ◢</div>
		</div>
		<div class="an-bigType an-cutText" style="background-image:url('${VESPERA_BACKDROPS.highway}')">AFTER</div>
		<div class="an-full an-gallery" style="background:#04060d">
			<div class="an-full an-strips">${slices}</div>
			<div class="an-film top">${bar}</div>
			<div class="an-film">${bar}</div>
		</div>
		<div class="an-full an-blades"><div></div><div></div><div></div><div></div></div>
		<div class="an-full an-center an-brandShot">
			<div class="an-wordmark"><span>AFTER</span><em><i></i><i></i></em><span>NEON</span></div>
			<div class="an-subtitle">夜 之 城　 /　 2077</div>
		</div>
		<div class="an-full an-grain"></div>`
	);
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

function buildStarlightReelMarkup(destLabel: string): string {
	const panels = [
		{
			code: "REEL 01 // 16:9",
			title: "哥特圣堂 · 圣光",
			sub: "STARLIGHT CINEMA",
			img: STARLIGHT_ASSETS.cathedral,
		},
		{
			code: "REEL 02 // 16:9",
			title: "金色钟楼 · 星轨",
			sub: "STARLIGHT CINEMA",
			img: STARLIGHT_ASSETS.clocktower,
		},
		{
			code: "REEL 03 // 2K",
			title: "黑蕾丝 · 鎏金猫眼",
			sub: "DARK EDITORIAL",
			img: STARLIGHT_ASSETS.blackLace,
		},
		{
			code: "REEL 04 // 2K",
			title: "哥特拱窗 · 瀑布白裙",
			sub: "DARK EDITORIAL",
			img: STARLIGHT_ASSETS.waterfallGown,
		},
	];

	const streaks = list(18, (i) => {
		const ang = (i / 18) * Math.PI * 2 + 0.14;
		const col = ["#e0f2fe", "#a78bfa", "#67e8f9", "#fde68a"][i % 4];
		const w = 110 + (i % 4) * 52;
		return `<i class="sr-streak" data-ang="${ang.toFixed(3)}" style="width:${w}px;height:${1.2 + (i % 3) * 0.9}px;background:${col};opacity:0"></i>`;
	});

	const motes = list(14, (i) => {
		const left = 7 + ((i * 17 + 9) % 86);
		const top = 16 + ((i * 21 + 13) % 68);
		const sz = 5 + (i % 4) * 2.5;
		return `<i class="sr-mote" data-mote="${i}" style="left:${left}%;top:${top}%;width:${sz}px;height:${sz}px;opacity:0"></i>`;
	});

	const outerTicks = list(
		24,
		(i) =>
			`<line x1="0" y1="${i % 2 === 0 ? -236 : -228}" x2="0" y2="-214" transform="rotate(${i * 15})" stroke="${i % 6 === 0 ? "#fde68a" : "#67e8f9"}" stroke-width="${i % 6 === 0 ? 1.8 : 0.8}"/>`,
	);

	const innerBlades = list(
		6,
		(i) =>
			`<path d="M-40 -148 L96 -92" transform="rotate(${i * 60})" stroke="#c4b5fd" stroke-width="1" stroke-opacity="0.72"/>`,
	);

	return `<div class="sr-layer">
		<div class="sr-backdrop" data-el="backdrop">
			<img class="sr-obs-img" data-el="obsImg" src="${STARLIGHT_ASSETS.observatory}" alt="" />
			<div class="sr-obs-veil" data-el="obsVeil"></div>
		</div>
		<div class="sr-flare-h" data-el="flareH" style="opacity:0"></div>
		<div class="sr-flare-v" data-el="flareV" style="opacity:0"></div>
		<div class="sr-leader-id" data-el="leaderId" style="opacity:0">STARLIGHT REEL // 35MM ANAMORPHIC · 2027</div>
		<div class="sr-prism-wave" data-el="prismWave" style="opacity:0"></div>
		<div class="sr-big-type sr-type-outline" data-el="typeOut" style="opacity:0">CINEMA</div>
		<div class="sr-big-type sr-type-cut" data-el="typeCut" style="opacity:0;background-image:url('${STARLIGHT_ASSETS.cathedral}')">STARLIGHT</div>
		<div class="sr-quartet-stage" data-el="quartet">
			${panels
				.map(
					(p, i) => `<div class="sr-film-panel" data-panel="${i}" style="opacity:0">
						<img data-pimg="${i}" src="${p.img}" alt="${p.title}" />
						<div class="sr-film-meta" data-pmeta="${i}">
							<small>${p.code}</small>
							<strong>${p.title}</strong>
							<em>${p.sub}</em>
						</div>
					</div>`,
				)
				.join("")}
		</div>
		<div class="sr-streaks">${streaks}</div>
		<div class="sr-aperture-wrap" data-el="aperture" style="opacity:0">
			<svg class="sr-aperture-svg" data-el="ringOut" viewBox="-260 -260 520 520" fill="none">
				<circle r="222" stroke="#67e8f9" stroke-opacity="0.45" stroke-width="0.9"/>
				<circle r="196" stroke="#a78bfa" stroke-opacity="0.55" stroke-width="0.8" stroke-dasharray="3 8"/>
				${outerTicks}
			</svg>
			<svg class="sr-aperture-svg" data-el="ringIn" viewBox="-260 -260 520 520" fill="none">
				<circle r="154" stroke="#fde68a" stroke-opacity="0.7" stroke-width="1"/>
				<circle r="118" stroke="#67e8f9" stroke-opacity="0.38" stroke-width="0.8" stroke-dasharray="8 6"/>
				${innerBlades}
			</svg>
		</div>
		${motes}
		<div class="sr-climax-brand" data-el="brand" style="opacity:0">
			<div class="sr-wordmark">
				<span data-el="wmL">STARLIGHT</span>
				<em><i data-el="wmSlash1"></i><i data-el="wmSlash2"></i></em>
				<span data-el="wmR">REEL</span>
			</div>
			<div class="sr-climax-sub" data-el="wmSub">${destLabel}　·　星 海 胶 片 2027</div>
		</div>
		<div class="sr-rail sr-rail--top" data-el="railTop">
			<span>STARLIGHT — 2027</span>
			<i class="sr-sprockets"></i>
			<span>35MM · 34 FRAMES</span>
			<i class="sr-sprockets"></i>
			<span>星 海 映 像</span>
		</div>
		<div class="sr-rail sr-rail--bot" data-el="railBot">
			<span>AFTER // NEON</span>
			<i class="sr-sprockets"></i>
			<span>DECODED · 120FPS</span>
			<i class="sr-sprockets"></i>
			<span>REC ● 2K</span>
		</div>
		<div class="sr-hud-tl" data-el="hudTl" style="opacity:0">+ OBSERVATORY / REEL FEED</div>
		<div class="sr-hud-br" data-el="hudBr" style="opacity:0">SCENE 2027 / 34 FRAMES ◢</div>
		<div class="sr-shutter-top" data-el="shutTop" style="opacity:0"></div>
		<div class="sr-shutter-bot" data-el="shutBot" style="opacity:0"></div>
	</div>`;
}

function resolveGalleryDestLabel(targetUrl?: string): string {
	const p = (targetUrl || window.location.pathname).replace(/\/+$/, "") || "/gallery";
	if (p.includes("gemini-dark-editorial-2027")) return "DARK EDITORIAL VAULT // 14 FRAMES";
	if (p.includes("gemini-starlight-cinema-2027")) return "STARLIGHT CINEMA // 20 FRAMES";
	if (p.includes("winter-snow-2026")) return "WINTER SNOW 2026 // ARCHIVE";
	if (p.includes("codex-vespera-1377")) return "CODEX VESPERA // 1377 PLATES";
	return "STARLIGHT GALLERY // 2027";
}

function finishCinema() {
	if (!busy) return;
	busy = false;
	starlightStartMs = 0;
	for (const tid of starlightTimers.splice(0)) {
		window.clearTimeout(tid);
	}
	for (const a of starlightAnims.splice(0)) {
		try {
			a.cancel();
		} catch {}
	}
	endGate();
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
		overlayRoot.classList.remove("an-closing", "is-starlight");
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
	mode: "boot" | "portal" | "back" | "starlight",
	targetUrl?: string,
	starlightOpts?: { compact?: boolean; destLabel?: string },
) {
	if (busy) {
		if (currentMode === mode && pendingTargetUrl === targetUrl) return;
		finishCinema();
	}
	const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	if (reduced) {
		window.releaseNeon?.();
		if (targetUrl) navigateBehindCurtain(targetUrl);
		return;
	}

	const root = ensureOverlay();
	const fx = root.querySelector<HTMLElement>(".an-fx");
	const prog = root.querySelector<HTMLElement>(".an-progress");
	const soundBtn = root.querySelector<HTMLButtonElement>(".an-sound-btn");
	if (!fx || !prog) return;

	const id = ++sequenceId;
	currentMode = mode;
	busy = true;
	pendingTargetUrl = targetUrl;
	const currentOverflow = document.documentElement.style.overflow;
	prevOverflow = currentOverflow === "hidden" ? "" : currentOverflow;
	// Pause site ambient loops (LivingBackground video, Sakura canvas, FooterOrbit, GeminiPet)
	document.documentElement.classList.add("is-transition-busy");
	window.__afterneonLivingBg?.setPaused?.(true);
	window.sakuraManager?.pause?.();
	try {
		window.dispatchEvent(new Event("afterneon:cinema-start"));
		window.dispatchEvent(new Event("afterneon:transition-start"));
	} catch {}
	pauseLivingVideos();

	const isGold = mode === "portal" || mode === "back";
	const isStarlight = mode === "starlight";
	root.classList.toggle("is-gold", isGold);
	root.classList.toggle("is-starlight", isStarlight);
	root.classList.remove("an-closing");
	if (soundBtn) {
		soundBtn.hidden = mode === "back";
		soundBtn.textContent = `音效 ${soundEnabled ? "开" : "关"}`;
		soundBtn.setAttribute("aria-pressed", String(soundEnabled));
	}

	const preloadUrls =
		mode === "boot"
			? [VESPERA_BACKDROPS.highway, ...VESPERA_ROLES.map((r) => r.cityImg)]
			: mode === "portal"
				? [
						VESPERA_BACKDROPS.parchment,
						VESPERA_BACKDROPS.sanctum,
						...VESPERA_ROLES.map((r) => r.bookImg),
					]
				: mode === "starlight"
					? [
							STARLIGHT_ASSETS.observatory,
							STARLIGHT_ASSETS.cathedral,
							STARLIGHT_ASSETS.clocktower,
							STARLIGHT_ASSETS.blackLace,
							STARLIGHT_ASSETS.waterfallGown,
						]
					: [
							VESPERA_BACKDROPS.sanctum,
							...(targetUrl?.includes("night-city")
								? ["/assets/images/cyberpunk/night-city-map-2077.webp"]
								: []),
						];

	const gsap = await prepare(preloadUrls, mode, id, targetUrl);
	if (!gsap) {
		if (busy && id === sequenceId) finishCinema();
		return;
	}

	if (!busy || id !== sequenceId) return;

	document.documentElement.style.overflow = "hidden";
	document.documentElement.classList.add("projecting", "cinema-active");
	document.documentElement.classList.remove("cinema-revealing");
	root.hidden = false;
	fx.style.cssText = "";

	// =========================================================================
	// STARLIGHT REEL (100% GPU WAAPI · 5.20s Full / 2.40s Compact)
	// =========================================================================
	if (mode === "starlight") {
		const destLabel =
			starlightOpts?.destLabel || resolveGalleryDestLabel(targetUrl);
		fx.innerHTML = buildStarlightReelMarkup(destLabel);
		root.style.opacity = "1";
		root.style.clipPath = "none";

		await new Promise<void>((done) =>
			requestAnimationFrame(() => requestAnimationFrame(() => done())),
		);
		if (!busy || id !== sequenceId) return;

		const fullMs = 5200;
		const totalMs = starlightOpts?.compact ? 2400 : fullMs;
		const scale = totalMs / fullMs;
		starlightScale = scale;
		starlightStartMs = performance.now();
		const ms = (v: number) => Math.round(v * scale);

		const waapi = (
			el: Element | null,
			keyframes: Keyframe[],
			opts: KeyframeAnimationOptions,
		) => {
			if (!el) return null;
			const a = el.animate(keyframes, { fill: "both", ...opts });
			starlightAnims.push(a);
			return a;
		};

		const q = (name: string) => fx.querySelector(`[data-el="${name}"]`);

		reveal();
		playStarlightScore(scale, 0);

		waapi(
			prog,
			[{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
			{ duration: totalMs, easing: "linear" },
		);

		// Beat 1 (0.00-0.62s): Observatory bloom + focal axes
		waapi(
			q("backdrop"),
			[
				{ opacity: 0 },
				{ opacity: 1, offset: 0.07 },
				{ opacity: 1, offset: 0.88 },
				{ opacity: 0 },
			],
			{ duration: ms(4620) },
		);
		waapi(
			q("obsImg"),
			[
				{ transform: "scale3d(1.01,1.01,1)", opacity: 0 },
				{ transform: "scale3d(1.10,1.10,1)", opacity: 0.48, offset: 0.18 },
				{ transform: "scale3d(1.24,1.24,1)", opacity: 0.32 },
			],
			{ duration: ms(4520), easing: "ease-out" },
		);
		waapi(
			q("flareH"),
			[
				{ transform: "scaleX(0)", opacity: 0 },
				{ transform: "scaleX(1)", opacity: 1, offset: 0.62 },
				{ transform: "scaleX(1.04)", opacity: 0 },
			],
			{
				duration: ms(580),
				delay: ms(40),
				easing: "cubic-bezier(0.16, 1, 0.3, 1)",
			},
		);
		waapi(
			q("flareV"),
			[
				{ transform: "scaleY(0)", opacity: 0 },
				{ transform: "scaleY(1)", opacity: 0.9, offset: 0.62 },
				{ transform: "scaleY(1)", opacity: 0 },
			],
			{
				duration: ms(540),
				delay: ms(80),
				easing: "cubic-bezier(0.16, 1, 0.3, 1)",
			},
		);
		waapi(
			q("leaderId"),
			[
				{ opacity: 0, transform: "translate3d(0, 14px, 0)" },
				{ opacity: 1, transform: "translate3d(0, 0, 0)", offset: 0.36 },
				{ opacity: 1, transform: "translate3d(0, 0, 0)", offset: 0.72 },
				{ opacity: 0, transform: "translate3d(0, -6px, 0)" },
			],
			{ duration: ms(600), delay: ms(80) },
		);

		// Beat 2 (0.54-1.56s): Indigo Prism Wave + Opposing Monumental Type
		waapi(
			q("prismWave"),
			[
				{ transform: "skewY(-7deg) translate3d(0, 115%, 0)", opacity: 0.96 },
				{
					transform: "skewY(-7deg) translate3d(0, 0%, 0)",
					opacity: 0.9,
					offset: 0.42,
				},
				{ transform: "skewY(-7deg) translate3d(0, -108%, 0)", opacity: 0 },
			],
			{
				duration: ms(1060),
				delay: ms(520),
				easing: "cubic-bezier(0.16, 1, 0.3, 1)",
			},
		);
		waapi(
			q("typeOut"),
			[
				{
					opacity: 0,
					transform: "translate3d(-115%, -38%, 0) skewX(-10deg)",
				},
				{
					opacity: 0.85,
					transform: "translate3d(-44%, -50%, 0) skewX(-10deg)",
					offset: 0.68,
				},
				{
					opacity: 0,
					transform: "translate3d(-24%, -58%, 0) skewX(-10deg)",
				},
			],
			{
				duration: ms(980),
				delay: ms(560),
				easing: "cubic-bezier(0.16, 1, 0.3, 1)",
			},
		);
		waapi(
			q("typeCut"),
			[
				{
					opacity: 0,
					transform:
						"translate3d(38%, -50%, 0) skewX(-10deg) scale3d(0.84, 0.84, 1)",
				},
				{
					opacity: 1,
					transform:
						"translate3d(-50%, -50%, 0) skewX(-10deg) scale3d(0.95, 0.95, 1)",
					offset: 0.62,
				},
				{
					opacity: 0,
					transform:
						"translate3d(-50%, -50%, 0) skewX(-10deg) scale3d(1.0, 1.0, 1)",
				},
			],
			{
				duration: ms(960),
				delay: ms(590),
				easing: "cubic-bezier(0.16, 1, 0.3, 1)",
			},
		);

		// 35mm Sprocket Rails + HUD
		waapi(
			q("railTop"),
			[
				{ transform: "translate3d(0, -100%, 0)" },
				{ transform: "translate3d(0, 0, 0)", offset: 0.1 },
				{ transform: "translate3d(0, 0, 0)", offset: 0.9 },
				{ transform: "translate3d(0, -100%, 0)" },
			],
			{ duration: ms(4160), delay: ms(600) },
		);
		waapi(
			q("railBot"),
			[
				{ transform: "translate3d(0, 100%, 0)" },
				{ transform: "translate3d(0, 0, 0)", offset: 0.1 },
				{ transform: "translate3d(0, 0, 0)", offset: 0.9 },
				{ transform: "translate3d(0, 100%, 0)" },
			],
			{ duration: ms(4160), delay: ms(600) },
		);
		waapi(
			q("hudTl"),
			[
				{ opacity: 0, transform: "translate3d(-24px,0,0)" },
				{ opacity: 1, transform: "translate3d(0,0,0)", offset: 0.12 },
				{ opacity: 1, offset: 0.85 },
				{ opacity: 0 },
			],
			{ duration: ms(3400), delay: ms(760) },
		);
		waapi(
			q("hudBr"),
			[
				{ opacity: 0, transform: "translate3d(24px,0,0)" },
				{ opacity: 1, transform: "translate3d(0,0,0)", offset: 0.12 },
				{ opacity: 1, offset: 0.85 },
				{ opacity: 0 },
			],
			{ duration: ms(3400), delay: ms(820) },
		);

		// Beat 3 (1.34-3.50s): Single-timeline 4-panel symmetrical 3D filmstrip quartet
		waapi(
			q("quartet"),
			[
				{ transform: "scale3d(0.92, 0.92, 1)" },
				{ transform: "scale3d(1.03, 1.03, 1)" },
			],
			{ duration: ms(1820), delay: ms(1380), easing: "ease-out" },
		);
		const rotIn = [-46, -20, 20, 46];
		const rotOut = [40, 20, -20, -40];
		const holdEndGlobal = ms(2920);
		const exitEndGlobal = ms(3500);
		fx.querySelectorAll("[data-panel]").forEach((panel, i) => {
			const enterY = i % 2 === 0 ? 96 : -96;
			const exitX = (i - 1.5) * 195;
			const startAt = ms(1340 + i * 95);
			const dur = Math.max(200, exitEndGlobal - startAt);
			const inEndOff = Math.min(0.45, Math.max(0.15, ms(620) / dur));
			const outStartOff = Math.min(
				0.86,
				Math.max(inEndOff + 0.12, (holdEndGlobal - startAt) / dur),
			);
			waapi(
				panel,
				[
					{
						opacity: 0,
						transform: `translate3d(0, ${enterY}%, 0) rotateY(${rotIn[i]}deg)`,
						easing: "cubic-bezier(0.16, 1, 0.3, 1)",
					},
					{
						opacity: 1,
						transform: "translate3d(0, 0%, 0) rotateY(0deg)",
						offset: inEndOff,
						easing: "linear",
					},
					{
						opacity: 1,
						transform:
							"translate3d(0, 0%, 0) scale3d(1, 1, 1) rotateY(0deg)",
						offset: outStartOff,
						easing: "cubic-bezier(0.55, 0.055, 0.675, 0.19)",
					},
					{
						opacity: 0,
						transform: `translate3d(${exitX}%, 0, 0) scale3d(1.26, 1.26, 1) rotateY(${rotOut[i]}deg)`,
					},
				],
				{ duration: dur, delay: startAt },
			);
			const pImg = panel.querySelector(`[data-pimg="${i}"]`);
			waapi(
				pImg,
				[
					{ transform: "scale3d(1.18, 1.18, 1)" },
					{ transform: "scale3d(1.0, 1.0, 1)" },
				],
				{ duration: ms(1650), delay: ms(1380 + i * 65), easing: "ease-out" },
			);
		});

		// Beat 4 (3.12-4.68s): Streaks + Dual Counter-Rotating Starlight Aperture + Climax Wordmark
		fx.querySelectorAll(".sr-streak").forEach((s, i) => {
			const ang = Number(s.getAttribute("data-ang") || 0);
			waapi(
				s,
				[
					{
						transform: `rotate(${ang}rad) translate3d(0,0,0) scaleX(0)`,
						opacity: 0,
					},
					{
						transform: `rotate(${ang}rad) translate3d(140px,0,0) scaleX(1)`,
						opacity: 0.95,
						offset: 0.26,
					},
					{
						transform: `rotate(${ang}rad) translate3d(700px,0,0) scaleX(0.5)`,
						opacity: 0,
					},
				],
				{
					duration: ms(820),
					delay: ms(3080 + i * 24),
					easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
				},
			);
		});
		waapi(
			q("aperture"),
			[
				{
					opacity: 0,
					transform: "translate3d(-50%, -50%, 0) scale3d(0.28, 0.28, 1)",
				},
				{
					opacity: 0.92,
					transform: "translate3d(-50%, -50%, 0) scale3d(1.0, 1.0, 1)",
					offset: 0.34,
				},
				{
					opacity: 0.52,
					transform: "translate3d(-50%, -50%, 0) scale3d(1.06, 1.06, 1)",
					offset: 0.78,
				},
				{
					opacity: 0,
					transform: "translate3d(-50%, -50%, 0) scale3d(1.24, 1.24, 1)",
				},
			],
			{
				duration: ms(1560),
				delay: ms(3140),
				easing: "cubic-bezier(0.16, 1, 0.3, 1)",
			},
		);
		waapi(
			q("ringOut"),
			[{ transform: "rotate(-92deg)" }, { transform: "rotate(12deg)" }],
			{
				duration: ms(1580),
				delay: ms(3140),
				easing: "cubic-bezier(0.2, 0.8, 0.3, 1)",
			},
		);
		waapi(
			q("ringIn"),
			[{ transform: "rotate(78deg)" }, { transform: "rotate(-28deg)" }],
			{
				duration: ms(1580),
				delay: ms(3140),
				easing: "cubic-bezier(0.2, 0.8, 0.3, 1)",
			},
		);
		fx.querySelectorAll("[data-mote]").forEach((m, i) => {
			waapi(
				m,
				[
					{ opacity: 0, transform: "translate3d(0, 52px, 0)" },
					{ opacity: 0.88, transform: "translate3d(0, -14px, 0)", offset: 0.48 },
					{ opacity: 0, transform: "translate3d(0, -80px, 0)" },
				],
				{ duration: ms(1550), delay: ms(2980 + i * 48), easing: "ease-out" },
			);
		});
		waapi(
			q("brand"),
			[
				{ opacity: 0, transform: "scale3d(0.92, 0.92, 1)" },
				{ opacity: 1, transform: "scale3d(1.0, 1.0, 1)", offset: 0.24 },
				{ opacity: 1, transform: "scale3d(1.06, 1.06, 1)", offset: 0.76 },
				{ opacity: 0, transform: "scale3d(1.26, 1.26, 1)" },
			],
			{
				duration: ms(1460),
				delay: ms(3220),
				easing: "cubic-bezier(0.16, 1, 0.3, 1)",
			},
		);
		waapi(
			q("wmL"),
			[
				{ transform: "translate3d(-125%, 0, 0)" },
				{ transform: "translate3d(0%, 0, 0)" },
			],
			{
				duration: ms(520),
				delay: ms(3220),
				easing: "cubic-bezier(0.16, 1, 0.3, 1)",
			},
		);
		waapi(
			q("wmR"),
			[
				{ transform: "translate3d(125%, 0, 0)" },
				{ transform: "translate3d(0%, 0, 0)" },
			],
			{
				duration: ms(520),
				delay: ms(3220),
				easing: "cubic-bezier(0.16, 1, 0.3, 1)",
			},
		);
		waapi(
			q("wmSlash1"),
			[
				{ transform: "skewX(-22deg) translate3d(0, -260%, 0)", opacity: 0 },
				{ transform: "skewX(-22deg) translate3d(0, 0%, 0)", opacity: 1 },
			],
			{
				duration: ms(380),
				delay: ms(3320),
				easing: "cubic-bezier(0.16, 1, 0.3, 1)",
			},
		);
		waapi(
			q("wmSlash2"),
			[
				{ transform: "skewX(-22deg) translate3d(0, 260%, 0)", opacity: 0 },
				{ transform: "skewX(-22deg) translate3d(0, 0%, 0)", opacity: 1 },
			],
			{
				duration: ms(380),
				delay: ms(3320),
				easing: "cubic-bezier(0.16, 1, 0.3, 1)",
			},
		);
		waapi(
			q("wmSub"),
			[
				{ opacity: 0, transform: "translate3d(0, 16px, 0)" },
				{ opacity: 1, transform: "translate3d(0, 0, 0)" },
			],
			{ duration: ms(460), delay: ms(3480) },
		);

		// Beat 5 (4.54-5.20s): Twin Opaque Anamorphic Shutters Parting
		waapi(
			q("shutTop"),
			[
				{ opacity: 0, transform: "translate3d(0, 0%, 0)" },
				{ opacity: 1, transform: "translate3d(0, 0%, 0)", offset: 0.05 },
				{ opacity: 1, transform: "translate3d(0, -104%, 0)" },
			],
			{
				duration: ms(660),
				delay: ms(4540),
				easing: "cubic-bezier(0.76, 0, 0.24, 1)",
			},
		);
		waapi(
			q("shutBot"),
			[
				{ opacity: 0, transform: "translate3d(0, 0%, 0)" },
				{ opacity: 1, transform: "translate3d(0, 0%, 0)", offset: 0.05 },
				{ opacity: 1, transform: "translate3d(0, 104%, 0)" },
			],
			{
				duration: ms(660),
				delay: ms(4540),
				easing: "cubic-bezier(0.76, 0, 0.24, 1)",
			},
		);

		// Atomic Swup swap behind the opaque backdrop at 1.80s
		if (targetUrl) {
			pendingNavTimer = window.setTimeout(() => {
				if (!busy || id !== sequenceId) return;
				const url = pendingTargetUrl;
				pendingTargetUrl = undefined;
				navigateBehindCurtain(url);
			}, ms(1800));
		}

		// Reveal destination underneath right as opaque twin shutters seal & prepare to part
		starlightTimers.push(
			window.setTimeout(() => {
				if (!busy || id !== sequenceId) return;
				document.documentElement.classList.add("cinema-revealing");
			}, ms(4460)),
		);

		starlightTimers.push(
			window.setTimeout(() => {
				if (!busy || id !== sequenceId) return;
				finishCinema();
			}, totalMs + 50),
		);
		return;
	}

	if (mode === "boot") {
		fx.innerHTML = buildHighwayMarkup();
	} else if (mode === "portal") {
		fx.innerHTML = buildPortalMarkup();
	} else {
		fx.innerHTML = bgLayer(VESPERA_BACKDROPS.sanctum, "an-sky");
	}

	const duration = mode === "back" ? 1.35 : mode === "portal" ? 5 : afterCast(5);
	const tl = gsap.timeline({
		paused: true,
		onComplete: () => finishCinema(),
	});
	timeline = tl;

	if (mode === "boot") {
		tl.fromTo("#an-cinema-root .an-road", { opacity: 0, scale: 1.01 }, { opacity: 1, scale: 1.08, duration: 0.56 }, 0)
			.fromTo("#an-cinema-root .an-sweepLine", { scaleX: 0 }, { scaleX: 1, duration: 0.34 }, 0.06)
			.fromTo("#an-cinema-root .an-introID", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.28 }, 0.08)
			.to("#an-cinema-root .an-introID, #an-cinema-root .an-sweepLine", { opacity: 0, duration: 0.14 }, 0.46)
			.fromTo("#an-cinema-root .an-wave", { yPercent: 110 }, { yPercent: 0, duration: 0.32, ease: "expo.out" }, 0.44)
			.fromTo("#an-cinema-root .an-tech", { opacity: 0 }, { opacity: 1, duration: 0.17 }, 0.57)
			.fromTo("#an-cinema-root .an-cutText", { xPercent: 58, yPercent: -50, skewX: -10 }, { xPercent: -52, yPercent: -50, skewX: -10, duration: 0.52, ease: "expo.out" }, 0.5)
			.fromTo("#an-cinema-root .an-typeOutline", { xPercent: -122, yPercent: 10, skewX: -10 }, { xPercent: -40, yPercent: -20, skewX: -10, duration: 0.85 }, 0.49)
			.to("#an-cinema-root .an-cutText", { scale: 1.28, duration: 0.35, ease: "power3.in" }, 0.98)
			.call(() => fx.querySelector(".an-gallery")?.classList.add("is-open"), [], 1.12)
			.fromTo("#an-cinema-root .an-slice", { yPercent: (i: number) => (i % 2 ? 118 : -118) }, { yPercent: 0, duration: 0.46, stagger: 0.094, ease: "expo.out" }, 1.09)
			.fromTo("#an-cinema-root .an-slice img", { scale: 1.18 }, { scale: 1, duration: 1.2, stagger: 0.05 }, 1.09)
			.fromTo("#an-cinema-root .an-slice label", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.25, stagger: 0.06 }, 1.4)
			.fromTo("#an-cinema-root .an-blades div", { yPercent: 103 }, { yPercent: -103, ease: "power2.inOut", duration: 0.68, stagger: 0.05 }, afterCast(1.96))
			.to("#an-cinema-root .an-wave, #an-cinema-root .an-bigType, #an-cinema-root .an-gallery, #an-cinema-root .an-tech", { opacity: 0, duration: 0.14 }, afterCast(2.35))
			.set("#an-cinema-root .an-shutter", { opacity: 0.1 }, afterCast(2.28))
			.to("#an-cinema-root .an-road", { scale: 1.96, duration: 1.27, ease: "power2.in" }, afterCast(2.28))
			.call(() => fx.querySelector(".an-drive")?.classList.add("is-active"), [], afterCast(2.32))
			.to("#an-cinema-root .an-shutter", { opacity: 1, duration: 0.45 }, afterCast(3.13))
			.fromTo("#an-cinema-root .an-wordmark span", { xPercent: (i: number) => (i ? 153 : -153) }, { xPercent: 0, duration: 0.48, ease: "expo.out" }, afterCast(3.19))
			.fromTo("#an-cinema-root .an-wordmark i", { yPercent: (i: number) => (i ? 300 : -300), opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.32 }, afterCast(3.28))
			.fromTo("#an-cinema-root .an-subtitle", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.4 }, afterCast(3.5))
			.to("#an-cinema-root .an-brandShot", { scale: 1.08, duration: 0.89 }, afterCast(3.34))
			.to("#an-cinema-root .an-brandShot", { scale: 3, opacity: 0, duration: 0.32, ease: "power3.in" }, afterCast(4.13))
			.call(() => {
				document.documentElement.classList.add("cinema-revealing");
			}, [], afterCast(4.24))
			.call(() => {
				root.classList.add("an-closing");
				root.style.clipPath = "inset(50% 0%)";
			}, [], afterCast(4.29));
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
			.set("#an-cinema-root .an-celestial, #an-cinema-root .an-legend", { xPercent: -50, yPercent: -50 }, 0)
			.fromTo("#an-cinema-root .an-celestial", { opacity: 0, scale: 0.28 }, { opacity: 1, scale: 1, duration: 0.61, ease: "expo.out" }, 3.19)
			.fromTo("#an-cinema-root .an-orbits", { rotation: -98, svgOrigin: "0 0" }, { rotation: 8, svgOrigin: "0 0", duration: 1.54, ease: "power2.out" }, 3.16)
			.to("#an-cinema-root .an-orbits", { opacity: 0.29, duration: 0.45 }, 3.48)
			.fromTo("#an-cinema-root .an-legend > *", { opacity: 0, y: 19 }, { opacity: 1, y: 0, stagger: 0.09, duration: 0.41, ease: "power3.out" }, 3.38)
			.to("#an-cinema-root .an-celestial, #an-cinema-root .an-legend", { scale: 1.23, opacity: 0, duration: 0.43, ease: "power3.in" }, 4.27)
			.call(() => {
				document.documentElement.classList.add("cinema-revealing");
			}, [], 4.35)
			.to(root, { opacity: 0, duration: 0.57, ease: "sine.inOut" }, 4.43);
	} else {
		tl.call(() => {
			document.documentElement.classList.add("cinema-revealing");
		}, [], 0.1)
			.to("#an-cinema-root .an-sky", { scale: 1.4, duration: 1.15 }, 0).to(
			root,
			{ clipPath: "inset(0% 50% 0% 50%)", duration: 0.86, ease: "power3.inOut" },
			0.16,
		);
	}

	tl.fromTo(prog, { scaleX: 0 }, { scaleX: 1, duration, ease: "none" }, 0);
	root.style.opacity = "1";
	root.style.clipPath = mode === "boot" ? "inset(0%)" : "none";

	await new Promise<void>((done) =>
		requestAnimationFrame(() => requestAnimationFrame(() => done())),
	);
	if (!busy || id !== sequenceId) return;

	if (targetUrl && mode === "back") {
		// Swap destination behind the opaque sanctum backdrop + wait 2 rAFs before parting the curtain
		const navUrl = pendingTargetUrl;
		pendingTargetUrl = undefined;
		await new Promise<void>((resolve) => {
			let done = false;
			const finishWait = () => {
				if (done) return;
				done = true;
				requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
			};
			const safety = window.setTimeout(finishWait, 420);
			const onReplaced = () => {
				window.clearTimeout(safety);
				finishWait();
			};
			if (window.swup?.hooks?.once) {
				window.swup.hooks.once("page:view", onReplaced);
			} else {
				document.addEventListener("swup:page:view", onReplaced, { once: true });
			}
			navigateBehindCurtain(navUrl);
		});
		if (!busy || id !== sequenceId) return;
	} else if (targetUrl && mode === "portal") {
		// Trigger Swup navigation at 3.65s (after the 4 heavy 3D gothic lancets exit at 3.51s)
		// so page rendering never competes with the 3D stained-glass rotation window.
		pendingNavTimer = window.setTimeout(() => {
			if (!busy || id !== sequenceId) return;
			const url = pendingTargetUrl;
			pendingTargetUrl = undefined;
			navigateBehindCurtain(url);
		}, 3650);
	}

	reveal();
	tl.play(0);

	if (mode !== "back") playScore(mode === "portal");
}

const api: CinemaAPI = {
	async playBoot(opts) {
		const force = Boolean(opts?.force);
		if (!force) {
			try {
				if (sessionStorage.getItem(BOOT_SESSION_KEY) === "1") {
					window.releaseNeon?.();
					return;
				}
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
	async playStarlightReel(targetUrl, opts) {
		await runSequence("starlight", targetUrl, opts);
	},
	skip: finishCinema,
	isPlaying: () => busy,
	isSoundEnabled: () => soundEnabled,
	toggleSound: toggleSoundInternal,
};

if (!window.__afterneonCinemaInit) {
	window.__afterneonCinemaInit = true;
	window.__afterneonCinema = api;

	window.addEventListener("keydown", (e) => {
		if (e.key === "Escape" && busy) finishCinema();
	});

	document.addEventListener("visibilitychange", () => {
		if (document.hidden && busy) finishCinema();
	});

	// Capture-phase click handler so Swup never navigates early while the loading gate is active.
	// Intercepts both explicit [data-cinema-action] triggers and ANY same-origin link to /before-neon/.
	document.addEventListener(
		"click",
		(ev) => {
			if (
				ev.defaultPrevented ||
				ev.button !== 0 ||
				ev.ctrlKey ||
				ev.metaKey ||
				ev.shiftKey ||
				ev.altKey
			) {
				return;
			}
			const target = ev.target as HTMLElement | null;
			const explicitTrigger = target?.closest<HTMLElement>("[data-cinema-action]");
			const anchorTrigger = !explicitTrigger
				? target?.closest<HTMLAnchorElement>("a[href]")
				: null;

			let action: string | null = null;
			let href = "";

			if (explicitTrigger) {
				if (explicitTrigger.getAttribute("target") === "_blank") return;
				action = explicitTrigger.getAttribute("data-cinema-action");
				href =
					explicitTrigger.getAttribute("href") ||
					explicitTrigger.getAttribute("data-cinema-href") ||
					"";
			} else if (anchorTrigger) {
				if (
					anchorTrigger.hasAttribute("data-cinema-ignore") ||
					anchorTrigger.getAttribute("target") === "_blank" ||
					anchorTrigger.hasAttribute("download")
				) {
					return;
				}
				const rawHref = anchorTrigger.getAttribute("href") || "";
				if (!rawHref || rawHref.startsWith("#")) return;
				try {
					const resolved = new URL(rawHref, window.location.origin);
					if (resolved.origin !== window.location.origin) return;
					const destPath = resolved.pathname.replace(/\/+$/, "") || "/";
					const curPath = getNormalizedPath();
					if (destPath === "/before-neon" && curPath !== "/before-neon") {
						action = "portal";
						href = resolved.pathname + resolved.search + resolved.hash;
					} else if (
						(destPath === "/gallery" || destPath.startsWith("/gallery/")) &&
						destPath !== curPath
					) {
						action =
							curPath === "/gallery" || curPath.startsWith("/gallery/")
								? "starlight-reel-compact"
								: "starlight-reel";
						href = resolved.pathname + resolved.search + resolved.hash;
					}
				} catch {
					return;
				}
			}

			if (!action) return;

			if (target?.closest("#nav-menu-panel")) {
				try {
					window.__fireflySetMobileMenuOpen?.(false);
				} catch {}
			}

			if (action === "boot-replay") {
				ev.preventDefault();
				ev.stopPropagation();
				ev.stopImmediatePropagation();
				void api.playBoot({ force: true });
			} else if (action === "portal") {
				ev.preventDefault();
				ev.stopPropagation();
				ev.stopImmediatePropagation();
				void api.playPortal(href || "/before-neon/");
			} else if (action === "return") {
				ev.preventDefault();
				ev.stopPropagation();
				ev.stopImmediatePropagation();
				void api.playReturn(href || "/night-city/");
			} else if (action === "starlight-reel" || action === "starlight-reel-compact") {
				ev.preventDefault();
				ev.stopPropagation();
				ev.stopImmediatePropagation();
				void api.playStarlightReel(href || undefined, {
					compact: action === "starlight-reel-compact",
				});
			}
		},
		true,
	);

	// Auto-play Night City cyber boot intro once per browser session on Homepage (/)
	const normalizedPath = getNormalizedPath();
	if (
		normalizedPath === "/" &&
		!window.location.search.includes("noboot=1") &&
		!window.__anBootSkipped
	) {
		void api.playBoot({ force: false });
	} else {
		window.releaseNeon?.();
	}

	if (normalizedPath === "/") {
		if (document.readyState === "complete") {
			if (!busy) warm();
		} else {
			window.addEventListener(
				"load",
				() => {
					if (!busy) warm();
				},
				{ once: true },
			);
		}
	}
}
