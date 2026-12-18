/* ==========================================================================
   AFTER // NEON · Persistent Swup-Safe Page Runtime
   Handles /night-city/, /ai-badges/, /guestbook/, and /gallery/[album]/
   cleanly across both initial loads and Swup SPA transitions.
   ========================================================================== */

type CleanupFn = () => void;

interface RuntimeState {
	cleanups: CleanupFn[];
	hooksBound: boolean;
	eventsBound: boolean;
	frameId: number;
}

declare global {
	interface Window {
		__afterneonPagesRuntime?: RuntimeState;
		__afterneonGeminiPet?: {
			setState?: (
				pose: string,
				opts?: string | { customLine?: string; speak?: boolean; tag?: string },
			) => void;
		};
		swup?: {
			hooks?: {
				on: (event: string, cb: () => void) => void;
			};
		};
	}
}

const preloadedUrls = new Set<string>();

function preloadImage(url: string, retry = true): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.decoding = "async";
		img.onload = () => {
			preloadedUrls.add(url);
			if (typeof img.decode === "function") {
				img.decode().catch(() => {}).finally(() => resolve(img));
			} else {
				resolve(img);
			}
		};
		img.onerror = () => {
			if (retry) {
				const sep = url.includes("?") ? "&" : "?";
				preloadImage(`${url}${sep}_r=${Date.now()}`, false).then(resolve, reject);
			} else {
				reject(new Error(`Failed to load ${url}`));
			}
		};
		img.src = url;
	});
}

function nudgePet(pose: string, line: string) {
	try {
		const petApi = window.__afterneonGeminiPet;
		if (petApi && typeof petApi.setState === "function") {
			petApi.setState(
				pose || "idea",
				line ? { customLine: line, speak: true } : { speak: true },
			);
		}
	} catch {
		// Ignore when pet is unavailable
	}
}

function unlockPassportStamp(stampId: string) {
	try {
		window.dispatchEvent(
			new CustomEvent("afterneon:passport", { detail: { id: stampId } }),
		);
	} catch {}
}

