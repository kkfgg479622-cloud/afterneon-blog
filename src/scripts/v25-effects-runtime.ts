/* ==========================================================================
   AFTER // NEON · v2.5 Zero-Paint 120FPS Effects Runtime (Swup-Safe)
   Cleanly mounts & tears down across initial load and Swup SPA navigations.
   Pauses pointer/scroll effects automatically during route transitions.
   ========================================================================== */

type CleanupFn = () => void;

interface V25RuntimeState {
	cleanups: CleanupFn[];
	hooksBound: boolean;
	eventsBound: boolean;
	frameId: number;
}

declare global {
	interface Window {
		__afterneonV25Runtime?: V25RuntimeState;
	}
}

const reducedMotion = () =>
	window.matchMedia &&
	window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = () =>
	window.matchMedia && window.matchMedia("(pointer: fine)").matches;

function isTransitionBusy(): boolean {
	const root = document.documentElement;
	return (
		root.classList.contains("is-transition-busy") ||
		root.classList.contains("projecting") ||
		root.classList.contains("starting")
	);
}

/* =========================================================================
   1. LAMP SECTION HEADER (IntersectionObserver -> scale3d(1,1,1))
   ========================================================================= */
function mountLamps(): CleanupFn | null {
	const stages = Array.from(
		document.querySelectorAll<HTMLElement>("[data-v25-lamp]"),
	);
	if (!stages.length) return null;

	if (reducedMotion()) {
		stages.forEach((el) => el.classList.add("is-lit"));
		return null;
	}

	const io = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (entry.isIntersecting) {
					entry.target.classList.add("is-lit");
					io.unobserve(entry.target);
				}
			}
		},
		{ threshold: 0.12 },
	);

	stages.forEach((el) => {
		el.classList.remove("is-lit");
		io.observe(el);
	});

	return () => io.disconnect();
}

/* =========================================================================
   2. ENCRYPTED TEXT (Zero-Layout-Shift Cipher Reveal)
   ========================================================================= */
const CIPHER_POOL = "01#$%@*+=-/\\[]<>ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function mountEncryptedTexts(): CleanupFn | null {
	const els = Array.from(
		document.querySelectorAll<HTMLElement>("[data-v25-encrypt]"),
	);
	if (!els.length || reducedMotion()) return null;

	const rafMap = new Map<HTMLElement, number>();
	const cleanups: CleanupFn[] = [];

	const runEncrypt = (el: HTMLElement) => {
		if (isTransitionBusy()) return;
		const target =
			el.getAttribute("data-v25-encrypt") || el.textContent || "";
		if (!target) return;

		const prev = rafMap.get(el);
		if (prev) cancelAnimationFrame(prev);

		const len = target.length;
		const start = performance.now();
		const dur = Math.min(680, Math.max(320, len * 26));

		const step = (now: number) => {
			const p = Math.min(1, (now - start) / dur);
			const revealed = Math.floor(p * len);
			let out = "";
			for (let i = 0; i < len; i++) {
				const ch = target[i];
				if (
					i < revealed ||
					ch === " " ||
					ch === "·" ||
					ch === "：" ||
					ch === "/" ||
					ch === "—"
				) {
					out += ch;
				} else {
					out += CIPHER_POOL[(i * 7 + Math.floor(now / 36)) % CIPHER_POOL.length];
				}
			}
			el.textContent = out;
			if (p < 1) {
				rafMap.set(el, requestAnimationFrame(step));
			} else {
				el.textContent = target;
				rafMap.delete(el);
			}
		};
		rafMap.set(el, requestAnimationFrame(step));
	};

	const io = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (entry.isIntersecting) {
					runEncrypt(entry.target as HTMLElement);
					io.unobserve(entry.target);
				}
			}
		},
		{ threshold: 0.25 },
	);

	for (const el of els) {
		io.observe(el);
		const trigger = () => runEncrypt(el);
		el.addEventListener("mouseenter", trigger);
		el.addEventListener("click", trigger);
		cleanups.push(() => {
			el.removeEventListener("mouseenter", trigger);
			el.removeEventListener("click", trigger);
		});
	}

	return () => {
		io.disconnect();
		for (const id of rafMap.values()) cancelAnimationFrame(id);
		rafMap.clear();
		for (const fn of cleanups) fn();
	};
}

/* =========================================================================
   3. GLOWING EFFECT BORDER (Pre-Rasterized Sprite + Cached Rects + Delegated rAF)
   ========================================================================= */
