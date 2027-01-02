export {};

const { sakuraConfig, baseUrl = "/" } = JSON.parse(
	document.getElementById("aemeath-sakura-config")?.textContent || "{}",
);
let windowWidth = window.innerWidth;
let windowHeight = window.innerHeight;

// 赛博朋克霓虹雨滴调色板：霓虹青 / 电光紫 / 赛博粉
const NEON_PALETTE = [
	{ r: 0, g: 240, b: 255 },   // #00f0ff Neon Cyan
	{ r: 0, g: 212, b: 255 },   // #00d4ff Electric Cyan
	{ r: 184, g: 41, b: 255 },  // #b829ff Cyber Purple
	{ r: 255, g: 0, b: 127 },   // #ff007f Neon Pink
];

class NeonRaindrop {
	constructor(config) {
		this.config = config;
		this.reset(true);
	}

	reset(randomY = false) {
		const sizeScale =
			this.config.size.min +
			Math.random() * (this.config.size.max - this.config.size.min);
		this.x = Math.random() * (windowWidth + 240) - 120;
		this.y = randomY ? Math.random() * windowHeight : -Math.random() * 160 - 20;
		this.length = (22 + Math.random() * 34) * sizeScale;
		this.width = (1.1 + Math.random() * 1.15) * sizeScale;
		this.vy = (6.5 + Math.random() * 6.5) * Math.max(0.7, sizeScale);
		this.vx = -1.6 - Math.random() * 1.4;
		this.alpha =
			this.config.opacity.min +
			Math.random() * (this.config.opacity.max - this.config.opacity.min);
		this.color =
			NEON_PALETTE[Math.floor(Math.random() * NEON_PALETTE.length)];
	}

	update(ripples) {
		this.x += this.vx;
		this.y += this.vy;

		if (this.y > windowHeight + this.length || this.x < -140) {
			if (this.y > windowHeight && Math.random() < 0.32 && ripples.length < 24) {
				ripples.push(new NeonRipple(this.x, windowHeight - 4 - Math.random() * 14, this.color, this.alpha));
			}
			this.reset(false);
		}
	}

	draw(ctx) {
		const { r, g, b } = this.color;
		const tailX = this.x - this.vx * (this.length / Math.max(this.vy, 1));
		const tailY = this.y - this.length;
		const midX = (tailX + this.x) * 0.5;
		const midY = (tailY + this.y) * 0.5;

		// Fast dual-pass neon glow without expensive per-drop shadowBlur or gradient allocations
		ctx.beginPath();
		ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(this.alpha * 0.24).toFixed(3)})`;
		ctx.lineWidth = this.width * 2.8;
		ctx.moveTo(midX, midY);
		ctx.lineTo(this.x, this.y);
		ctx.stroke();

		ctx.beginPath();
		ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(1, this.alpha + 0.14).toFixed(3)})`;
		ctx.lineWidth = this.width;
		ctx.moveTo(tailX, tailY);
		ctx.lineTo(this.x, this.y);
		ctx.stroke();

		// Glowing droplet tip
		ctx.beginPath();
		ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.95, this.alpha + 0.15).toFixed(3)})`;
		ctx.arc(this.x, this.y, this.width * 0.62, 0, Math.PI * 2);
		ctx.fill();
	}
}

class NeonRipple {
	constructor(x, y, color, alpha) {
		this.x = x;
		this.y = y;
		this.color = color;
		this.radius = 2;
		this.maxRadius = 10 + Math.random() * 14;
		this.alpha = Math.min(0.75, alpha);
		this.done = false;
	}

	update() {
		this.radius += 0.65;
		this.alpha *= 0.91;
		if (this.radius >= this.maxRadius || this.alpha <= 0.03) {
			this.done = true;
		}
	}

	draw(ctx) {
		const { r, g, b } = this.color;
		ctx.save();
		ctx.beginPath();
		ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${this.alpha})`;
		ctx.lineWidth = 1.1;
		ctx.ellipse(this.x, this.y, this.radius, this.radius * 0.35, 0, 0, Math.PI * 2);
		ctx.stroke();
		ctx.restore();
	}
}

// 霓虹雨滴管理器（保持 SakuraManager 接口完全兼容，支持外观面板实时开关）
class SakuraManager {
	constructor(config) {
		this.config = config;
		this.canvas = null;
		this.ctx = null;
		this.drops = [];
		this.ripples = [];
		this.animationId = null;
		this.isRunning = false;
		this.isInitializing = false;
		this.isPaused = false;
		this.initToken = 0;
	}