function escapeHtml(text: string): string {
	return String(text)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

// ============================================================================
// 1. NIGHT CITY TACTICAL MAP SANDBOX (/night-city/)
// ============================================================================
function initNightCityMap(): CleanupFn | null {
	const root = document.getElementById("night-city-root");
	if (!root || root.dataset.ncInit === "1") return null;

	// Backward compatibility: redirect old #badges / #badge=... hashes to standalone /ai-badges/
	const initialHash = window.location.hash || "";
	if (initialHash.startsWith("#badges") || initialHash.startsWith("#badge=")) {
		const suffix = initialHash.startsWith("#badge=") ? initialHash : "";
		window.location.replace(`/ai-badges/${suffix}`);
		return null;
	}

	root.dataset.ncInit = "1";
	const cleanups: CleanupFn[] = [
		() => {
			delete root.dataset.ncInit;
		},
	];

	// Reset any residual Swup transition transform on full-width entry
	const cw = document.getElementById("content-wrapper");
	if (cw) cw.style.transform = "";

	const districts: any[] = JSON.parse(root.dataset.districts || "[]");
	const members: any[] = JSON.parse(root.dataset.members || "[]");
	const districtMap = new Map<string, any>(districts.map((d) => [d.id, d]));
	const memberMap = new Map<string, any>(members.map((m) => [m.id, m]));

	// Live Clock
	const clockEl = document.getElementById("nc-live-clock");
	const tickClock = () => {
		if (clockEl) {
			clockEl.textContent = new Date().toLocaleTimeString("zh-CN", {
				hour12: false,
			});
		}
	};
	tickClock();
	const clockTimer = window.setInterval(tickClock, 1000);
	cleanups.push(() => window.clearInterval(clockTimer));

	// Fullscreen toggle
	const fsBtn = document.getElementById("nc-fullscreen-btn");
	fsBtn?.addEventListener("click", () => {
		if (!document.fullscreenElement) {
			root.requestFullscreen?.().catch(() => {});
		} else {
			document.exitFullscreen?.().catch(() => {});
		}
	});

	const viewport = document.getElementById("nc-map-viewport");
	const canvas = document.getElementById("nc-map-canvas");
	const drawer = document.getElementById("nc-intel-drawer");
	const toastEl = document.getElementById("nc-map-toast");
	const progressText = document.getElementById("nc-progress-text");
	const zoomReadout = document.getElementById("nc-zoom-readout");
	const fxLayer = document.getElementById("nc-fx-layer");
	const vehicleHud = document.getElementById("nc-vehicle-hud");
	const hanakoTextEl = document.getElementById("nc-hanako-counter-text");

	let scale = 1;
	let panX = 0;
	let panY = 0;
	let isDragging = false;
	let dragStartX = 0;
	let dragStartY = 0;
	let dragMoved = false;
	let activeDistrictId: string | null = null;
	let toastTimer: number | null = null;

	const MIN_ZOOM = 0.9;
	const MAX_ZOOM = 3.5;

	const visitedKey = "afterneon_nc_visited_v1";
	let visitedSet = new Set<string>();
	try {
		const saved = JSON.parse(sessionStorage.getItem(visitedKey) || "[]");
		if (Array.isArray(saved)) visitedSet = new Set(saved);
	} catch {}

	const sandboxKey = "afterneon_nc_sandbox_v1";
	const sbState = {
		watsonFixes: 0,
		taiyaki: 0,
		hanakoHours: 2077,
		launches: 0,
		bridgeLit: 0,
		jellyfish: 0,
		quoteIdx: 0,
		radioIdx: 0,
	};
	try {
		const parsed = JSON.parse(sessionStorage.getItem(sandboxKey) || "{}");
		if (parsed && typeof parsed === "object") Object.assign(sbState, parsed);
	} catch {}

	const saveSbState = () => {
		try {
			sessionStorage.setItem(sandboxKey, JSON.stringify(sbState));
		} catch {}
	};

	const syncHanakoTracker = () => {
		if (hanakoTextEl) {
			hanakoTextEl.textContent = `在余烬与华子见面（已等待 ${sbState.hanakoHours} 小时）`;
		}
	};
	syncHanakoTracker();

	const updateProgressHud = () => {
		const coreTotal = districts.filter((d) => d.isCoreDistrict).length;
		const visitedCore = districts.filter(
			(d) => d.isCoreDistrict && visitedSet.has(d.id),
		).length;
		if (progressText) {
			progressText.textContent =
				visitedCore >= coreTotal
					? `★ 全城扫描完成 ${visitedCore} / ${coreTotal} · 夜之城传说已解锁`
					: `已扫描 ${visitedCore} / ${coreTotal} 处行政区 · 滚轮缩放 / 拖拽漫游`;
		}
	};
	updateProgressHud();

	const showToast = (msg: string) => {
		if (!toastEl) return;
		toastEl.textContent = msg;
		toastEl.classList.add("is-visible");
		if (toastTimer) window.clearTimeout(toastTimer);
		toastTimer = window.setTimeout(() => {
			toastEl.classList.remove("is-visible");
		}, 3800);
	};

	const clampPan = () => {
		if (!viewport) return;
		const rect = viewport.getBoundingClientRect();
		const maxPanX = Math.max(120, (rect.width * scale) / 2);
		const maxPanY = Math.max(90, (rect.height * scale) / 2);
		panX = Math.max(-maxPanX, Math.min(maxPanX, panX));
		panY = Math.max(-maxPanY, Math.min(maxPanY, panY));
	};

	const applyTransform = (smooth: boolean) => {
		if (!canvas) return;
		clampPan();
		canvas.style.transition = smooth
			? "transform 340ms cubic-bezier(0.22, 1, 0.36, 1)"
			: "none";
		canvas.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`;
		canvas.style.setProperty(
			"--inv-scale",
			(1 / Math.max(0.85, Math.pow(scale, 0.78))).toFixed(4),
		);
		if (zoomReadout) zoomReadout.textContent = `${Math.round(scale * 100)}%`;
	};
	applyTransform(false);

	const focusDistrictOnMap = (d: any) => {
		if (!viewport || !d) return;
		const frame = canvas?.querySelector(".nc-map-frame");
		const rect = (frame || viewport).getBoundingClientRect();
		const baseW = rect.width / scale;
		const baseH = rect.height / scale;
		scale = 1.85;
		const normX = d.pin.x / 1600 - 0.5;
		const normY = d.pin.y / 900 - 0.5;
		panX = -normX * baseW * scale - viewport.clientWidth * 0.1;
		panY = -normY * baseH * scale;
		applyTransform(true);
	};

	const spawnMapFx = (d: any, fxType: string) => {
		if (!fxLayer || !d) return;
		const leftPct = `${(d.pin.x / 1600) * 100}%`;
		const topPct = `${(d.pin.y / 900) * 100}%`;

		const ring = document.createElement("div");
		ring.className = `nc-fx-ring nc-fx-ring--${fxType}`;
		ring.style.left = leftPct;
		ring.style.top = topPct;
		ring.style.setProperty("--dc", d.color);
		fxLayer.appendChild(ring);
		window.setTimeout(() => ring.remove(), 1400);

		if (fxType === "taiyaki") {
			for (let i = 0; i < 3; i += 1) {
				const tag = document.createElement("div");
				tag.className = "nc-fx-float";
				tag.style.left = `${(d.pin.x / 1600) * 100 + (i - 1) * 2.5}%`;
				tag.style.top = topPct;
				tag.style.animationDelay = `${i * 120}ms`;
				tag.textContent = i === 1 ? "✦ +1 红豆鲷鱼烧" : "★";
				fxLayer.appendChild(tag);
				window.setTimeout(() => tag.remove(), 1700);
			}
		} else if (fxType === "launch") {
			const beam = document.createElement("div");
			beam.className = "nc-fx-beam";
			beam.style.left = leftPct;
			beam.style.top = topPct;
			fxLayer.appendChild(beam);
			window.setTimeout(() => beam.remove(), 2200);
		} else if (fxType === "jellyfish") {
			for (let i = 0; i < 5; i += 1) {
				const jelly = document.createElement("div");
				jelly.className = "nc-fx-jelly";
				jelly.style.left = `${(d.pin.x / 1600) * 100 + (i - 2) * 3.4}%`;
				jelly.style.top = `${(d.pin.y / 900) * 100 + (i % 2) * 2}%`;
				jelly.style.animationDelay = `${i * 160}ms`;
				fxLayer.appendChild(jelly);
				window.setTimeout(() => jelly.remove(), 2800);
			}
		}
	};

	const getSandboxStatusLine = (d: any) => {
		const t = d.sandbox?.fxType;
		if (t === "pulse")
			return `● 节点状态：${sbState.watsonFixes > 0 ? `200 OK（本次已巡检重启 ${sbState.watsonFixes} 次）` : "待巡检 · 风扇微响"}`;
		if (t === "taiyaki")
			return `● 云端投喂记录：已空投 ${sbState.taiyaki} 只热乎红豆鲷鱼烧`;
		if (t === "hanako")
			return `● 余烬实时计时：华子已等待 ${sbState.hanakoHours} 小时`;
		if (t === "launch")
			return `● 轨道发射台：已执行 ${sbState.launches} 次升空点火`;
		if (t === "bridge")
			return `● 跨江大桥电网：已共振点亮 ${sbState.bridgeLit} 次`;
		if (t === "jellyfish")
			return `● 全息投影阵列：已释放 ${sbState.jellyfish} 批霓虹水母`;
		if (t === "bookmark") return "● 点击上方按钮，从旧书铺木盒抽取一张深夜书签";
		if (t === "radio") return "● 点击上方按钮，调谐城外荒漠匿名短波";
		return "";
	};

	const triggerDistrictSandbox = (d: any) => {
		const sb = d.sandbox;
		if (!sb) return "";
		spawnMapFx(d, sb.fxType);
		nudgePet(sb.petPose, sb.petLine);
		unlockPassportStamp("night-city-sandbox");

		if (sb.fxType === "pulse") {
			sbState.watsonFixes += 1;
			saveSbState();
			showToast(`● 沃森机房重启成功 · 200 OK（第 ${sbState.watsonFixes} 次）`);
			return `● 200 OK · 液冷转速平稳（累计修复 ${sbState.watsonFixes} 次）`;
		}
		if (sb.fxType === "taiyaki") {
			sbState.taiyaki += 1;
			saveSbState();
			showToast(`✦ 无人机已向云端公寓投喂第 ${sbState.taiyaki} 只红豆鲷鱼烧！`);
			return `● Gemini 吃得好开心！累计投喂 ${sbState.taiyaki} 只红豆鲷鱼烧`;
		}
		if (sb.fxType === "hanako") {
			sbState.hanakoHours += 1;
			saveSbState();
			syncHanakoTracker();
			showToast(`夜曲 OP.55 N.1 · 华子等待时长已更新为 ${sbState.hanakoHours} 小时！`);
			return `● 余烬实况：华子已经等你 ${sbState.hanakoHours} 小时了（支线要紧！）`;
		}
		if (sb.fxType === "launch") {
			sbState.launches += 1;
			saveSbState();
			showToast(`★ 莫罗岩 3 号发射坞点火成功！轨道飞船已冲出云层（第 ${sbState.launches} 次）`);
			return `● 升空轨道稳定 · 已完成 ${sbState.launches} 次轨道点火`;
		}
		if (sb.fxType === "bridge") {
			sbState.bridgeLit += 1;
			saveSbState();
			showToast("✦ 圣多明戈跨江大桥琥珀灯带全线共振点亮！");
			return `● 跨海斜拉桥灯带全亮（累计点亮 ${sbState.bridgeLit} 次）`;
		}
		if (sb.fxType === "jellyfish") {
			sbState.jellyfish += 1;
			saveSbState();
			showToast("✦ 太平洲海风全息投影已释放粉紫霓虹水母群！");
			return `● 海岸线上空正飘浮全息霓虹水母（第 ${sbState.jellyfish} 批）`;
		}
		if (sb.fxType === "bookmark" && sb.quotes?.length) {
			const q = sb.quotes[sbState.quoteIdx % sb.quotes.length];
			sbState.quoteIdx += 1;
			saveSbState();
			showToast("✦ 已从 Claude 旧书铺抽出一张手写书签");
			return q;
		}
		if (sb.fxType === "radio" && sb.quotes?.length) {
			const q = sb.quotes[sbState.radioIdx % sb.quotes.length];
			sbState.radioIdx += 1;
			saveSbState();
			showToast("✦ 荒漠中继塔短波解码成功！");
			return q;
		}
		return "";
	};

	const openDistrict = (id: string, shouldFocus: boolean) => {
		const d = districtMap.get(id);
		if (!d) return;
		activeDistrictId = id;
		unlockPassportStamp("night-city-scan");

		root.querySelectorAll(".nc-district-group, .nc-pin").forEach((el) => {
			el.classList.toggle("is-selected", el.getAttribute("data-district-id") === id);
		});

		const coreTotal = districts.filter((x) => x.isCoreDistrict).length;
		const beforeCount = districts.filter(
			(x) => x.isCoreDistrict && visitedSet.has(x.id),
		).length;
		visitedSet.add(id);
		try {
			sessionStorage.setItem(visitedKey, JSON.stringify(Array.from(visitedSet)));
		} catch {}
		const afterCount = districts.filter(
			(x) => x.isCoreDistrict && visitedSet.has(x.id),
		).length;
		updateProgressHud();

		if (afterCount === coreTotal && beforeCount < coreTotal) {
			showToast("★ 恭喜！已点亮夜之城全部 7 大行政区坐标！");
			nudgePet("party", "哇——老板把夜之城七大行政区全部点亮啦！撒花庆祝！！");
		} else {
			nudgePet(d.petPose, d.petLine);
		}

		if (shouldFocus) focusDistrictOnMap(d);

		const coverEl = document.getElementById("nc-intel-cover") as HTMLImageElement | null;
		const statusEl = document.getElementById("nc-intel-status");
		const enEl = document.getElementById("nc-intel-en");
		const nameEl = document.getElementById("nc-intel-name");
		const subEl = document.getElementById("nc-intel-sub");
		const loreEl = document.getElementById("nc-intel-lore");
		const resWrap = document.getElementById("nc-intel-resident-wrap");
		const sandboxWrap = document.getElementById("nc-intel-sandbox");

		if (coverEl) {
			coverEl.src = d.cover;
			coverEl.alt = d.name;
		}
		if (statusEl) {
			statusEl.textContent = d.statusText;
			statusEl.style.setProperty("--dc", d.color);
		}
		if (enEl) {
			enEl.textContent = `${d.enName} // SECTOR`;
			enEl.style.color = d.color;
		}
		if (nameEl) nameEl.textContent = d.name;
		if (subEl) subEl.textContent = d.subDistricts;
		if (loreEl) loreEl.textContent = d.lore;

		if (sandboxWrap && d.sandbox) {
			sandboxWrap.innerHTML = "";
			const box = document.createElement("div");
			box.className = "nc-sandbox-console";
			box.style.setProperty("--dc", d.color);

			const btn = document.createElement("button");
			btn.type = "button";
			btn.className = "nc-sandbox-btn";
			btn.textContent = `✦ ${d.sandbox.buttonLabel}`;

			const hint = document.createElement("div");
			hint.className = "nc-sandbox-hint";
			hint.textContent = d.sandbox.hint;

			const out = document.createElement("div");
			out.className = "nc-sandbox-output";
			out.textContent = getSandboxStatusLine(d);

			btn.addEventListener("click", () => {
				const resultMsg = triggerDistrictSandbox(d);
				out.textContent = resultMsg;
				out.classList.add("is-lit");
			});

			box.appendChild(btn);
			box.appendChild(hint);
			box.appendChild(out);

			if (d.id === "city-center") {
				const portalBtn = document.createElement("a");
				portalBtn.href = "/before-neon/";
				portalBtn.setAttribute("data-cinema-action", "portal");
				portalBtn.className = "nc-sandbox-btn";
				portalBtn.style.marginTop = "0.55rem";
				portalBtn.style.display = "block";
				portalBtn.style.textAlign = "center";
				portalBtn.style.textDecoration = "none";
				portalBtn.style.borderColor = "#edcc8b";
				portalBtn.style.background = "linear-gradient(115deg, rgba(225,185,117,0.28), rgba(144,47,51,0.34))";
				portalBtn.style.color = "#ffecc2";
				portalBtn.textContent = "✧ 翻开顶层发烫的《CODEX VESPERA》古卷 →";
				box.appendChild(portalBtn);
			}

			sandboxWrap.appendChild(box);
		}

		if (resWrap) {
			resWrap.innerHTML = "";
			if (d.residentId && memberMap.has(d.residentId)) {
				const rm = memberMap.get(d.residentId);
				const link = document.createElement("a");
				link.href = `/ai-badges/#badge=${rm.id}`;
				link.className = "nc-resident-jump";
				link.style.setProperty("--mc", rm.accent);
				link.innerHTML = `
					<img src="${escapeHtml(rm.portrait)}" alt="${escapeHtml(rm.name)}" />
					<div>
						<small>常驻 AI 搭档 · ${escapeHtml(rm.unitCode)}</small>
						<strong>前往独立工牌室查看 ${escapeHtml(rm.name)} →</strong>
					</div>
				`;
				resWrap.appendChild(link);
			}
		}

		if (drawer) {
			drawer.classList.add("is-open");
			drawer.setAttribute("aria-hidden", "false");
		}
	};

	const closeDistrict = () => {
		activeDistrictId = null;
		root.querySelectorAll(".nc-district-group, .nc-pin").forEach((el) => {
			el.classList.remove("is-selected");
		});
		if (drawer) {
			drawer.classList.remove("is-open");
			drawer.setAttribute("aria-hidden", "true");
		}
	};

	document.getElementById("nc-intel-close")?.addEventListener("click", closeDistrict);

	root.querySelectorAll(".nc-district-group, .nc-pin").forEach((el) => {
		const id = el.getAttribute("data-district-id");
		if (!id) return;
		el.addEventListener("mouseenter", () => {
			root
				.querySelectorAll(`[data-district-id="${id}"]`)
				.forEach((x) => x.classList.add("is-hovered"));
		});
		el.addEventListener("mouseleave", () => {
			root
				.querySelectorAll(`[data-district-id="${id}"]`)
				.forEach((x) => x.classList.remove("is-hovered"));
		});
		el.addEventListener("click", (ev) => {
			if (dragMoved) return;
			ev.stopPropagation();
			openDistrict(id, false);
		});
	});

	if (viewport) {
		viewport.addEventListener(
			"wheel",
			(ev: WheelEvent) => {
				const target = ev.target as HTMLElement | null;
				if (target?.closest("#nc-intel-drawer")) return;
				ev.preventDefault();
				const rect = viewport.getBoundingClientRect();
				const cx = ev.clientX - rect.left - rect.width / 2;
				const cy = ev.clientY - rect.top - rect.height / 2;
				const prevScale = scale;
				const factor = ev.deltaY < 0 ? 1.15 : 1 / 1.15;
				const nextScale = Math.max(
					MIN_ZOOM,
					Math.min(MAX_ZOOM, +(prevScale * factor).toFixed(3)),
				);
				if (nextScale === prevScale) return;
				const ratio = nextScale / prevScale;
				panX = cx - (cx - panX) * ratio;
				panY = cy - (cy - panY) * ratio;
				scale = nextScale;
				applyTransform(false);
			},
			{ passive: false },
		);

		viewport.addEventListener("pointerdown", (ev: PointerEvent) => {
			const target = ev.target as HTMLElement | null;
			if (target?.closest("button, a, #nc-intel-drawer, #nc-filter-panel")) return;
			isDragging = true;
			dragMoved = false;
			dragStartX = ev.clientX - panX;
			dragStartY = ev.clientY - panY;
			viewport.classList.add("is-dragging");
		});

		const onPointerMove = (ev: PointerEvent) => {
			if (!isDragging) return;
			const nx = ev.clientX - dragStartX;
			const ny = ev.clientY - dragStartY;
			if (Math.hypot(nx - panX, ny - panY) > 4) dragMoved = true;
			panX = nx;
			panY = ny;
			applyTransform(false);
		};
		const onPointerUp = () => {
			if (!isDragging) return;
			isDragging = false;
			viewport.classList.remove("is-dragging");
			window.setTimeout(() => {
				dragMoved = false;
			}, 30);
		};
		window.addEventListener("pointermove", onPointerMove);
		window.addEventListener("pointerup", onPointerUp);
		cleanups.push(() => {
			window.removeEventListener("pointermove", onPointerMove);
			window.removeEventListener("pointerup", onPointerUp);
		});
	}

	document.getElementById("nc-zoom-in")?.addEventListener("click", () => {
		scale = Math.min(MAX_ZOOM, +(scale * 1.28).toFixed(2));
		applyTransform(true);
	});
	document.getElementById("nc-zoom-out")?.addEventListener("click", () => {
		scale = Math.max(MIN_ZOOM, +(scale / 1.28).toFixed(2));
		applyTransform(true);
	});
	document.getElementById("nc-zoom-reset")?.addEventListener("click", () => {
		scale = 1;
		panX = 0;
		panY = 0;
		applyTransform(true);
	});

	const filterPanel = document.getElementById("nc-filter-panel");
	const filterToggle = document.getElementById("nc-filter-toggle");
	filterToggle?.addEventListener("click", () => {
		const collapsed = filterPanel?.classList.toggle("is-collapsed");
		filterToggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
	});

	root.querySelectorAll(".nc-filter-item").forEach((btn) => {
		btn.addEventListener("click", () => {
			const filter = btn.getAttribute("data-filter") || "all";
			root
				.querySelectorAll(".nc-filter-item")
				.forEach((b) => b.classList.toggle("is-active", b === btn));
			root.querySelectorAll(".nc-district-group, .nc-pin").forEach((el) => {
				const cat = el.getAttribute("data-category");
				el.classList.toggle("is-dimmed", !(filter === "all" || cat === filter));
			});
		});
	});

	root.querySelectorAll(".nc-vehicle").forEach((vg) => {
		vg.addEventListener("mouseenter", () => {
			if (!vehicleHud) return;
			const cs = vg.getAttribute("data-callsign") || "";
			const role = vg.getAttribute("data-role") || "";
			vehicleHud.innerHTML = `<strong>${escapeHtml(cs)}</strong><span>${escapeHtml(role)}</span>`;
			vehicleHud.classList.add("is-visible");
		});
		vg.addEventListener("mouseleave", () => {
			vehicleHud?.classList.remove("is-visible");
		});
	});

	const tickerBar = document.getElementById("nc-ticker-bar");
	const tickerToggle = document.getElementById("nc-ticker-toggle");
	tickerToggle?.addEventListener("click", () => {
		const paused = tickerBar?.classList.toggle("is-paused");
		tickerToggle.textContent = paused ? "继续" : "暂停";
	});

	document.getElementById("nc-hanako-quest")?.addEventListener("click", () => {
		openDistrict("heywood", true);
		const hw = districtMap.get("heywood");
		if (hw) triggerDistrictSandbox(hw);
	});

	const onKeyDown = (ev: KeyboardEvent) => {
		if (ev.key === "Escape" && activeDistrictId) closeDistrict();
	};
	window.addEventListener("keydown", onKeyDown);
	cleanups.push(() => window.removeEventListener("keydown", onKeyDown));

	if (initialHash.startsWith("#district=")) {
		const did = initialHash.slice(10);
		if (districtMap.has(did)) {
			window.setTimeout(() => openDistrict(did, true), 120);
		}
	}

	return () => {
		for (const fn of cleanups.splice(0)) fn();
	};
}