function mountGlowCards(): CleanupFn | null {
	if (!finePointer() || reducedMotion()) return null;
	const cards = Array.from(
		document.querySelectorAll<HTMLElement>("[data-v25-glow]"),
	);
	if (!cards.length) return null;

	const PROXIMITY = 130;
	const items = cards
		.map((cardEl) => ({
			cardEl,
			glowEl: cardEl.querySelector<HTMLElement>(".v25-glow-sprite"),
			rect: null as DOMRect | null,
			active: false,
		}))
		.filter((x): x is { cardEl: HTMLElement; glowEl: HTMLElement; rect: DOMRect | null; active: boolean } =>
			Boolean(x.glowEl),
		);
	if (!items.length) return null;

	let px = -9999;
	let py = -9999;
	let rafId = 0;
	let dirtyRects = true;
	let paused = false;

	const markDirty = () => {
		dirtyRects = true;
	};
	const onPause = () => {
		paused = true;
	};
	const onResume = () => {
		paused = false;
		dirtyRects = true;
	};

	const flush = () => {
		rafId = 0;
		if (paused || isTransitionBusy()) return;
		if (dirtyRects) {
			for (const it of items) it.rect = it.cardEl.getBoundingClientRect();
			dirtyRects = false;
		}
		for (const it of items) {
			const r = it.rect;
			if (!r || r.width === 0 || r.height === 0) continue;
			const near =
				px > r.left - PROXIMITY &&
				px < r.right + PROXIMITY &&
				py > r.top - PROXIMITY &&
				py < r.bottom + PROXIMITY;
			if (near) {
				const lx = Math.round(px - r.left);
				const ly = Math.round(py - r.top);
				it.glowEl.style.transform = `translate3d(${lx}px, ${ly}px, 0)`;
				if (!it.active) {
					it.glowEl.style.opacity = "1";
					it.active = true;
				}
			} else if (it.active) {
				it.glowEl.style.opacity = "0";
				it.active = false;
			}
		}
	};

	const onPointerMove = (e: PointerEvent) => {
		px = e.clientX;
		py = e.clientY;
		if (!rafId && !paused) rafId = requestAnimationFrame(flush);
	};

	window.addEventListener("scroll", markDirty, { passive: true });
	window.addEventListener("resize", markDirty, { passive: true });
	window.addEventListener("afterneon:transition-start", onPause);
	window.addEventListener("afterneon:transition-end", onResume);
	window.addEventListener("afterneon:cinema-start", onPause);
	window.addEventListener("afterneon:cinema-end", onResume);
	document.addEventListener("pointermove", onPointerMove, { passive: true });

	const ro = new ResizeObserver(markDirty);
	if (items[0]?.cardEl.parentElement) ro.observe(items[0].cardEl.parentElement);

	return () => {
		if (rafId) cancelAnimationFrame(rafId);
		ro.disconnect();
		window.removeEventListener("scroll", markDirty);
		window.removeEventListener("resize", markDirty);
		window.removeEventListener("afterneon:transition-start", onPause);
		window.removeEventListener("afterneon:transition-end", onResume);
		window.removeEventListener("afterneon:cinema-start", onPause);
		window.removeEventListener("afterneon:cinema-end", onResume);
		document.removeEventListener("pointermove", onPointerMove);
	};
}

/* =========================================================================
   4. FOCUS CARDS (Zero-Blur Veil + Dynamic will-change Hygiene)
   ========================================================================= */
function mountFocusGrids(): CleanupFn | null {
	if (!finePointer()) return null;
	const grids = Array.from(
		document.querySelectorAll<HTMLElement>("[data-v25-focus-grid]"),
	);
	if (!grids.length) return null;

	const cleanups: CleanupFn[] = [];
	for (const grid of grids) {
		const cards = Array.from(
			grid.querySelectorAll<HTMLElement>(".v25-focus-card"),
		);
		if (!cards.length) continue;

		let hotTimer = 0;
		const onEnterGrid = () => {
			if (hotTimer) window.clearTimeout(hotTimer);
			grid.classList.add("is-hot");
		};
		const onLeaveGrid = () => {
			grid.classList.remove("is-focusing");
			cards.forEach((c) => c.classList.remove("is-focused"));
			hotTimer = window.setTimeout(() => grid.classList.remove("is-hot"), 320);
		};

		grid.addEventListener("pointerenter", onEnterGrid);
		grid.addEventListener("pointerleave", onLeaveGrid);
		cleanups.push(() => {
			if (hotTimer) window.clearTimeout(hotTimer);
			grid.removeEventListener("pointerenter", onEnterGrid);
			grid.removeEventListener("pointerleave", onLeaveGrid);
		});

		for (const card of cards) {
			const onEnterCard = () => {
				if (isTransitionBusy()) return;
				grid.classList.add("is-focusing");
				cards.forEach((c) => c.classList.toggle("is-focused", c === card));
			};
			card.addEventListener("pointerenter", onEnterCard);
			cleanups.push(() => card.removeEventListener("pointerenter", onEnterCard));
		}
	}

	return () => {
		for (const fn of cleanups) fn();
	};
}