	async init() {
		if (!this.config.enable || this.isRunning || this.isInitializing) {
			return;
		}
		const initToken = ++this.initToken;
		this.isInitializing = true;

		try {
			if (initToken !== this.initToken || !this.config.enable) return;
			this.createCanvas();
			this.createDrops();
			this.startAnimation();
			this.isRunning = true;
		} finally {
			if (initToken === this.initToken) {
				this.isInitializing = false;
			}
		}
	}

	createCanvas() {
		this.canvas = document.createElement("canvas");
		this.canvas.height = windowHeight;
		this.canvas.width = windowWidth;
		this.canvas.setAttribute(
			"style",
			`position: fixed; left: 0; top: 0; pointer-events: none; z-index: ${this.config.zIndex}; transform: translateZ(0);`,
		);
		this.canvas.setAttribute("id", "canvas_sakura");
		document.body.appendChild(this.canvas);
		this.ctx = this.canvas.getContext("2d");

		this._boundHandleResize = this.handleResize.bind(this);
		window.addEventListener("resize", this._boundHandleResize);
	}

	createDrops() {
		const count = Math.max(24, Math.min(120, this.config.sakuraNum || 65));
		this.drops = Array.from({ length: count }, () => new NeonRaindrop(this.config));
		this.ripples = [];
	}

	startAnimation() {
		if (!this.ctx || !this.canvas) return;

		const animate = () => {
			if (!this.ctx || !this.canvas) return;
			if (document.documentElement.classList.contains("projecting")) {
				this.pause();
				return;
			}

			this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
			this.ctx.lineCap = "round";

			for (let i = 0; i < this.drops.length; i++) {
				this.drops[i].update(this.ripples);
				this.drops[i].draw(this.ctx);
			}

			for (let i = this.ripples.length - 1; i >= 0; i--) {
				this.ripples[i].update();
				if (this.ripples[i].done) {
					this.ripples.splice(i, 1);
				} else {
					this.ripples[i].draw(this.ctx);
				}
			}

			this.animationId = requestAnimationFrame(animate);
		};

		this.animationId = requestAnimationFrame(animate);
	}

	handleResize() {
		windowWidth = window.innerWidth;
		windowHeight = window.innerHeight;
		if (this.canvas) {
			this.canvas.width = windowWidth;
			this.canvas.height = windowHeight;
		}
	}

	pause() {
		if (!this.isRunning || this.isPaused) return;
		if (this.animationId) {
			cancelAnimationFrame(this.animationId);
			this.animationId = null;
		}
		this.isPaused = true;
	}

	resume() {
		if (!this.isRunning || !this.isPaused) return;
		this.isPaused = false;
		this.startAnimation();
	}

	stop() {
		this.initToken++;
		this.isInitializing = false;

		if (this.animationId) {
			cancelAnimationFrame(this.animationId);
			this.animationId = null;
		}

		if (this.canvas) {
			this.canvas.remove();
			this.canvas = null;
		}

		if (this._boundHandleResize) {
			window.removeEventListener("resize", this._boundHandleResize);
			this._boundHandleResize = null;
		}
		this.isRunning = false;
		this.isPaused = false;
	}

	toggle() {
		if (this.isRunning || this.isInitializing) {
			this.config.enable = false;
			this.stop();
		} else {
			this.config.enable = true;
			this.init();
		}
	}

	updateConfig(newConfig) {
		const wasRunning = this.isRunning;
		this.initToken++;
		this.isInitializing = false;
		if (wasRunning) {
			this.stop();
		}
		this.config = newConfig;
		if (wasRunning && newConfig.enable) {
			this.init();
		}
	}

	getIsRunning() {
		return this.isRunning;
	}
}

let globalSakuraManager = window.sakuraManager || null;
window.sakuraManager = globalSakuraManager;
let pendingSakuraStart = false;
let scrollResumeTimer = 0;

function initSakura(config) {
	if (globalSakuraManager) {
		window.sakuraManager = globalSakuraManager;
		globalSakuraManager.updateConfig(config);
	} else {
		globalSakuraManager = new SakuraManager(config);
		window.sakuraManager = globalSakuraManager;
		if (config.enable) {
			globalSakuraManager.init();
		}
	}
}

function isSakuraPreferenceEnabled() {
	var storedEnabled = localStorage.getItem("sakuraEnabled");
	return storedEnabled !== null
		? storedEnabled === "true"
		: sakuraConfig.enable;
}

function isSakuraHomePage() {
	const homePath = baseUrl.replace(/\/$/, "") || "/";
	const pathname = window.location.pathname.replace(/\/$/, "") || "/";
	return pathname === homePath;
}