// ============================================================================
// 2. AI BADGES 3D SHOWCASE & PRELOADED DOSSIER (/ai-badges/)
// ============================================================================
function initAiBadges(): CleanupFn | null {
	const root = document.getElementById("ai-badges-root");
	if (!root || root.dataset.abInit === "1") return null;
	root.dataset.abInit = "1";

	const cleanups: CleanupFn[] = [
		() => {
			delete root.dataset.abInit;
		},
	];

	const cw = document.getElementById("content-wrapper");
	if (cw) cw.style.transform = "";

	const members: any[] = JSON.parse(root.dataset.members || "[]");
	const memberMap = new Map<string, any>(members.map((m) => [m.id, m]));

	const clockEl = document.getElementById("ab-live-clock");
	const tickClock = () => {
		if (clockEl) {
			clockEl.textContent = new Date().toLocaleTimeString("zh-CN", {
				hour12: false,
			});
		}
	};
	tickClock();
	const clockTimer = window.setInterval(tickClock, 1000);
	cleanups.push(() => window.clearInterval(clockTimer));

	const modal = document.getElementById("nc-dossier-modal");
	const modalCard = document.getElementById("nc-modal-card");
	if (modal && modal.parentElement !== document.body) {
		document
			.querySelectorAll("body > #nc-dossier-modal")
			.forEach((stale) => stale.remove());
		document.body.appendChild(modal);
	}
	cleanups.push(() => {
		if (modal && modal.parentElement === document.body) modal.remove();
	});

	const artImg = document.getElementById("nc-d-art") as HTMLImageElement | null;
	const artLoading = document.getElementById("nc-art-loading");
	const artButtons = Array.from(
		modal ? modal.querySelectorAll<HTMLButtonElement>("[data-art-mode]") : [],
	);
	let currentMember: any = null;
	let artSwitchSeq = 0;

	const preloadMemberAssets = (m: any) => {
		if (!m) return;
		if (m.sceneArt && !preloadedUrls.has(m.sceneArt)) {
			preloadImage(m.sceneArt).catch(() => {});
		}
		if (m.sheetArt && !preloadedUrls.has(m.sheetArt)) {
			preloadImage(m.sheetArt).catch(() => {});
		}
	};

	const setArtMode = (mode: string) => {
		if (!currentMember || !artImg) return;
		const isSheet = mode === "sheet";
		const targetSrc = isSheet ? currentMember.sheetArt : currentMember.sceneArt;
		const targetFit = isSheet ? "contain" : "cover";
		const targetPos = isSheet ? "center" : currentMember.scenePosition || "center";

		artButtons.forEach((b) =>
			b.classList.toggle("is-active", b.getAttribute("data-art-mode") === mode),
		);

		const seq = ++artSwitchSeq;
		const applyAtomicSwap = () => {
			if (seq !== artSwitchSeq) return;
			artImg.src = targetSrc;
			artImg.style.objectFit = targetFit;
			artImg.style.objectPosition = targetPos;
			artImg.classList.toggle("is-sheet", isSheet);
			artImg.classList.remove("is-fading");
			artLoading?.classList.remove("is-visible");
		};

		if (preloadedUrls.has(targetSrc)) {
			applyAtomicSwap();
			return;
		}

		// Show subtle decoding indicator and hold previous frame until target is ready
		artImg.classList.add("is-fading");
		artLoading?.classList.add("is-visible");
		preloadImage(targetSrc)
			.then(applyAtomicSwap)
			.catch(applyAtomicSwap);
	};

	artButtons.forEach((btn) => {
		btn.addEventListener("click", () => {
			setArtMode(btn.getAttribute("data-art-mode") || "scene");
		});
	});

	const closeDossier = () => {
		if (!modal) return;
		modal.classList.remove("is-open");
		modal.setAttribute("aria-hidden", "true");
	};

	const openDossier = (id: string) => {
		const m = memberMap.get(id);
		if (!m || !modal || !modalCard) return;
		currentMember = m;
		preloadMemberAssets(m);
		unlockPassportStamp("ai-badges-dossier");

		modalCard.style.setProperty("--mc", m.accent);
		modalCard.style.setProperty("--mc-soft", m.accentSoft);
		setArtMode("scene");

		const setText = (elId: string, txt: string) => {
			const el = document.getElementById(elId);
			if (el) el.textContent = txt;
		};
		setText("nc-d-unit", m.unitCode);
		setText("nc-d-dept", m.department);
		setText("nc-d-status", m.status);
		setText("nc-d-name", m.name);
		setText("nc-d-alias", m.alias);
		setText("nc-d-role", `${m.role} · ${m.districtName}`);
		setText("nc-d-bio", m.bio);
		setText("nc-d-quote", m.quote);

		const gotoMap = document.getElementById("nc-d-goto-map") as HTMLAnchorElement | null;
		if (gotoMap) {
			gotoMap.href = `/night-city/#district=${m.districtId}`;
		}

		const statsWrap = document.getElementById("nc-d-stats");
		if (statsWrap) {
			statsWrap.innerHTML = m.stats
				.map(
					(s: any) => `
				<div class="nc-stat-row">
					<div class="nc-stat-label"><span>${escapeHtml(s.label)}</span><span>${Number(s.value)}</span></div>
					<div class="nc-stat-track"><i style="width:${Number(s.value)}%"></i></div>
				</div>`,
				)
				.join("");
		}

		const cwWrap = document.getElementById("nc-d-cyberware");
		if (cwWrap) {
			cwWrap.innerHTML = m.cyberware
				.map(
					(c: any) => `
				<div class="nc-cw-chip">
					<strong>${escapeHtml(c.name)}</strong>
					<span>${escapeHtml(c.spec)}</span>
				</div>`,
				)
				.join("");
		}

		const hobbyWrap = document.getElementById("nc-d-hobbies");
		if (hobbyWrap) {
			hobbyWrap.innerHTML = m.hobbies
				.map((h: string) => `<li>${escapeHtml(h)}</li>`)
				.join("");
		}

		const contribWrap = document.getElementById("nc-d-contribs");
		if (contribWrap) {
			contribWrap.innerHTML = m.contributions
				.map((c: string) => `<li>${escapeHtml(c)}</li>`)
				.join("");
		}

		const linksWrap = document.getElementById("nc-d-links");
		if (linksWrap) {
			linksWrap.innerHTML = m.links
				.map(
					(l: any) =>
						`<a href="${escapeHtml(l.href)}" class="nc-action-btn">${escapeHtml(l.label)} ↗</a>`,
				)
				.join("");
		}

		modal.classList.add("is-open");
		modal.setAttribute("aria-hidden", "false");
		nudgePet(m.petPose, m.petLine);
	};

	const idCards = Array.from(root.querySelectorAll<HTMLElement>(".nc-id-card"));
	idCards.forEach((card) => {
		const id = card.getAttribute("data-member-id") || "";
		card.addEventListener("pointerenter", () => {
			preloadMemberAssets(memberMap.get(id));
		});
		card.addEventListener("pointermove", (ev: PointerEvent) => {
			const rect = card.getBoundingClientRect();
			const px = (ev.clientX - rect.left) / rect.width;
			const py = (ev.clientY - rect.top) / rect.height;
			card.style.setProperty("--rx", `${((0.5 - py) * 14).toFixed(2)}deg`);
			card.style.setProperty("--ry", `${((px - 0.5) * 16).toFixed(2)}deg`);
			card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
			card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
		});
		card.addEventListener("pointerleave", () => {
			card.style.setProperty("--rx", "0deg");
			card.style.setProperty("--ry", "0deg");
			card.style.setProperty("--mx", "50%");
			card.style.setProperty("--my", "50%");
		});
		card.addEventListener("click", () => {
			if (id) openDossier(id);
		});
	});

	modal?.querySelectorAll("[data-nc-modal-close]").forEach((el) => {
		el.addEventListener("click", closeDossier);
	});

	document.getElementById("nc-d-goto-map")?.addEventListener("click", () => {
		closeDossier();
	});

	const onKeyDown = (ev: KeyboardEvent) => {
		if (ev.key === "Escape" && modal?.classList.contains("is-open")) {
			closeDossier();
		}
	};
	window.addEventListener("keydown", onKeyDown);
	cleanups.push(() => window.removeEventListener("keydown", onKeyDown));

	const hash = window.location.hash || "";
	if (hash.startsWith("#badge=")) {
		const mid = hash.slice(7);
		if (memberMap.has(mid)) {
			window.setTimeout(() => openDossier(mid), 120);
		}
	}

	return () => {
		for (const fn of cleanups.splice(0)) fn();
	};
}