/* =========================================================================
   5. COMPARE SLIDER (DPR-Snapped Outer/Inner translate3d + Pair Switcher)
   ========================================================================= */
function mountCompareSliders(): CleanupFn | null {
	const blocks = Array.from(
		document.querySelectorAll<HTMLElement>("[data-v25-compare]"),
	);
	if (!blocks.length) return null;

	const cleanups: CleanupFn[] = [];

	for (const block of blocks) {
		const stage = block.querySelector<HTMLElement>("[data-compare-stage]");
		const clip = block.querySelector<HTMLElement>("[data-compare-clip]");
		const beforeImg =
			block.querySelector<HTMLImageElement>("[data-compare-before]");
		const afterImg =
			block.querySelector<HTMLImageElement>("[data-compare-after]");
		const handle = block.querySelector<HTMLElement>("[data-compare-handle]");
		if (!stage || !clip || !beforeImg || !afterImg || !handle) continue;

		let rect: DOMRect | null = null;
		let splitRatio = 0.5;
		let dragging = false;
		let sweepRaf = 0;

		const applySplit = (ratio: number) => {
			if (!rect || !rect.width) return;
			splitRatio = Math.max(0.02, Math.min(0.98, ratio));
			const dpr = window.devicePixelRatio || 1;
			const w = rect.width;
			const snappedX = Math.round(w * splitRatio * dpr) / dpr;
			const dx = Math.round((snappedX - w) * dpr) / dpr;
			clip.style.transform = `translate3d(${dx}px, 0, 0)`;
			beforeImg.style.transform = `translate3d(${-dx}px, 0, 0)`;
			handle.style.transform = `translate3d(${snappedX}px, 0, 0)`;
		};

		const refreshRect = () => {
			rect = stage.getBoundingClientRect();
			applySplit(splitRatio);
		};

		const ro = new ResizeObserver(refreshRect);
		ro.observe(stage);
		requestAnimationFrame(refreshRect);

		const onPointerDown = (e: PointerEvent) => {
			if (sweepRaf) {
				cancelAnimationFrame(sweepRaf);
				sweepRaf = 0;
			}
			dragging = true;
			try {
				stage.setPointerCapture(e.pointerId);
			} catch {}
			rect = stage.getBoundingClientRect();
			applySplit((e.clientX - rect.left) / rect.width);
		};
		const onPointerMove = (e: PointerEvent) => {
			if (!dragging || !rect) return;
			applySplit((e.clientX - rect.left) / rect.width);
		};
		const stopDrag = () => {
			dragging = false;
		};

		stage.addEventListener("pointerdown", onPointerDown);
		stage.addEventListener("pointermove", onPointerMove);
		stage.addEventListener("pointerup", stopDrag);
		stage.addEventListener("pointercancel", stopDrag);

		const tabBtns = Array.from(
			block.querySelectorAll<HTMLButtonElement>("[data-compare-pair]"),
		);
		const onTabClick = async (btn: HTMLButtonElement) => {
			const beforeUrl = btn.getAttribute("data-before") || "";
			const afterUrl = btn.getAttribute("data-after") || "";
			const modeCls = btn.getAttribute("data-aspect") || "is-landscape";
			if (!beforeUrl || !afterUrl) return;
			tabBtns.forEach((b) => b.classList.toggle("is-active", b === btn));

			const imA = new Image();
			const imB = new Image();
			imA.src = beforeUrl;
			imB.src = afterUrl;
			await Promise.all([
				imA.decode?.().catch(() => {}),
				imB.decode?.().catch(() => {}),
			]);
			stage.classList.remove("is-landscape", "is-portrait");
			stage.classList.add(modeCls);
			beforeImg.src = beforeUrl;
			afterImg.src = afterUrl;
			requestAnimationFrame(() => requestAnimationFrame(refreshRect));
		};
		const tabHandlers: Array<[HTMLButtonElement, () => void]> = [];
		for (const btn of tabBtns) {
			const h = () => {
				void onTabClick(btn);
			};
			btn.addEventListener("click", h);
			tabHandlers.push([btn, h]);
		}

		const sweepBtn = block.querySelector<HTMLButtonElement>(
			"[data-compare-sweep]",
		);
		const onSweep = () => {
			if (sweepRaf) cancelAnimationFrame(sweepRaf);
			const start = performance.now();
			const dur = 1800;
			const tick = (now: number) => {
				const p = Math.min(1, (now - start) / dur);
				const ratio = 0.5 - Math.sin(p * Math.PI * 2) * 0.38;
				applySplit(ratio);
				if (p < 1) sweepRaf = requestAnimationFrame(tick);
				else sweepRaf = 0;
			};
			sweepRaf = requestAnimationFrame(tick);
		};
		sweepBtn?.addEventListener("click", onSweep);

		cleanups.push(() => {
			ro.disconnect();
			if (sweepRaf) cancelAnimationFrame(sweepRaf);
			stage.removeEventListener("pointerdown", onPointerDown);
			stage.removeEventListener("pointermove", onPointerMove);
			stage.removeEventListener("pointerup", stopDrag);
			stage.removeEventListener("pointercancel", stopDrag);
			for (const [b, h] of tabHandlers) b.removeEventListener("click", h);
			sweepBtn?.removeEventListener("click", onSweep);
		});
	}

	return () => {
		for (const fn of cleanups) fn();
	};
}

