/* ==========================================================================
   AFTER // NEON · GSAP Cinema Engine
   - Night City 5.45s Cyber Boot Intro (once per session on /, replayable)
   - CODEX VESPERA 5.0s Gothic Lancet Portal Transition (into /before-neon/)
   - 1.35s Star-Curtain Return Transition (back to /night-city/ or /)
   ========================================================================== */

import { VESPERA_BACKDROPS, VESPERA_ROLES } from "@/data/vesperaData";

const BOOT_SESSION_KEY = "afterneon_boot_seen_v1";
const EXTRA_HOLD = 0.45;
const afterCast = (seconds: number) => seconds + EXTRA_HOLD;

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

function buildHighwayMarkup(): string {
	const bar =
		"<span>AN — 2077</span><i></i><span>NIGHT CITY　 /　 04 SIGNALS</span><i></i><span>接 入 夜 之 城</span>";
	const rays = list(44, (i) => {
		const x = i % 2 ? 1400 : -400;
		const y = 620 + (i % 3 === 0 ? -1 : 1) * (30 + rng(i + 3) * 530);
		const color = ["#eaffff", "#ff2d32", "#4acbff", "#3e64ff"][i % 4];
		return `<path d="M500 620L${x} ${y}" stroke="${color}" stroke-width="${(0.6 + 3 * rng(i)).toFixed(2)}" pathLength="1" stroke-dasharray=".16 1" stroke-dashoffset=".16"/>`;
	});
	const slices = VESPERA_ROLES.map(
		(role, i) =>
			`<div class="an-slice"><img src="${role.cityImg}" alt="" style="--x:-${role.slice[0]}%;--y:-${role.slice[1]}%"><label><small>0${i + 1}　//</small>${role.name}</label></div>`,
	).join("");

	return (
		bgLayer(VESPERA_BACKDROPS.highway, "an-road") +
		`<div class="an-full an-shutter"></div>
		<svg class="an-full an-drive" viewBox="0 0 1000 1000" preserveAspectRatio="none">${rays}</svg>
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
		<div class="an-full an-parchment">${bgLayer(VESPERA_BACKDROPS.parchment, "an-engraving")}<svg class="an-ink" viewBox="0 0 1000 640" preserveAspectRatio="none">${vine}</svg></div>
		<div class="an-full an-sanctum">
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
			${list(58, (i) => `<i class="an-spark" style="top:${(rng(i + 61) * 100).toFixed(2)}%;left:${(rng(i + 43) * 100).toFixed(2)}%;width:${(1 + 3 * rng(i)).toFixed(2)}px;aspect-ratio:1"></i>`)}
			<div class="an-legend">
				<span>BEFORE // NEON</span>
				<strong>CODEX VESPERA</strong>
				<small>✧　1377　·　VESPERA　✧</small>
			</div>
		</div>`;
}

function tearPolygon(f: number): string {
	const curve = (s: number, i: number) =>
		50 + s * f * (55 + rng(i + 27) * 15 + Math.abs(i - 11) * 1.3);
	return (
		"polygon(" +
		Array.from({ length: 46 }, (_, i) => {
			const k = i < 23 ? i : 45 - i;
			return `${curve(i < 23 ? -1 : 1, k).toFixed(2)}% ${((k * 100) / 22).toFixed(2)}%`;
		}).join(",") +
		")"
	);
}

let pendingTargetUrl: string | undefined;

function finishCinema() {
	if (!busy) return;
	busy = false;
	if (pendingNavTimer !== null) {
		window.clearTimeout(pendingNavTimer);
		pendingNavTimer = null;
	}
	if (pendingTargetUrl) {
		const url = pendingTargetUrl;
		pendingTargetUrl = undefined;
		navigateBehindCurtain(url);
	}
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

	const isGold = mode === "portal" || mode === "back";
	root.classList.toggle("is-gold", isGold);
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
			.fromTo("#an-cinema-root .an-cutText", { xPercent: 110 }, { xPercent: 0, duration: 0.52, ease: "expo.out" }, 0.5)
			.fromTo("#an-cinema-root .an-typeOutline", { xPercent: -70, yPercent: 60 }, { xPercent: 12, yPercent: 30, duration: 0.85 }, 0.49)
			.to("#an-cinema-root .an-cutText", { scale: 1.28, duration: 0.35, ease: "power3.in" }, 0.98)
			.fromTo("#an-cinema-root .an-gallery", { clipPath: "inset(50% 0% 50% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.33 }, 1.12)
			.fromTo("#an-cinema-root .an-slice", { yPercent: (i: number) => (i % 2 ? 118 : -118) }, { yPercent: 0, duration: 0.46, stagger: 0.094, ease: "expo.out" }, 1.09)
			.fromTo("#an-cinema-root .an-slice img", { scale: 1.18 }, { scale: 1, duration: 1.2, stagger: 0.05 }, 1.09)
			.fromTo("#an-cinema-root .an-slice label", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.25, stagger: 0.06 }, 1.4)
			.fromTo("#an-cinema-root .an-blades div", { yPercent: 103 }, { yPercent: -103, ease: "power2.inOut", duration: 0.68, stagger: 0.05 }, afterCast(1.96))
			.to("#an-cinema-root .an-wave, #an-cinema-root .an-bigType, #an-cinema-root .an-gallery, #an-cinema-root .an-tech", { opacity: 0, duration: 0.14 }, afterCast(2.35))
			.set("#an-cinema-root .an-shutter", { opacity: 0.1 }, afterCast(2.28))
			.to("#an-cinema-root .an-road", { scale: 1.96, duration: 1.27, ease: "power2.in" }, afterCast(2.28))
			.to("#an-cinema-root .an-drive path", { attr: { "stroke-dashoffset": -1 }, duration: 0.48, ease: "power2.in", stagger: 0.018 }, afterCast(2.32))
			.to("#an-cinema-root .an-shutter", { opacity: 1, duration: 0.45 }, afterCast(3.13))
			.fromTo("#an-cinema-root .an-wordmark span", { xPercent: (i: number) => (i ? 153 : -153) }, { xPercent: 0, duration: 0.48, ease: "expo.out" }, afterCast(3.19))
			.fromTo("#an-cinema-root .an-wordmark i", { yPercent: (i: number) => (i ? 300 : -300), opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.32 }, afterCast(3.28))
			.fromTo("#an-cinema-root .an-subtitle", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.4 }, afterCast(3.5))
			.to("#an-cinema-root .an-brandShot", { scale: 1.08, duration: 0.89 }, afterCast(3.34))
			.to("#an-cinema-root .an-brandShot", { scale: 3, opacity: 0, duration: 0.32, ease: "power3.in" }, afterCast(4.13))
			.fromTo(root, { clipPath: "inset(0% 0% 0% 0%)" }, { clipPath: "inset(50% 0% 50% 0%)", duration: 0.48, ease: "power3.inOut", immediateRender: false }, afterCast(4.29));
	} else if (mode === "portal") {
		tl.to("#an-cinema-root .an-lastScene", { opacity: 0.18, duration: 0.48 }, 0)
			.fromTo("#an-cinema-root .an-goldbeam", { scaleY: 0 }, { scaleY: 1, duration: 0.42, ease: "expo.inOut" }, 0.08)
			.fromTo("#an-cinema-root .an-parchment", { clipPath: tearPolygon(0) }, { clipPath: tearPolygon(1), duration: 0.64, ease: "power3.inOut" }, 0.3)
			.fromTo("#an-cinema-root .an-engraving", { scale: 1.28, opacity: 0.16 }, { scale: 1, opacity: 1, duration: 1.02 }, 0.55)
			.fromTo("#an-cinema-root .an-ink path[stroke]", { attr: { "stroke-dasharray": 1, "stroke-dashoffset": 1 } }, { attr: { "stroke-dashoffset": 0 }, duration: 0.86, ease: "sine.inOut" }, 0.84)
			.fromTo("#an-cinema-root .an-ink path:not([stroke])", { opacity: 0 }, { opacity: 1, duration: 0.21, stagger: 0.024 }, 1.12)
			.fromTo("#an-cinema-root .an-sanctum", { clipPath: tearPolygon(0) }, { clipPath: tearPolygon(1), duration: 0.76, ease: "power3.inOut" }, 1.43)
			.fromTo("#an-cinema-root .an-sky", { scale: 1.22 }, { scale: 1, duration: 2.91, ease: "sine.out" }, 1.69)
			.fromTo("#an-cinema-root .an-lancet", { yPercent: 85, opacity: 0, rotationY: (i: number) => (i < 2 ? -62 : 62) }, { yPercent: 0, opacity: 1, rotationY: 0, stagger: 0.09, duration: 0.61, ease: "expo.out" }, 1.76)
			.fromTo("#an-cinema-root .an-windows", { scale: 0.92 }, { scale: 1.025, duration: 1.32 }, 1.79)
			.to("#an-cinema-root .an-lancet", { xPercent: (i: number) => (i - 1.5) * 225, scale: 1.6, rotationY: (i: number) => (i < 2 ? 54 : -54), opacity: 0, duration: 0.62, ease: "power3.in" }, 2.89)
			.to("#an-cinema-root .an-skyveil", { opacity: 0, duration: 0.58 }, 3)
			.fromTo("#an-cinema-root .an-spark", { opacity: 0, y: 65 }, { opacity: 0.9, y: -65, duration: 1.65, stagger: 0.024, ease: "sine.out" }, 1.92)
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