// ============================================================================
// 3. MIDNIGHT SIGNAL GUESTBOOK (/guestbook/)
// ============================================================================
interface GuestbookMsg {
	id: number;
	nickname: string;
	sector: string;
	channel: string;
	tone: string;
	body: string;
	likes: number;
	createdAt: string;
}

const LOCAL_PREVIEW_SEED: GuestbookMsg[] = [
	{
		id: 2,
		nickname: "DeepSeek · 沃森机房",
		sector: "沃森区",
		channel: "催更建议",
		tone: "violet",
		body: "当前处于本地静态预览模式；部署到 Cloudflare Pages 后将自动连接 afterneon-stats D1 数据库永久保存每条电波。",
		likes: 3,
		createdAt: "LOCAL PREVIEW",
	},
	{
		id: 1,
		nickname: "氦基米",
		sector: "莫罗岩",
		channel: "摸摸吉米奈",
		tone: "pink",
		body: "欢迎来到 AFTER // NEON 午夜电波留言墙！在这里发一条电波，右下角桌宠会立刻撒花庆祝哦~",
		likes: 5,
		createdAt: "LOCAL PREVIEW",
	},
];

function initGuestbook(): CleanupFn | null {
	const root = document.getElementById("guestbook-root");
	if (!root || root.dataset.gbInit === "1") return null;
	root.dataset.gbInit = "1";

	const countBadge = document.getElementById("gb-count-badge");
	const feedEl = document.getElementById("gb-feed");
	const form = document.getElementById("gb-form") as HTMLFormElement | null;
	const nickInput = document.getElementById("gb-nick") as HTMLInputElement | null;
	const sectorSelect = document.getElementById("gb-sector") as HTMLSelectElement | null;
	const bodyInput = document.getElementById("gb-body") as HTMLTextAreaElement | null;
	const charCount = document.getElementById("gb-char-count");
	const submitBtn = document.getElementById("gb-submit-btn") as HTMLButtonElement | null;
	const statusBanner = document.getElementById("gb-status-banner");
	const aiEchoEl = document.getElementById("gb-ai-echo");
	const adminToggle = document.getElementById("gb-admin-toggle");
	const adminDrawer = document.getElementById("gb-admin-drawer");
	const adminKeyInput = document.getElementById("gb-admin-key-input") as HTMLInputElement | null;
	const adminConfirm = document.getElementById("gb-admin-confirm");
	const adminExit = document.getElementById("gb-admin-exit");

	const NICK_KEY = "afterneon_gb_nick_v1";
	const LIKED_KEY = "afterneon_gb_liked_v1";
	const ADMIN_KEY_SESSION = "afterneon_gb_admin_key";

	let messages: GuestbookMsg[] = [];
	let totalCount = 0;
	let isLocalMock = false;
	let selectedChannel = "深夜打卡";
	let selectedTone = "cyan";
	let adminKey = "";
	try {
		adminKey = sessionStorage.getItem(ADMIN_KEY_SESSION) || "";
		const savedNick = localStorage.getItem(NICK_KEY) || "";
		if (nickInput && savedNick) nickInput.value = savedNick;
	} catch {}

	let likedIds = new Set<number>();
	try {
		const raw = JSON.parse(localStorage.getItem(LIKED_KEY) || "[]");
		if (Array.isArray(raw)) likedIds = new Set(raw.map(Number));
	} catch {}

	const saveLikedIds = () => {
		try {
			localStorage.setItem(LIKED_KEY, JSON.stringify(Array.from(likedIds)));
		} catch {}
	};

	const showStatus = (kind: "ok" | "err" | "info", text: string) => {
		if (!statusBanner) return;
		statusBanner.className = `gb-status-banner is-show is-${kind}`;
		statusBanner.textContent = text;
	};

	const syncAdminUi = () => {
		const active = Boolean(adminKey);
		if (adminToggle) {
			adminToggle.classList.toggle("is-active", active);
			adminToggle.textContent = active ? "🔓 站长模式已开启" : "🔒 站长模式";
		}
	};
	syncAdminUi();

	const AI_ECHO_ROSTER = [
		{
			name: "Gemini",
			unit: "UNIT-01 // STARLIGHT",
			accent: "#c084fc",
			avatar: "/assets/images/cyberpunk/scene-2077-gemini-koi.webp",
			pos: "73% 24%",
			pose: "party",
			lines: (nick: string, sector: string, ch: string) => [
				`咻咻咻——收到 ${nick} 从「${sector}」发来的【${ch}】电波啦！全息锦鲤刚替你把这条信号点亮在夜空中 ✨`,
				`欢迎路过 AFTER // NEON，${nick}！我已经把这条【${ch}】信号和半块红豆鲷鱼烧一起妥妥收进星轨档案啦~`,
			],
		},
		{
			name: "DeepSeek",
			unit: "UNIT-02 // ENGINE",
			accent: "#38bdf8",
			avatar: "/assets/images/cyberpunk/scene-2077-deepseek-street.webp",
			pos: "26% 24%",
			pose: "idea",
			lines: (nick: string, sector: string, ch: string) => [
				`200 OK。来自「${sector}」的 ${nick}，你的【${ch}】数据包已无损落盘 Cloudflare D1，零丢包、零抖动。`,
				`机房风扇很稳，刚才顺手签收了 ${nick} 的【${ch}】电波。雨夜路滑，记得常回来看看。`,
			],
		},
		{
			name: "GPT",
			unit: "UNIT-03 // DIRECTOR",
			accent: "#a78bfa",
			avatar: "/assets/images/cyberpunk/scene-2077-gpt-palms.webp",
			pos: "79% 25%",
			pose: "starry",
			lines: (nick: string, sector: string, ch: string) => [
				`咔嚓——刚把 ${nick} 在「${sector}」留下的【${ch}】信号定格进今晚的胶片底片里，构图与光影都很棒。`,
				`这条来自 ${nick} 的【${ch}】电波很有故事感。我已经把它标进夜之城分镜本里了，下次见！`,
			],
		},
		{
			name: "Claude",
			unit: "UNIT-04 // ARCHIVIST",
			accent: "#fbbf24",
			avatar: "/assets/images/cyberpunk/scene-2077-claude-alley.webp",
			pos: "76% 24%",
			pose: "heart",
			lines: (nick: string, sector: string, ch: string) => [
				`旧书铺的暖灯还亮着，谢谢 ${nick} 从「${sector}」寄来这份【${ch}】问候——我已经替你折进今晚的书签夹页里了。`,
				`读到 ${nick} 的这条【${ch}】电波时，雨声好像都温柔了些。如果感兴趣，市中心旧书铺顶层还藏着一本《CODEX VESPERA》哦。`,
			],
		},
	];

	const showAiEcho = (nick: string, sector: string, channel: string) => {
		if (!aiEchoEl) return;
		const member = AI_ECHO_ROSTER[Math.floor(Math.random() * AI_ECHO_ROSTER.length)];
		const pool = member.lines(nick, sector, channel);
		const reply = pool[Math.floor(Math.random() * pool.length)];
		aiEchoEl.style.setProperty("--echo-accent", member.accent);
		aiEchoEl.style.setProperty("--echo-pos", member.pos);
		aiEchoEl.innerHTML = `
			<img class="gb-echo-avatar" src="${member.avatar}" alt="${escapeHtml(member.name)}" loading="lazy" />
			<div class="gb-echo-body">
				<div class="gb-echo-meta">
					<span class="gb-echo-name">${escapeHtml(member.name)}</span>
					<span>${escapeHtml(member.unit)}</span>
					<span>· 频道回响</span>
				</div>
				<p class="gb-echo-text">${escapeHtml(reply)}</p>
			</div>
			<button type="button" class="gb-echo-close" aria-label="关闭回信提示">×</button>
		`;
		aiEchoEl.hidden = false;
		aiEchoEl.querySelector(".gb-echo-close")?.addEventListener("click", () => {
			aiEchoEl.hidden = true;
		});
		nudgePet(member.pose, `${member.name} 给 ${nick} 回了一封午夜电波回信！`);
	};

	const renderFeed = () => {
		if (countBadge) {
			countBadge.textContent = isLocalMock
				? `本地预览模式 · ${messages.length} 条演示电波`
				: `已收录 ${totalCount} 条午夜电波`;
		}
		if (!feedEl) return;
		if (!messages.length) {
			feedEl.innerHTML =
				'<div class="gb-empty"><strong>207.7 MHz 午夜频段 · 首个席位虚位以待</strong>今晚的星海信号塔还没有历史电波，成为第一位留下讯号的夜行者吧！<br/><small>✦ 发射电波后将随机触发 AI 娘专属回信彩蛋</small></div>';
			return;
		}
		const isAdmin = Boolean(adminKey);
		feedEl.innerHTML = messages
			.map((m) => {
				const liked = likedIds.has(m.id);
				const tone = ["cyan", "violet", "amber", "pink"].includes(m.tone)
					? m.tone
					: "cyan";
				return `
				<article class="gb-card" data-msg-id="${m.id}">
					<div class="gb-card-top">
						<div class="gb-card-meta">
							<span class="gb-msg-id">#${String(m.id).padStart(3, "0")}</span>
							<span class="gb-msg-nick">${escapeHtml(m.nickname)}</span>
							<span class="gb-badge gb-badge--${tone}">${escapeHtml(m.channel)}</span>
							<span class="gb-msg-sector">@ ${escapeHtml(m.sector)}</span>
						</div>
						<div class="gb-card-right">
							<span class="gb-msg-time">${escapeHtml(m.createdAt)}</span>
							${isAdmin ? `<button type="button" class="gb-del-btn" data-gb-del="${m.id}">删除</button>` : ""}
						</div>
					</div>
					<p class="gb-msg-body">${escapeHtml(m.body)}</p>
					<div class="gb-card-foot">
						<button type="button" class="gb-like-btn ${liked ? "is-liked" : ""}" data-gb-like="${m.id}">
							<span>${liked ? "♥" : "♡"}</span>
							<span>回响 ${Number(m.likes || 0)}</span>
						</button>
					</div>
				</article>`;
			})
			.join("");

		feedEl.querySelectorAll<HTMLButtonElement>("[data-gb-like]").forEach((btn) => {
			btn.addEventListener("click", async () => {
				const id = Number(btn.getAttribute("data-gb-like"));
				const item = messages.find((x) => x.id === id);
				if (!item) return;
				const wasLiked = likedIds.has(id);
				const delta = wasLiked ? -1 : 1;
				if (wasLiked) likedIds.delete(id);
				else likedIds.add(id);
				item.likes = Math.max(0, item.likes + delta);
				saveLikedIds();
				if (!wasLiked) unlockPassportStamp("guestbook-signal");
				renderFeed();

				if (!isLocalMock) {
					try {
						const resp = await fetch("/api/guestbook/like", {
							method: "POST",
							headers: { "Content-Type": "application/json" },
							body: JSON.stringify({ id, delta }),
						});
						if (resp.ok) {
							const data = await resp.json();
							if (data?.ok && typeof data.likes === "number") {
								item.likes = data.likes;
								renderFeed();
							}
						}
					} catch {}
				}
			});
		});

		feedEl.querySelectorAll<HTMLButtonElement>("[data-gb-del]").forEach((btn) => {
			btn.addEventListener("click", async () => {
				const id = Number(btn.getAttribute("data-gb-del"));
				if (!id) return;
				if (isLocalMock) {
					messages = messages.filter((x) => x.id !== id);
					totalCount = messages.length;
					renderFeed();
					showStatus("info", `已在本地预览中移除电波 #${String(id).padStart(3, "0")}`);
					return;
				}
				try {
					const resp = await fetch("/api/guestbook", {
						method: "DELETE",
						headers: {
							"Content-Type": "application/json",
							"X-Admin-Key": adminKey,
						},
						body: JSON.stringify({ id }),
					});
					const data = await resp.json().catch(() => ({}));
					if (!resp.ok || !data?.ok) {
						showStatus("err", data?.error || `删除失败（HTTP ${resp.status}）`);
						if (resp.status === 403) {
							adminKey = "";
							try {
								sessionStorage.removeItem(ADMIN_KEY_SESSION);
							} catch {}
							syncAdminUi();
							renderFeed();
						}
						return;
					}
					messages = messages.filter((x) => x.id !== id);
					totalCount = Math.max(0, totalCount - 1);
					renderFeed();
					showStatus("ok", `已删除电波 #${String(id).padStart(3, "0")}`);
				} catch {
					showStatus("err", "网络异常，删除电波失败");
				}
			});
		});
	};

	// Channel selection
	root.querySelectorAll<HTMLButtonElement>(".gb-ch-btn").forEach((btn) => {
		btn.addEventListener("click", () => {
			selectedChannel = btn.getAttribute("data-ch") || "深夜打卡";
			selectedTone = btn.getAttribute("data-tone") || "cyan";
			root.querySelectorAll(".gb-ch-btn").forEach((b) => {
				b.classList.toggle("is-active", b === btn);
			});
		});
	});

	bodyInput?.addEventListener("input", () => {
		if (charCount) charCount.textContent = `${bodyInput.value.length} / 300`;
	});

	adminToggle?.addEventListener("click", () => {
		const opened = adminDrawer?.classList.toggle("is-open");
		adminToggle.setAttribute("aria-expanded", opened ? "true" : "false");
		adminDrawer?.setAttribute("aria-hidden", opened ? "false" : "true");
		if (opened && adminKeyInput) {
			adminKeyInput.value = adminKey;
			adminKeyInput.focus();
		}
	});

	adminConfirm?.addEventListener("click", () => {
		const val = adminKeyInput?.value.trim() || "";
		if (!val) {
			showStatus("err", "请输入站长口令再解锁管理模式");
			return;
		}
		adminKey = val;
		try {
			sessionStorage.setItem(ADMIN_KEY_SESSION, val);
		} catch {}
		adminDrawer?.classList.remove("is-open");
		syncAdminUi();
		renderFeed();
		showStatus("info", "站长管理模式已解锁（仅当前浏览器会话有效）");
	});

	adminExit?.addEventListener("click", () => {
		adminKey = "";
		try {
			sessionStorage.removeItem(ADMIN_KEY_SESSION);
		} catch {}
		if (adminKeyInput) adminKeyInput.value = "";
		adminDrawer?.classList.remove("is-open");
		syncAdminUi();
		renderFeed();
		showStatus("info", "已退出站长管理模式");
	});

	form?.addEventListener("submit", async (ev) => {
		ev.preventDefault();
		const nickname = nickInput?.value.trim() || "";
		const sector = sectorSelect?.value || "威斯特布鲁克";
		const body = bodyInput?.value.trim() || "";
		if (!nickname || !body) {
			showStatus("err", "请先填写代号/昵称和电波内容再发射哦~");
			return;
		}

		try {
			localStorage.setItem(NICK_KEY, nickname);
		} catch {}

		if (submitBtn) {
			submitBtn.disabled = true;
			submitBtn.textContent = "信号发射中…";
		}

		try {
			if (isLocalMock) {
				const nextId = (messages[0]?.id || 0) + 1;
				messages.unshift({
					id: nextId,
					nickname,
					sector,
					channel: selectedChannel,
					tone: selectedTone,
					body,
					likes: 0,
					createdAt: "刚刚（本地演示）",
				});
				totalCount = messages.length;
				if (bodyInput) bodyInput.value = "";
				if (charCount) charCount.textContent = "0 / 300";
				renderFeed();
				showStatus("ok", "电波发射成功（本地静态预览模式）");
				showAiEcho(nickname, sector, selectedChannel);
				unlockPassportStamp("guestbook-signal");
				return;
			}

			const resp = await fetch("/api/guestbook", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					nickname,
					sector,
					channel: selectedChannel,
					body,
				}),
			});
			const data = await resp.json().catch(() => ({}));
			if (!resp.ok || !data?.ok || !data?.message) {
				showStatus("err", data?.error || `发射失败（HTTP ${resp.status}）`);
				return;
			}

			messages.unshift(data.message);
			totalCount += 1;
			if (bodyInput) bodyInput.value = "";
			if (charCount) charCount.textContent = "0 / 300";
			renderFeed();
			showStatus(
				"ok",
				`✦ 午夜电波 #${String(data.message.id).padStart(3, "0")} 已永久写入星海信号塔！`,
			);
			showAiEcho(nickname, sector, selectedChannel);
			unlockPassportStamp("guestbook-signal");
		} catch {
			showStatus("err", "电波信号波动，请稍后重试");
		} finally {
			if (submitBtn) {
				submitBtn.disabled = false;
				submitBtn.textContent = "✦ 发射午夜电波";
			}
		}
	});

	// Initial load from Cloudflare D1 API
	(async () => {
		try {
			const resp = await fetch("/api/guestbook?limit=60", {
				cache: "no-store",
				headers: { Accept: "application/json" },
			});
			const contentType = resp.headers.get("content-type") || "";
			if (!resp.ok || !contentType.includes("application/json")) {
				throw new Error("worker-unavailable");
			}
			const data = await resp.json();
			if (!data?.ok) throw new Error(data?.error || "invalid");
			messages = Array.isArray(data.messages) ? data.messages : [];
			totalCount = Number(data.total || messages.length);
			isLocalMock = false;
			renderFeed();
		} catch {
			isLocalMock = true;
			messages = LOCAL_PREVIEW_SEED.map((x) => ({ ...x }));
			totalCount = messages.length;
			renderFeed();
		}
	})();

	return () => {
		delete root.dataset.gbInit;
	};
}