/* =========================================================================
   6. PARALLAX SCROLL FALLBACK (Only when CSS view-timeline unsupported)
   ========================================================================= */
function mountParallaxFallback(): CleanupFn | null {
	if (reducedMotion() || CSS.supports("animation-timeline", "view()")) {
		return null;
	}
	const grids = Array.from(
		document.querySelectorAll<HTMLElement>("[data-v25-parallax]"),
	);
	if (!grids.length) return null;

	const cleanups: CleanupFn[] = [];
	for (const grid of grids) {
		const cols = Array.from(
			grid.querySelectorAll<HTMLElement>(".v25-parallax-col"),
		);
		if (cols.length < 3) continue;
		let visible = false;
		let raf = 0;

		const update = () => {
			raf = 0;
			if (!visible || window.innerWidth <= 860) return;
			const rect = grid.getBoundingClientRect();
			const vh = window.innerHeight || 1;
			const progress = Math.max(
				0,
				Math.min(1, (vh - rect.top) / (vh + rect.height)),
			);
			const up = 48 - progress * 124;
			const down = -68 + progress * 126;
			cols[0].style.transform = `translate3d(0, ${up.toFixed(1)}px, 0)`;
			cols[1].style.transform = `translate3d(0, ${down.toFixed(1)}px, 0)`;
			cols[2].style.transform = `translate3d(0, ${up.toFixed(1)}px, 0)`;
		};

		const io = new IntersectionObserver(
			(entries) => {
				visible = entries[0]?.isIntersecting || false;
				if (visible && !raf) raf = requestAnimationFrame(update);
			},
			{ rootMargin: "200px 0px" },
		);
		io.observe(grid);

		const onScroll = () => {
			if (visible && !raf && !isTransitionBusy()) {
				raf = requestAnimationFrame(update);
			}
		};
		window.addEventListener("scroll", onScroll, { passive: true });
		cleanups.push(() => {
			io.disconnect();
			if (raf) cancelAnimationFrame(raf);
			window.removeEventListener("scroll", onScroll);
		});
	}

	return () => {
		for (const fn of cleanups) fn();
	};
}

/* =========================================================================
   GLOBAL LIFECYCLE MOUNT (Initial Load + Swup SPA Transitions)
   ========================================================================= */
const runtime: V25RuntimeState = window.__afterneonV25Runtime || {
	cleanups: [],
	hooksBound: false,
	eventsBound: false,
	frameId: 0,
};

function teardownAll() {
	for (const fn of runtime.cleanups.splice(0)) {
		try {
			fn();
		} catch {}
	}
}

function mountAll() {
	teardownAll();
	for (const fn of [
		mountLamps,
		mountEncryptedTexts,
		mountGlowCards,
		mountFocusGrids,
		mountCompareSliders,
		mountParallaxFallback,
	]) {
		const cleanup = fn();
		if (cleanup) runtime.cleanups.push(cleanup);
	}
}

function scheduleMount() {
	if (runtime.frameId) cancelAnimationFrame(runtime.frameId);
	runtime.frameId = requestAnimationFrame(() => {
		runtime.frameId = 0;
		mountAll();
	});
}

function bindSwupHooks() {
	if (runtime.hooksBound || !window.swup?.hooks) return;
	window.swup.hooks.on("visit:start", teardownAll);
	window.swup.hooks.on("page:view", scheduleMount);
	runtime.hooksBound = true;
}

if (!runtime.eventsBound) {
	for (const evt of [
		"astro:page-load",
		"astro:after-swap",
		"swup:contentReplaced",
		"swup:page:view",
	]) {
		document.addEventListener(evt, scheduleMount);
	}
	document.addEventListener("astro:before-swap", teardownAll);
	document.addEventListener("swup:visit:start", teardownAll);
	document.addEventListener("swup:enable", bindSwupHooks);
	runtime.eventsBound = true;
}

bindSwupHooks();
window.__afterneonV25Runtime = runtime;
scheduleMount();