function syncSakuraForCurrentPage() {
	const isProjecting =
		document.documentElement.classList.contains("projecting") ||
		Boolean(window.__anBootPending);
	const shouldEnable =
		!isProjecting &&
		isSakuraPreferenceEnabled() &&
		isSakuraHomePage() &&
		document.visibilityState === "visible";
	const manager = window.sakuraManager;

	if (!window.sakuraInitialized || !manager) {
		initSakura(Object.assign({}, sakuraConfig, { enable: shouldEnable }));
		window.sakuraInitialized = true;
		return;
	}

	manager.config.enable = shouldEnable;
	if (shouldEnable) {
		if (!manager.getIsRunning()) {
			manager.init();
		} else if (!window.__friendsPortalActive) {
			manager.resume?.();
		}
	} else if (isProjecting) {
		manager.pause?.();
	} else {
		manager.stop();
	}
}

function queueSakuraSync() {
	if (!isSakuraPreferenceEnabled()) {
		pendingSakuraStart = false;
		syncSakuraForCurrentPage();
		return;
	}
	if (pendingSakuraStart) return;
	pendingSakuraStart = true;

	const startWhenIdle = () => {
		if (!pendingSakuraStart) return;
		pendingSakuraStart = false;
		const start = () => syncSakuraForCurrentPage();
		if (typeof window.requestIdleCallback === "function") {
			window.requestIdleCallback(start, { timeout: 1200 });
		} else {
			window.setTimeout(start, 120);
		}
	};
	startWhenIdle();
}

(() => {
	if (window.sakuraInitialized) {
		return;
	}
	const setupSakura = () => {
		if (window.sakuraInitialized) return;
		queueSakuraSync();
	};
	const bootSakura = () => {
		if (typeof window.delayNeon === "function") {
			window.delayNeon(setupSakura);
		} else {
			setupSakura();
		}
	};
	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", bootSakura, { once: true });
	} else {
		bootSakura();
	}
})();

if (!window.sakuraRouteSyncBound) {
	window.sakuraRouteSyncBound = true;
	[
		"astro:page-load",
		"astro:after-swap",
		"swup:contentReplaced",
		"swup:content:replace",
		"swup:page:view",
	].forEach((eventName) =>
		document.addEventListener(eventName, queueSakuraSync),
	);
	window.addEventListener("pageshow", queueSakuraSync);

	const bindSakuraSwupHooks = () => {
		if (!window.swup?.hooks || window.sakuraSwupHooksBound) return;
		window.sakuraSwupHooksBound = true;
		window.swup.hooks.on("visit:start", () => {
			window.sakuraManager?.pause?.();
		});
		window.swup.hooks.on("content:replace", queueSakuraSync);
		window.swup.hooks.on("page:view", queueSakuraSync);
		window.swup.hooks.on("visit:end", () => {
			requestAnimationFrame(() => requestAnimationFrame(() => window.sakuraManager?.resume?.()));
		});
		window.swup.hooks.on("visit:abort", () => {
			window.sakuraManager?.resume?.();
		});
	};
	document.addEventListener("swup:enable", bindSakuraSwupHooks);
	bindSakuraSwupHooks();

	window.addEventListener("afterneon:transition-start", () => {
		window.sakuraManager?.pause?.();
	});
	window.addEventListener("afterneon:transition-end", () => {
		requestAnimationFrame(() => requestAnimationFrame(() => window.sakuraManager?.resume?.()));
	});
}

window.addEventListener("sakuraToggle", () => {
	queueSakuraSync();
});

document.addEventListener("visibilitychange", () => {
	if (document.visibilityState === "hidden") {
		window.clearTimeout(scrollResumeTimer);
		document.documentElement.classList.remove("is-aemeath-scrolling");
		window.sakuraManager?.pause?.();
	} else {
		queueSakuraSync();
	}
});

window.addEventListener("friends-portal-open", () => {
	window.__friendsPortalActive = true;
	window.sakuraManager?.pause?.();
});
window.addEventListener("friends-portal-close", () => {
	window.__friendsPortalActive = false;
	if (
		document.visibilityState === "visible" &&
		isSakuraPreferenceEnabled() &&
		!document.documentElement.classList.contains("projecting")
	) {
		window.sakuraManager?.resume?.();
	}
});

window.addEventListener("afterneon:cinema-start", () => {
	window.sakuraManager?.pause?.();
});

window.addEventListener("afterneon:cinema-end", () => {
	if (
		document.visibilityState === "visible" &&
		isSakuraPreferenceEnabled() &&
		isSakuraHomePage() &&
		!window.__friendsPortalActive
	) {
		queueSakuraSync();
	}
});