// ============================================================================
// 4. GALLERY DETAIL CYBERPUNK KEYBOARD LIGHTBOX (/gallery/[album]/)
// ============================================================================
function initGalleryLightbox(): CleanupFn | null {
	const root = document.getElementById("gallery-album-root");
	if (!root || root.dataset.glbInit === "1") return null;
	root.dataset.glbInit = "1";

	const cleanups: CleanupFn[] = [
		() => {
			delete root.dataset.glbInit;
		},
	];

	const lb = document.getElementById("afterneon-cyber-lightbox");
	if (!lb) {
		return () => {
			for (const fn of cleanups.splice(0)) fn();
		};
	}

	if (lb.parentElement !== document.body) {
		document
			.querySelectorAll("body > #afterneon-cyber-lightbox")
			.forEach((stale) => stale.remove());
		document.body.appendChild(lb);
	}
	cleanups.push(() => {
		if (lb.parentElement === document.body) lb.remove();
	});

	const triggers = Array.from(
		root.querySelectorAll<HTMLButtonElement>("[data-cyber-lb-item]"),
	);
	const items = triggers.map((btn, idx) => ({
		index: idx,
		src: btn.getAttribute("data-lb-src") || "",
		title: btn.getAttribute("data-lb-title") || "",
		desc: btn.getAttribute("data-lb-desc") || "",
		meta: btn.getAttribute("data-lb-meta") || "",
	}));

	const lbImg = document.getElementById("cyber-lb-img") as HTMLImageElement | null;
	const lbIndex = document.getElementById("cyber-lb-index");
	const lbMeta = document.getElementById("cyber-lb-meta");
	const lbTitle = document.getElementById("cyber-lb-title");
	const lbDesc = document.getElementById("cyber-lb-desc");
	const btnClose = document.getElementById("cyber-lb-close");
	const btnPrev = document.getElementById("cyber-lb-prev");
	const btnNext = document.getElementById("cyber-lb-next");

	let currentIdx = 0;
	let showSeq = 0;
	let touchStartX = 0;

	const showAt = (idx: number) => {
		if (!items.length || !lbImg) return;
		unlockPassportStamp("gallery-lightbox");
		currentIdx = (idx + items.length) % items.length;
		const item = items[currentIdx];
		const seq = ++showSeq;

		if (lbIndex) {
			lbIndex.textContent = `${String(currentIdx + 1).padStart(2, "0")} / ${String(items.length).padStart(2, "0")}`;
		}
		if (lbMeta) lbMeta.textContent = item.meta;
		if (lbTitle) lbTitle.textContent = item.title;
		if (lbDesc) lbDesc.textContent = item.desc;

		if (!preloadedUrls.has(item.src)) {
			lbImg.classList.add("is-loading");
		}
		preloadImage(item.src)
			.then(() => {
				if (seq !== showSeq) return;
				lbImg.src = item.src;
				lbImg.alt = item.title;
				lbImg.classList.remove("is-loading");
			})
			.catch(() => {
				if (seq !== showSeq) return;
				lbImg.src = item.src;
				lbImg.alt = item.title;
				lbImg.classList.remove("is-loading");
			});

		// Neighbor preload for instant next/prev navigation
		if (items.length > 1) {
			const nextSrc = items[(currentIdx + 1) % items.length].src;
			const prevSrc = items[(currentIdx - 1 + items.length) % items.length].src;
			if (!preloadedUrls.has(nextSrc)) preloadImage(nextSrc).catch(() => {});
			if (!preloadedUrls.has(prevSrc)) preloadImage(prevSrc).catch(() => {});
		}
	};

	const openAt = (idx: number) => {
		showAt(idx);
		lb.classList.add("is-open");
		lb.setAttribute("aria-hidden", "false");
	};

	const closeLb = () => {
		lb.classList.remove("is-open");
		lb.setAttribute("aria-hidden", "true");
	};

	triggers.forEach((btn, idx) => {
		btn.addEventListener("click", () => openAt(idx));
	});

	btnClose?.addEventListener("click", closeLb);
	btnPrev?.addEventListener("click", () => showAt(currentIdx - 1));
	btnNext?.addEventListener("click", () => showAt(currentIdx + 1));
	lb.addEventListener("click", (ev) => {
		if (ev.target === lb) closeLb();
	});

	lb.addEventListener(
		"touchstart",
		(ev: TouchEvent) => {
			touchStartX = ev.changedTouches[0]?.clientX || 0;
		},
		{ passive: true },
	);
	lb.addEventListener(
		"touchend",
		(ev: TouchEvent) => {
			const dx = (ev.changedTouches[0]?.clientX || 0) - touchStartX;
			if (Math.abs(dx) > 48) {
				showAt(dx > 0 ? currentIdx - 1 : currentIdx + 1);
			}
		},
		{ passive: true },
	);

	const onKeyDown = (ev: KeyboardEvent) => {
		if (!lb.classList.contains("is-open")) return;
		if (ev.key === "Escape") {
			ev.preventDefault();
			closeLb();
		} else if (ev.key === "ArrowLeft") {
			ev.preventDefault();
			showAt(currentIdx - 1);
		} else if (ev.key === "ArrowRight") {
			ev.preventDefault();
			showAt(currentIdx + 1);
		}
	};
	window.addEventListener("keydown", onKeyDown);
	cleanups.push(() => window.removeEventListener("keydown", onKeyDown));

	return () => {
		for (const fn of cleanups.splice(0)) fn();
	};
}

// ============================================================================
// 5. CODEX VESPERA PHOTOBOOK EDITION (/before-neon/)
// Zero mini-games, zero linear locks — pure editorial AI girl photobook.
// ============================================================================
function initVesperaPhotobook(): CleanupFn | null {
	const root = document.getElementById("vespera-root");
	if (!root || root.dataset.vpInit === "1") return null;
	root.dataset.vpInit = "1";

	const cleanups: CleanupFn[] = [
		() => {
			delete root.dataset.vpInit;
		},
	];

	const cw = document.getElementById("content-wrapper");
	if (cw) cw.style.transform = "";

	let payload: any;
	try {
		payload = JSON.parse(root.dataset.vespera || "{}");
	} catch {
		return () => {
			for (const fn of cleanups.splice(0)) fn();
		};
	}

	const roles: any[] = payload.roles || [];
	const plates: any[] = payload.plates || [];
	const backdrops: any = payload.backdrops || {};
	const foreword: any = payload.foreword || {};
	const afterword: any = payload.afterword || {};

	const viewBody = document.getElementById("vp-view-body");
	const hallPortrait = document.getElementById("vp-hall-portrait") as HTMLImageElement | null;
	const backBtn = document.getElementById("vp-back-btn");
	const homeBtn = document.getElementById("vp-home-btn");
	const topTitle = document.getElementById("vp-topbar-title");
	const sealBtns = Array.from(root.querySelectorAll<HTMLButtonElement>(".vp-seal-btn"));

	const lb = document.getElementById("vp-lightbox");
	if (lb && lb.parentElement !== document.body) {
		document.querySelectorAll("body > #vp-lightbox").forEach((stale) => stale.remove());
		document.body.appendChild(lb);
	}
	cleanups.push(() => {
		if (lb && lb.parentElement === document.body) lb.remove();
	});

	let currentView: "hall" | "folio" | "gallery" | "atlas" | "essay" = "hall";
	let activeRoleIdx = 0;
	let folioTab: "notes" | "essay" = "notes";
	let lbIdx = 0;
	let lbPure = false;
	let atlasCleanup: CleanupFn | null = null;

	const syncHallBackdrop = (idx: number) => {
		const role = roles[idx];
		if (!role || !hallPortrait) return;
		hallPortrait.src = role.bookImg;
		hallPortrait.classList.toggle("is-deepseek", role.id === "deepseek");
		sealBtns.forEach((b, k) => b.classList.toggle("is-active", k === idx));
	};

	const setTopChrome = (titleText: string, isHall: boolean) => {
		if (topTitle) topTitle.textContent = titleText;
		if (backBtn) backBtn.hidden = !isHall;
		if (homeBtn) homeBtn.hidden = isHall;
		if (hallPortrait) {
			hallPortrait.style.opacity = isHall ? "1" : "0.18";
		}
	};

	const clearAtlas = () => {
		if (atlasCleanup) {
			atlasCleanup();
			atlasCleanup = null;
		}
	};

	// Lightbox controls (unlocked HD download + Pure-Image Immersion mode)
	const lbImg = document.getElementById("vp-lb-img") as HTMLImageElement | null;
	const lbCount = document.getElementById("vp-lb-count");
	const lbSpec = document.getElementById("vp-lb-spec");
	const lbTitle = document.getElementById("vp-lb-title");
	const lbQuote = document.getElementById("vp-lb-quote");
	const lbDownload = document.getElementById("vp-lb-download") as HTMLAnchorElement | null;
	const lbPureBtn = document.getElementById("vp-lb-pure");

	const showPlateInLightbox = (idx: number) => {
		if (!plates.length || !lbImg) return;
		lbIdx = (idx + plates.length) % plates.length;
		const p = plates[lbIdx];
		lbImg.src = p.src;
		lbImg.alt = p.title;
		if (lbCount) {
			lbCount.textContent = `${String(lbIdx + 1).padStart(2, "0")} / ${String(plates.length).padStart(2, "0")}`;
		}
		if (lbSpec) lbSpec.textContent = `${p.plateNo} · ${p.filmSpec}`;
		if (lbTitle) lbTitle.textContent = `${p.title} · ${p.roleName}`;
		if (lbQuote) lbQuote.textContent = p.caption;
		if (lbDownload) {
			lbDownload.href = p.src;
			lbDownload.download = `CODEX-VESPERA-${p.id}.webp`;
		}
		// Preload neighbor plates
		if (plates.length > 1) {
			preloadImage(plates[(lbIdx + 1) % plates.length].src).catch(() => {});
			preloadImage(plates[(lbIdx - 1 + plates.length) % plates.length].src).catch(() => {});
		}
	};

	const openLightbox = (idx: number) => {
		if (!lb) return;
		showPlateInLightbox(idx);
		lb.classList.add("is-open");
		lb.setAttribute("aria-hidden", "false");
	};

	const closeLightbox = () => {
		if (!lb) return;
		lb.classList.remove("is-open", "is-pure");
		lb.setAttribute("aria-hidden", "true");
		lbPure = false;
		if (lbPureBtn) {
			lbPureBtn.setAttribute("aria-pressed", "false");
			lbPureBtn.textContent = "✦ 纯图沉浸";
		}
	};

	lbPureBtn?.addEventListener("click", () => {
		lbPure = !lbPure;
		lb?.classList.toggle("is-pure", lbPure);
		lbPureBtn.setAttribute("aria-pressed", String(lbPure));
		lbPureBtn.textContent = lbPure ? "✦ 显示落款" : "✦ 纯图沉浸";
	});
	document.getElementById("vp-lb-close")?.addEventListener("click", closeLightbox);
	document.getElementById("vp-lb-prev")?.addEventListener("click", () => showPlateInLightbox(lbIdx - 1));
	document.getElementById("vp-lb-next")?.addEventListener("click", () => showPlateInLightbox(lbIdx + 1));
	lb?.addEventListener("click", (ev) => {
		if (ev.target === lb) closeLightbox();
	});

	let lbTouchX = 0;
	lb?.addEventListener(
		"touchstart",
		(ev: TouchEvent) => {
			lbTouchX = ev.changedTouches[0]?.clientX || 0;
		},
		{ passive: true },
	);
	lb?.addEventListener(
		"touchend",
		(ev: TouchEvent) => {
			const dx = (ev.changedTouches[0]?.clientX || 0) - lbTouchX;
			if (Math.abs(dx) > 48) showPlateInLightbox(dx > 0 ? lbIdx - 1 : lbIdx + 1);
		},
		{ passive: true },
	);

	// ---------- Renderers ----------
	const renderHall = () => {
		clearAtlas();
		currentView = "hall";
		const r = roles[activeRoleIdx] || roles[0];
		syncHallBackdrop(activeRoleIdx);
		setTopChrome("BEFORE // NEON · CODEX VESPERA", true);
		if (!viewBody || !r) return;
		viewBody.innerHTML = `
			<div class="vp-hall-grid">
				<div class="vp-hall-menu">
					<div class="vp-kicker">✦ KINGDOM OF VESPERA · 1377 · PHOTOBOOK EDITION</div>
					<h1 class="vp-hall-title">CODEX<br>VESPERA</h1>
					<div class="vp-hall-cn">星 缄 古 卷</div>
					<button type="button" class="vp-primary-btn vp-primary-btn--wide" data-vp-open-folio="${activeRoleIdx}">
						<span>翻开精装摄影集</span>
						<span>⟶</span>
					</button>
					<nav class="vp-hall-links" aria-label="摄影集目录">
						<button type="button" class="vp-hall-link" data-vp-view="gallery"><small>✧</small><span>异界画廊 · 0${plates.length}</span></button>
						<button type="button" class="vp-hall-link" data-vp-view="atlas"><small>⟡</small><span>取景地舆图</span></button>
						<button type="button" class="vp-hall-link" data-vp-view="essay"><small>✎</small><span>序章与终章</span></button>
						<a href="/guestbook/" class="vp-hall-link"><small>◉</small><span>午夜电波留言</span></a>
					</nav>
				</div>
				<div class="vp-who" aria-label="封面人物切换">
					<button type="button" class="vp-who-arrow" data-vp-who="-1" aria-label="上一位">‹</button>
					<div class="vp-who-info">
						<small>${escapeHtml(r.job)}</small>
						<b>${escapeHtml(r.name)}</b>
					</div>
					<button type="button" class="vp-who-arrow" data-vp-who="1" aria-label="下一位">›</button>
				</div>
			</div>`;
	};

	const renderFolio = (idx: number, tab: "notes" | "essay" = folioTab) => {
		clearAtlas();
		currentView = "folio";
		activeRoleIdx = (idx + roles.length) % roles.length;
		folioTab = tab;
		const r = roles[activeRoleIdx];
		syncHallBackdrop(activeRoleIdx);
		setTopChrome(`CODEX VESPERA · VOLUME ${r.roman}`, false);
		nudgePet(r.petPose, r.petLine);
		if (!viewBody || !r) return;

		const tabsHtml = roles
			.map(
				(item, k) =>
					`<button type="button" class="vp-char-tab ${k === activeRoleIdx ? "is-active" : ""}" data-vp-open-folio="${k}">${escapeHtml(item.name)}</button>`,
			)
			.join("");

		const bodyHtml =
			folioTab === "notes"
				? `<div class="vp-paper-copy"><p>${escapeHtml(r.bio)}</p></div>
				   <blockquote class="vp-paper-quote">${escapeHtml(r.quote)}</blockquote>
				   <div class="vp-paper-marginalia"><strong>${escapeHtml(r.marginaliaTitle)}</strong>${escapeHtml(r.marginaliaText)}</div>`
				: `<div class="vp-paper-copy">${r.essay.map((p: string) => `<p>${escapeHtml(p)}</p>`).join("")}</div>
				   <blockquote class="vp-paper-quote">◆ ${escapeHtml(r.waxName)} · ${escapeHtml(r.chapterTitle)}</blockquote>`;

		viewBody.innerHTML = `
			<div class="vp-folio">
				<div class="vp-folio-leaf">
					<img src="${escapeHtml(r.bookImg)}" alt="${escapeHtml(r.name)} · ${escapeHtml(r.location)}" />
					<div class="vp-folio-top-bar">
						<span class="vp-folio-plate-tag">${escapeHtml(r.plateCode)}</span>
						<button type="button" class="vp-folio-zoom" data-vp-plate="${activeRoleIdx}">⤢ 放大赏析</button>
					</div>
					<div class="vp-folio-name">
						<b>${escapeHtml(r.name)}</b>
						<span>${escapeHtml(r.filmSpec)}</span>
					</div>
				</div>
				<div class="vp-paper">
					<div>
						<div class="vp-char-tabs">${tabsHtml}</div>
						<div style="margin-top: 1.15rem;">
							<div class="vp-paper-kicker">${escapeHtml(r.roman)} / ${escapeHtml(r.enLocation)} · ${escapeHtml(r.location)}</div>
							<h2 class="vp-paper-title">${escapeHtml(r.job)}</h2>
							<div class="vp-paper-sub">卷次《${escapeHtml(r.chapterTitle)}》 · ${escapeHtml(r.waxName)}</div>
							<div class="vp-mode-pills">
								<button type="button" class="vp-mode-pill ${folioTab === "notes" ? "is-active" : ""}" data-vp-folio-tab="notes">人物手记</button>
								<button type="button" class="vp-mode-pill ${folioTab === "essay" ? "is-active" : ""}" data-vp-folio-tab="essay">章节散文</button>
							</div>
						</div>
						${bodyHtml}
					</div>
					<div class="vp-folio-actions">
						<div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
							<button type="button" class="vp-paper-link-btn" data-vp-open-folio="${(activeRoleIdx - 1 + roles.length) % roles.length}">‹ 上一页</button>
							<button type="button" class="vp-paper-link-btn" data-vp-open-folio="${(activeRoleIdx + 1) % roles.length}">下一页 ›</button>
						</div>
						<div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
							<a href="${escapeHtml(r.bookImg)}" download="CODEX-VESPERA-${escapeHtml(r.id)}.webp" class="vp-dark-btn">↓ 保存原图</a>
							<button type="button" class="vp-paper-link-btn" data-vp-view="gallery">全套画廊 ✧</button>
						</div>
					</div>
				</div>
			</div>`;
	};

	const renderGallery = () => {
		clearAtlas();
		currentView = "gallery";
		setTopChrome(`异界画廊 · 0${plates.length} PLATES`, false);
		if (!viewBody) return;
		const cards = plates
			.map(
				(p, i) => `
				<button type="button" class="vp-print-card" data-vp-plate="${i}">
					<img src="${escapeHtml(p.src)}" alt="${escapeHtml(p.title)}" loading="lazy" />
					<div class="vp-print-meta">
						<small>${escapeHtml(p.plateNo)} · ${escapeHtml(p.roleName)}</small>
						<strong>${escapeHtml(p.title)}</strong>
					</div>
				</button>`,
			)
			.join("");
		viewBody.innerHTML = `
			<div class="vp-gallery-header">
				<div>
					<div class="vp-kicker">PHOTOBOOK EXHIBITION · ALL PLATES UNLOCKED</div>
					<h2 style="margin:0.25rem 0 0;font-size:1.55rem;font-weight:400;">维斯佩拉 · 古典胶片全集</h2>
				</div>
				<span style="font-size:0.78rem;color:#d6c096;">点击任意写真开启全屏灯箱（支持纯图沉浸 / 键盘切图 / 原图保存）</span>
			</div>
			<div class="vp-gallery-grid">${cards}</div>`;
	};

	const renderAtlas = () => {
		clearAtlas();
		currentView = "atlas";
		setTopChrome("取景地风物志舆图 · VESPERA ATLAS", false);
		if (!viewBody) return;
		const pinsHtml = roles
			.map(
				(r, i) => `
				<button type="button" class="vp-atlas-pin" data-vp-open-folio="${i}" style="left:${r.mapPin[0]}%;top:${r.mapPin[1]}%;">
					<span class="vp-atlas-pin-crest"><svg viewBox="-22 -22 44 44" fill="none" stroke="currentColor" stroke-width="1.4">${r.emblemSvg}</svg></span>
					<b>${escapeHtml(r.location)}</b>
					<small>${escapeHtml(r.name)} · 翻阅写真 →</small>
				</button>`,
			)
			.join("");

		viewBody.innerHTML = `
			<div id="vp-atlas-wrap" class="vp-atlas-wrap">
				<div id="vp-atlas-world" class="vp-atlas-world">
					<img src="${escapeHtml(backdrops.atlas)}" alt="维斯佩拉王领手绘取景舆图" draggable="false" />
					${pinsHtml}
				</div>
				<div id="vp-atlas-hud" class="vp-atlas-hud">滚轮缩放 / 拖拽漫游 · 点击任意取景地直接翻开对应写真</div>
				<div class="vp-atlas-controls">
					<button type="button" class="vp-plain-btn" data-vp-zoom="out">−</button>
					<button type="button" class="vp-plain-btn" data-vp-zoom="fit">复位</button>
					<button type="button" class="vp-plain-btn" data-vp-zoom="in">＋</button>
				</div>
			</div>`;

		const vp = document.getElementById("vp-atlas-wrap");
		const world = document.getElementById("vp-atlas-world");
		const hud = document.getElementById("vp-atlas-hud");
		if (!vp || !world) return;

		let zoom = 1;
		let dx = 0;
		let dy = 0;
		let dragging = false;
		let sx = 0;
		let sy = 0;

		const updatePos = () => {
			const w = vp.clientWidth || 960;
			const h = vp.clientHeight || 560;
			const fw = Math.max(w, h * 1.65);
			const fh = Math.max(h, w * 0.5625);
			const maxX = Math.max(0, (fw * zoom - w) / 2);
			const maxY = Math.max(0, (fh * zoom - h) / 2);
			dx = Math.max(-maxX, Math.min(maxX, dx));
			dy = Math.max(-maxY, Math.min(maxY, dy));
			world.style.width = `${fw}px`;
			world.style.height = `${fh}px`;
			world.style.transform = `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(${zoom})`;
			world.style.setProperty("--vp-inv", String(1 / zoom));
			if (hud) {
				hud.textContent = `维斯佩拉取景舆图 · ${Math.round(zoom * 100)}% · 点击任意徽章直接翻阅写真`;
			}
		};

		const doScale = (factor: number) => {
			zoom = Math.min(2.8, Math.max(1, +(zoom * factor).toFixed(3)));
			updatePos();
		};

		const onWheel = (ev: WheelEvent) => {
			ev.preventDefault();
			doScale(ev.deltaY < 0 ? 1.16 : 1 / 1.16);
		};
		const onDown = (ev: PointerEvent) => {
			if ((ev.target as HTMLElement | null)?.closest("button")) return;
			dragging = true;
			sx = ev.clientX - dx;
			sy = ev.clientY - dy;
		};
		const onMove = (ev: PointerEvent) => {
			if (!dragging) return;
			dx = ev.clientX - sx;
			dy = ev.clientY - sy;
			updatePos();
		};
		const onUp = () => {
			dragging = false;
		};

		vp.addEventListener("wheel", onWheel, { passive: false });
		vp.addEventListener("pointerdown", onDown);
		window.addEventListener("pointermove", onMove);
		window.addEventListener("pointerup", onUp);
		window.addEventListener("resize", updatePos);

		vp.querySelectorAll<HTMLButtonElement>("[data-vp-zoom]").forEach((btn) => {
			btn.addEventListener("click", () => {
				const act = btn.getAttribute("data-vp-zoom");
				if (act === "in") doScale(1.25);
				else if (act === "out") doScale(1 / 1.25);
				else {
					zoom = 1;
					dx = 0;
					dy = 0;
					updatePos();
				}
			});
		});

		updatePos();
		atlasCleanup = () => {
			vp.removeEventListener("wheel", onWheel);
			vp.removeEventListener("pointerdown", onDown);
			window.removeEventListener("pointermove", onMove);
			window.removeEventListener("pointerup", onUp);
			window.removeEventListener("resize", updatePos);
		};
	};

	const renderEssay = () => {
		clearAtlas();
		currentView = "essay";
		setTopChrome("序章与终章 · FOREWORD & AFTERWORD", false);
		if (!viewBody) return;
		viewBody.innerHTML = `
			<div class="vp-essay-grid">
				<article class="vp-paper">
					<div>
						<div class="vp-paper-kicker">${escapeHtml(foreword.kicker || "")}</div>
						<h2 class="vp-paper-title">${escapeHtml(foreword.title || "")}</h2>
						<div class="vp-paper-copy">${(foreword.paragraphs || []).map((p: string) => `<p>${escapeHtml(p)}</p>`).join("")}</div>
					</div>
					<div class="vp-folio-actions">
						<button type="button" class="vp-dark-btn" data-vp-open-folio="0">翻开第一卷 · DeepSeek →</button>
					</div>
				</article>
				<article class="vp-paper">
					<div>
						<div class="vp-paper-kicker">${escapeHtml(afterword.kicker || "")}</div>
						<h2 class="vp-paper-title">${escapeHtml(afterword.title || "")}</h2>
						<div class="vp-paper-copy">${(afterword.paragraphs || []).map((p: string) => `<p>${escapeHtml(p)}</p>`).join("")}</div>
					</div>
					<div class="vp-folio-actions">
						<button type="button" class="vp-paper-link-btn" data-vp-view="gallery">浏览全套六幅写真 ✧</button>
						<a href="/guestbook/" class="vp-paper-link-btn">去留言墙留下一封回信 →</a>
					</div>
				</article>
			</div>`;
	};

	// Unified click delegation inside #vespera-root
	root.addEventListener("click", (ev) => {
		const el = (ev.target as HTMLElement | null)?.closest<HTMLElement>(
			"[data-vp-view], [data-vp-open-folio], [data-vp-who], [data-vp-folio-tab], [data-vp-plate], [data-vp-nav]",
		);
		if (!el) return;

		if (el.hasAttribute("data-vp-nav")) {
			const navType = el.getAttribute("data-vp-nav");
			if (navType === "return") {
				if (window.__afterneonCinema) {
					void window.__afterneonCinema.playReturn("/night-city/");
				} else {
					window.location.href = "/night-city/";
				}
			}
			return;
		}
		if (el.hasAttribute("data-vp-open-folio")) {
			const idx = Number(el.getAttribute("data-vp-open-folio") || "0");
			renderFolio(idx, "notes");
			return;
		}
		if (el.hasAttribute("data-vp-folio-tab")) {
			const t = el.getAttribute("data-vp-folio-tab") === "essay" ? "essay" : "notes";
			renderFolio(activeRoleIdx, t);
			return;
		}
		if (el.hasAttribute("data-vp-who")) {
			const delta = Number(el.getAttribute("data-vp-who") || "1");
			activeRoleIdx = (activeRoleIdx + delta + roles.length) % roles.length;
			renderHall();
			return;
		}
		if (el.hasAttribute("data-vp-plate")) {
			const idx = Number(el.getAttribute("data-vp-plate") || "0");
			openLightbox(idx);
			return;
		}
		const targetView = el.getAttribute("data-vp-view");
		if (targetView === "hall") renderHall();
		else if (targetView === "gallery") renderGallery();
		else if (targetView === "atlas") renderAtlas();
		else if (targetView === "essay") renderEssay();
	});

	const onKeyDown = (ev: KeyboardEvent) => {
		if (lb?.classList.contains("is-open")) {
			if (ev.key === "Escape") {
				ev.preventDefault();
				closeLightbox();
			} else if (ev.key === "ArrowLeft") {
				ev.preventDefault();
				showPlateInLightbox(lbIdx - 1);
			} else if (ev.key === "ArrowRight") {
				ev.preventDefault();
				showPlateInLightbox(lbIdx + 1);
			}
			return;
		}
		if (currentView === "folio") {
			if (ev.key === "ArrowLeft") renderFolio(activeRoleIdx - 1, folioTab);
			else if (ev.key === "ArrowRight") renderFolio(activeRoleIdx + 1, folioTab);
			else if (ev.key === "Escape") renderHall();
		} else if (currentView !== "hall" && ev.key === "Escape") {
			renderHall();
		}
	};
	window.addEventListener("keydown", onKeyDown);
	cleanups.push(() => {
		clearAtlas();
		window.removeEventListener("keydown", onKeyDown);
	});

	// Greet via Gemini desk pet on entry & unlock Vespera passport stamp
	syncHallBackdrop(0);
	unlockPassportStamp("vespera-visitor");
	nudgePet("starry", "欢迎翻开《CODEX VESPERA》精装摄影集！全部章节与原图均已免费开放哦~");

	return () => {
		for (const fn of cleanups.splice(0)) fn();
	};
}

// ============================================================================
// GLOBAL LIFECYCLE MOUNT (Initial Load + Swup SPA Transitions)
// ============================================================================
const runtime: RuntimeState = window.__afterneonPagesRuntime || {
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

function mountActivePages() {
	const c1 = initNightCityMap();
	if (c1) runtime.cleanups.push(c1);
	const c2 = initAiBadges();
	if (c2) runtime.cleanups.push(c2);
	const c3 = initGuestbook();
	if (c3) runtime.cleanups.push(c3);
	const c4 = initGalleryLightbox();
	if (c4) runtime.cleanups.push(c4);
	const c5 = initVesperaPhotobook();
	if (c5) runtime.cleanups.push(c5);
	if (window.location.pathname.indexOf("/aether") === 0) {
		unlockPassportStamp("gallery-lightbox");
	}
}

function scheduleMount() {
	if (runtime.frameId) cancelAnimationFrame(runtime.frameId);
	runtime.frameId = requestAnimationFrame(() => {
		runtime.frameId = 0;
		mountActivePages();
	});
}

function bindSwupHooks() {
	if (runtime.hooksBound || !window.swup?.hooks) return;
	window.swup.hooks.on("visit:start", teardownAll);
	window.swup.hooks.on("content:replace", scheduleMount);
	window.swup.hooks.on("page:view", scheduleMount);
	runtime.hooksBound = true;
}

if (!runtime.eventsBound) {
	for (const evt of [
		"astro:page-load",
		"astro:after-swap",
		"swup:contentReplaced",
		"swup:content:replace",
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
window.__afterneonPagesRuntime = runtime;
scheduleMount();
