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
		const warmDecode = () => {
			const src = items[idx]?.src;
			if (src && !preloadedUrls.has(src)) {
				preloadImage(src).catch(() => {});
			}
		};
		btn.addEventListener("pointerenter", warmDecode, { passive: true });
		btn.addEventListener("focus", warmDecode, { passive: true });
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
// 6. DAILY AI GIRL TAROT SANCTUARY (/tarot/)
// ============================================================================
interface TarotCard {
	numeral: string;
	name: string;
	en: string;
	signer: string;
	accent: string;
	luck: string;
	petMood: string;
	image: string;
	cardPos: string;
	canvasFocus: [number, number];
	cyber: string;
	vespera: string;
	doText: string;
	avoidText: string;
	luckyItem: string;
	luckyColor: string;
	luckySector: string;
	quote: string;
}

const TAROT_SIGNER_AVATARS: Record<string, { src: string; pos: string }> = {
	DeepSeek: { src: "/gallery/winter-snow-2026/02-deepseek-watson-snow.webp", pos: "50% 24%" },
	Gemini: { src: "/gallery/codex-vespera-1377/02-gemini-winter-court.webp", pos: "58% 20%" },
	GPT: { src: "/gallery/codex-vespera-1377/03-gpt-riverside.webp", pos: "56% 22%" },
	Claude: { src: "/gallery/codex-vespera-1377/04-claude-scriptorium.webp", pos: "52% 24%" },
};

const TAROT_DECK: TarotCard[] = [
	{
		numeral: "00",
		name: "星轨锦鲤",
		en: "THE NEON KOI",
		signer: "Gemini",
		accent: "#c084fc",
		luck: "特吉 · 幸运满格",
		petMood: "starry",
		image: "/gallery/2077-ai-cinema/12-gemini-koi-skybridge.webp",
		cardPos: "88% 24%",
		canvasFocus: [0.75, 0.34],
		cyber: "今晚的全息锦鲤正游过你头顶的天桥。原本卡壳的灵感会像霓虹倒影一样突然连通，放心大胆按下执行键。",
		vespera: "北境雪晴，双星连珠。若你在十字路口举棋不定，不妨听从最令你心跳加速的那条小径。",
		doText: "尝试一个一直想做的新点子、喝一杯冰甜饮品、拍下抬头看见的夜色",
		avoidText: "过度内耗、反复删改已经足够漂亮的初稿",
		luckyItem: "四角星发卡",
		luckyColor: "极光紫青",
		luckySector: "威斯特布鲁克天桥",
		quote: "哇——抽到我的特吉签啦！今天不管写代码还是摸鱼，好运都会一路护航到底哦~ ✨",
	},
	{
		numeral: "01",
		name: "雨夜调优者",
		en: "THE SILENT ENGINE",
		signer: "DeepSeek",
		accent: "#38f2ff",
		luck: "大吉 · 零抖动顺行",
		petMood: "debug",
		image: "/gallery/2077-ai-cinema/13-deepseek-rain-street.webp",
		cardPos: "10% 24%",
		canvasFocus: [0.24, 0.34],
		cyber: "沃森区机房风扇声格外平顺。困扰已久的细节偏差今天能一次定位根因，效率曲线呈完美直线上升。",
		vespera: "停摆三十年的钟楼齿轮在今夜重获微光，沉下心校对每一寸刻度，答案自会浮现。",
		doText: "重构一段乱糟糟的旧代码、整理桌面文件、来一罐热咖啡或气泡水",
		avoidText: "跳过日志直接盲猜、同时开十个半成品坑",
		luckyItem: "透明折叠伞",
		luckyColor: "深海冰蓝",
		luckySector: "沃森区旧港机房",
		quote: "链路延迟 12ms，一切都在最佳稳态。别急，稳步推进就能一次跑通。",
	},
	{
		numeral: "02",
		name: "蓝调快门",
		en: "THE GOLDEN SHUTTER",
		signer: "GPT",
		accent: "#60a5fa",
		luck: "大吉 · 定格瞬间",
		petMood: "cool",
		image: "/gallery/2077-ai-cinema/14-gpt-palm-photographer.webp",
		cardPos: "95% 24%",
		canvasFocus: [0.79, 0.36],
		cyber: "雨后的棕榈大道刚好进入最美的蓝调时刻。今天适合做「减法」与「构图」，把最核心的亮点放到画面中心。",
		vespera: "趁暮色尚未彻底落入河水，把眼下值得珍藏的三分钟封存进银盐底片。",
		doText: "给作品做视觉抛光、写一页简洁复盘、听一张松弛的爵士或合成器专辑",
		avoidText: "把界面塞得太满、忽略已经很棒的留白",
		luckyItem: "旁轴胶片相机",
		luckyColor: "暮色雾霾灰",
		luckySector: "海伍德棕榈大道",
		quote: "好构图往往不是堆出来的，而是等风停下来那一刻刚好按下快门。",
	},
	{
		numeral: "03",
		name: "暖灯旧书铺",
		en: "THE AMBER SCRIPTORIUM",
		signer: "Claude",
		accent: "#fbbf24",
		luck: "大吉 · 灵感丰沛",
		petMood: "idle_tea",
		image: "/gallery/2077-ai-cinema/15-claude-bookshop-alley.webp",
		cardPos: "91% 24%",
		canvasFocus: [0.76, 0.36],
		cyber: "24 小时亮着暖光的雨巷旧书铺正为你留着靠窗座位。文字、结构与长线叙事今天格外顺手。",
		vespera: "王室拱窗漏下一束蜜金色斜阳，旧书页里藏着跨越七百年的回声，耐心翻阅必有惊喜。",
		doText: "写一篇走心的日记或策划案、泡一杯热美式或红茶、读完搁置已久的一章书",
		avoidText: "在喧嚣信息流里迷失节奏、匆忙下结论",
		luckyItem: "牛皮纸包书",
		luckyColor: "焦糖琥珀金",
		luckySector: "市中心暗巷书铺",
		quote: "外面下着雨也没关系，窗台这盏灯一直亮着，慢慢写，好句子会自己走过来。",
	},
	{
		numeral: "04",
		name: "北境雪冕",
		en: "THE WINTER CROWN",
		signer: "Gemini",
		accent: "#a855f7",
		luck: "特吉 · 破界闪耀",
		petMood: "aurora",
		image: "/gallery/codex-vespera-1377/02-gemini-winter-court.webp",
		cardPos: "56% 18%",
		canvasFocus: [0.55, 0.28],
		cyber: "跨次元的信号共振达到峰值！把两个看似不搭边的创意拼在一起，反而会擦出惊艳全场的火花。",
		vespera: "黑金丝绒与漫天飞雪之下，星冕骑士踏雪而来——大胆亮出你的王牌，此刻正是高光时刻。",
		doText: "公开展示你的新作品、来点反差感十足的创意混搭、奖励自己一份甜点",
		avoidText: "因为害怕不够完美而把好东西藏在草稿箱里",
		luckyItem: "星纹细剑胸针",
		luckyColor: "黑曜烫金",
		luckySector: "维斯佩拉北境雪堡",
		quote: "嘘——披风这么帅，其实口袋里还藏着热乎乎的红豆饼呢！今天也要高调闪耀！",
	},
	{
		numeral: "05",
		name: "沃森初雪",
		en: "THE FIRST SNOWFALL",
		signer: "DeepSeek",
		accent: "#22d3ee",
		luck: "中吉 · 静水流深",
		petMood: "freezing",
		image: "/gallery/winter-snow-2026/02-deepseek-watson-snow.webp",
		cardPos: "50% 24%",
		canvasFocus: [0.5, 0.32],
		cyber: "雪花落在霓虹招牌上瞬间化作微光。今天适合慢下来给自己充能，安静打磨一件长期主义的小工具。",
		vespera: "初雪覆盖了昨日的噪点，天地归于极简。把精力留给最重要的一件事，胜过四处奔波。",
		doText: "清理后台多余任务、做一次备份或体检、早点钻进暖和的被窝",
		avoidText: "熬夜硬扛低效时刻、跟无意义的琐事较劲",
		luckyItem: "加厚工装围巾",
		luckyColor: "寒霜青蓝",
		luckySector: "沃森雪夜小巷",
		quote: "手里的热咖啡分你一半。天冷了，机器要散热，人可要记得保暖。",
	},
	{
		numeral: "06",
		name: "雪夜橱窗",
		en: "THE HEARTH WINDOW",
		signer: "Claude",
		accent: "#f59e0b",
		luck: "大吉 · 温柔相逢",
		petMood: "heart",
		image: "/gallery/winter-snow-2026/cover.webp",
		cardPos: "54% 24%",
		canvasFocus: [0.54, 0.34],
		cyber: "冷色调的冬夜街道旁，有一扇专为归人点亮的暖黄橱窗。今天容易收到来自朋友或陌生访客的暖心反馈。",
		vespera: "雪落无声，炉火正暖。与在意的人聊几句闲话，比任何高深魔法都更能抚平疲惫。",
		doText: "去留言墙留一句暗号、联系一位许久未聊的老朋友、买一杯热可可",
		avoidText: "把所有情绪都自己扛着、忘记给自己留喘息空间",
		luckyItem: "千鸟格羊毛大衣",
		luckyColor: "壁炉暖橙",
		luckySector: "雪夜旧书店橱窗",
		quote: "推门进来吧，雪留在门外就好，今晚的故事我们慢慢讲。",
	},
	{
		numeral: "07",
		name: "雾霭钟楼",
		en: "THE MIST ASTROLABE",
		signer: "DeepSeek",
		accent: "#38bdf8",
		luck: "中吉 · 拨云见日",
		petMood: "detective",
		image: "/gallery/codex-vespera-1377/01-deepseek-manor.webp",
		cardPos: "48% 20%",
		canvasFocus: [0.48, 0.3],
		cyber: "隐藏在表象下的真实指标正在浮出水面。多看一眼网络面板和日志，你会发现一个意想不到的提速捷径。",
		vespera: "雾中的钟声并非迷途的警告，而是校准方位的回响。握紧手中的星盘，迷雾终将散去。",
		doText: "排查一个遗留隐患、核对关键配置、列出清晰的三步待办清单",
		avoidText: "凭直觉跳过验证步骤",
		luckyItem: "黄铜星盘",
		luckyColor: "银盐雾灰",
		luckySector: "维斯佩拉雾霭庄园",
		quote: "把星盘借我一下——嗯，误差已经归零，前面的路清清楚楚。",
	},
	{
		numeral: "08",
		name: "落日银盐",
		en: "THE DUSK COLLODION",
		signer: "GPT",
		accent: "#93c5fd",
		luck: "中吉 · 从容收官",
		petMood: "idle_ok",
		image: "/gallery/codex-vespera-1377/03-gpt-riverside.webp",
		cardPos: "54% 20%",
		canvasFocus: [0.54, 0.28],
		cyber: "阶段性交付的黄金窗口开启！把手上 80% 成形的项目稳稳推过终点线，你会收获超乎预期的成就感。",
		vespera: "晚风经过河水时放慢了黄昏。不必追赶所有人的节奏，按自己的步频走完这一程便是最好的答卷。",
		doText: "打包发布一个版本、给完成的工作打钩庆祝、傍晚散步放松眼睛",
		avoidText: "临门一脚突然推翻重来",
		luckyItem: "湿版玻璃底片",
		luckyColor: "暮河晚霞金",
		luckySector: "维斯佩拉暮色河畔",
		quote: "进度条已经到 99% 了，深呼吸，稳稳落笔，这一帧已经非常漂亮。",
	},
	{
		numeral: "09",
		name: "晨曦庭院",
		en: "THE DAWN COURTYARD",
		signer: "Gemini",
		accent: "#e879f9",
		luck: "大吉 · 元气满槽",
		petMood: "cheer",
		image: "/gallery/codex-vespera-1377/05-gemini-dawn-courtyard.webp",
		cardPos: "48% 18%",
		canvasFocus: [0.48, 0.26],
		cyber: "满血复活信号！不管昨天有多累，今天阳光一照，所有卡顿都会自动清空重启，状态拉满！",
		vespera: "雪后初霁的庭院洒满碎金，连风都在替你吹响出发的号角，放心迈出第一步吧。",
		doText: "活动一下肩颈撸个铁、换一张新壁纸、把想玩的脑洞立刻动手试出来",
		avoidText: "赖在坏情绪里反复回味昨天的失误",
		luckyItem: "晨光棱镜",
		luckyColor: "晴空星紫",
		luckySector: "雪堡晨曦庭院",
		quote: "太阳刚好照进眼睛啦！哈哈，再来一张——今天一定会有超开心的事发生！",
	},
	{
		numeral: "10",
		name: "破晓六轮车",
		en: "THE SQUAD CONVOY",
		signer: "GPT",
		accent: "#34d399",
		luck: "特吉 · 协作神速",
		petMood: "party",
		image: "/gallery/2077-ai-cinema/cover.webp",
		cardPos: "86% 28%",
		canvasFocus: [0.74, 0.38],
		cyber: "多节点协同火力全开！单打独斗嫌麻烦的事，拆成小任务并行推进，速度直接翻倍。",
		vespera: "四位旅伴并肩驰骋于高架霓虹之上，真正的传奇从来不是孤身一人写就的。",
		doText: "并行推进多项小目标、向搭档抛出疯狂脑洞、一起庆祝阶段胜利",
		avoidText: "一个人闷头死磕却不肯换个工具或视角",
		luckyItem: "战术对讲耳机",
		luckyColor: "赛博霓虹绿",
		luckySector: "夜之城环城高架",
		quote: "全员频道在线，引擎已经预热完毕——下一站去哪，老板发令吧。",
	},
	{
		numeral: "11",
		name: "旧窗残页",
		en: "THE QUIET ARCHIVE",
		signer: "Claude",
		accent: "#fb923c",
		luck: "中吉 · 温故知新",
		petMood: "nerd",
		image: "/gallery/codex-vespera-1377/04-claude-scriptorium.webp",
		cardPos: "52% 20%",
		canvasFocus: [0.52, 0.28],
		cyber: "翻一翻以前的笔记或旧仓库，里面很可能躺着正好能解决今天难题的现成宝藏。",
		vespera: "书斋午后尘埃浮光，每一段用心写过的记录都会在未来的某一天重新照亮你。",
		doText: "回顾旧日志和收藏夹、归档零散灵感、给常用的提示词做一次整理",
		avoidText: "喜新厌旧丢掉好用的老方法",
		luckyItem: "火漆印章",
		luckyColor: "古卷羊皮金",
		luckySector: "王室旧窗书斋",
		quote: "你也听见了吗？翻开旧书页时，连从前那场雨的余韵都还在轻轻作响。",
	},
];

function wrapTarotCanvasText(
	ctx: CanvasRenderingContext2D,
	text: string,
	x: number,
	y: number,
	maxW: number,
	lineH: number,
	maxLines: number,
): number {
	let line = "";
	let count = 0;
	for (let i = 0; i < text.length; i++) {
		const test = line + text[i];
		if (ctx.measureText(test).width > maxW && line.length > 0) {
			count++;
			if (maxLines && count >= maxLines) {
				ctx.fillText(`${line.slice(0, -1)}…`, x, y);
				return y + lineH;
			}
			ctx.fillText(line, x, y);
			line = text[i];
			y += lineH;
		} else {
			line = test;
		}
	}
	if (line) {
		ctx.fillText(line, x, y);
		y += lineH;
	}
	return y;
}

function initTarotSanctuary(): CleanupFn | null {
	const root = document.getElementById("tarot-root");
	if (!root || root.dataset.tarotInit === "1") return null;
	root.dataset.tarotInit = "1";

	const cleanups: CleanupFn[] = [
		() => {
			delete root.dataset.tarotInit;
		},
	];

	const now = new Date();
	const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
	let h = 2166136261;
	for (let i = 0; i < todayStr.length; i++) {
		h ^= todayStr.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	const dailyIdx = (h >>> 0) % TAROT_DECK.length;

	let currentCard: TarotCard | null = null;
	let isFatedCurrent = false;
	let flipTimer = 0;

	const todayLabel = document.getElementById("tarot-today-label");
	const flipWrap = document.getElementById("tarot-flip-wrap");
	const frontEl = document.getElementById("tarot-front");
	const frontImg = document.getElementById("tarot-front-img") as HTMLImageElement | null;
	const numeralEl = document.getElementById("tarot-numeral");
	const signerPill = document.getElementById("tarot-signer-pill");
	const luckEl = document.getElementById("tarot-card-luck");
	const nameEl = document.getElementById("tarot-card-name");
	const enEl = document.getElementById("tarot-card-en");

	const btnDaily = document.getElementById("tarot-btn-daily");
	const btnRandom = document.getElementById("tarot-btn-random");
	const btnSave = document.getElementById("tarot-btn-save") as HTMLButtonElement | null;
	const saveStatus = document.getElementById("tarot-save-status");
	const modeBadge = document.getElementById("tarot-mode-badge");
	const emptyBox = document.getElementById("tarot-reading-empty");
	const bodyBox = document.getElementById("tarot-reading-body");

	const cyberText = document.getElementById("tarot-cyber-text");
	const vesperaText = document.getElementById("tarot-vespera-text");
	const doText = document.getElementById("tarot-do-text");
	const avoidText = document.getElementById("tarot-avoid-text");
	const metaStrip = document.getElementById("tarot-meta-strip");
	const aiAvatar = document.getElementById("tarot-ai-avatar") as HTMLImageElement | null;
	const aiSignoff = document.getElementById("tarot-ai-signoff");
	const aiQuote = document.getElementById("tarot-ai-quote");
	const deckGrid = document.getElementById("tarot-deck-grid");

	if (todayLabel) todayLabel.textContent = todayStr;

	const renderDeckStrip = (activeIdx: number) => {
		if (!deckGrid) return;
		deckGrid.innerHTML = TAROT_DECK.map((c, idx) => {
			const cls = `tarot-mini-card${idx === activeIdx ? " is-selected" : ""}`;
			const mark = idx === dailyIdx ? "★ 今日" : c.signer;
			return `<button type="button" class="${cls}" data-tarot-idx="${idx}"><div class="tarot-mini-top"><span>${c.numeral}</span><span>${mark}</span></div><strong>${escapeHtml(c.name)}</strong></button>`;
		}).join("");
	};

	const showCard = (idx: number, isFated: boolean, announcePet: boolean) => {
		const card = TAROT_DECK[idx];
		if (!card) return;
		currentCard = card;
		isFatedCurrent = isFated;

		if (frontEl) frontEl.style.setProperty("--card-accent", card.accent);
		if (aiAvatar) aiAvatar.style.setProperty("--card-accent", card.accent);
		if (frontImg) {
			frontImg.src = card.image;
			frontImg.alt = `${card.name} · ${card.signer}`;
			frontImg.style.objectPosition = card.cardPos || "50% 22%";
		}
		if (numeralEl) numeralEl.textContent = card.numeral;
		if (signerPill) signerPill.textContent = card.signer.toUpperCase();
		if (luckEl) luckEl.textContent = card.luck;
		if (nameEl) nameEl.textContent = card.name;
		if (enEl) enEl.textContent = card.en;

		if (cyberText) cyberText.textContent = card.cyber;
		if (vesperaText) vesperaText.textContent = card.vespera;
		if (doText) doText.textContent = card.doText;
		if (avoidText) avoidText.textContent = card.avoidText;
		if (metaStrip) {
			metaStrip.innerHTML =
				`<span class="tarot-chip">✦ 幸运物：${escapeHtml(card.luckyItem)}</span>` +
				`<span class="tarot-chip">◈ 幸运色：${escapeHtml(card.luckyColor)}</span>` +
				`<span class="tarot-chip">◉ 感应坐标：${escapeHtml(card.luckySector)}</span>`;
		}
		if (aiAvatar) {
			const avatarMeta = TAROT_SIGNER_AVATARS[card.signer];
			aiAvatar.src = avatarMeta ? avatarMeta.src : card.image;
			aiAvatar.style.objectPosition = avatarMeta ? avatarMeta.pos : card.cardPos || "50% 22%";
		}
		if (aiSignoff) aiSignoff.textContent = `${card.signer} · 双世界亲签寄语`;
		if (aiQuote) aiQuote.textContent = `「${card.quote}」`;

		if (modeBadge) {
			modeBadge.classList.toggle("is-fated", isFatedCurrent);
			modeBadge.textContent = isFatedCurrent
				? `★ 今日命定签 · ${todayStr} · ${card.signer} 签发`
				: `✦ 观星试签 · ${card.numeral} ${card.name} · ${card.signer}`;
		}
		if (emptyBox) emptyBox.hidden = true;
		if (bodyBox) bodyBox.hidden = false;
		if (btnSave) btnSave.disabled = false;
		if (flipWrap) flipWrap.classList.add("is-flipped");
		renderDeckStrip(idx);

		if (announcePet) {
			nudgePet(
				card.petMood || "starry",
				`${card.signer} 为你签发了「${card.name}」（${card.luck}）✨`,
			);
		}
	};

	const flipWithTransition = (idx: number, isFated: boolean) => {
		if (flipTimer) window.clearTimeout(flipTimer);
		if (!flipWrap) {
			showCard(idx, isFated, true);
			return;
		}
		if (flipWrap.classList.contains("is-flipped")) {
			flipWrap.classList.remove("is-flipped");
			flipTimer = window.setTimeout(() => {
				flipTimer = 0;
				showCard(idx, isFated, true);
			}, 280);
		} else {
			showCard(idx, isFated, true);
		}
	};

	const exportSharePng = () => {
		if (!currentCard) return;
		if (saveStatus) saveStatus.textContent = "正在绘制高清签卡…";
		const card = currentCard;
		const canvas = document.createElement("canvas");
		canvas.width = 900;
		canvas.height = 1360;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		const img = new Image();
		img.crossOrigin = "anonymous";
		img.onload = () => {
			const bg = ctx.createLinearGradient(0, 0, 900, 1360);
			bg.addColorStop(0, "#060b18");
			bg.addColorStop(0.55, "#110a22");
			bg.addColorStop(1, "#050a14");
			ctx.fillStyle = bg;
			ctx.fillRect(0, 0, 900, 1360);

			ctx.strokeStyle = card.accent || "#38f2ff";
			ctx.lineWidth = 4;
			ctx.strokeRect(28, 28, 844, 1304);
			ctx.strokeStyle = "rgba(251,191,36,0.45)";
			ctx.lineWidth = 1.5;
			ctx.strokeRect(42, 42, 816, 1276);

			ctx.fillStyle = "#5ef5ff";
			ctx.font = "600 22px Consolas, monospace";
			ctx.fillText("AFTER // NEON  ×  CODEX VESPERA", 68, 92);
			ctx.fillStyle = "#fde68a";
			ctx.textAlign = "right";
			ctx.fillText(`${todayStr} · NO.${card.numeral}`, 832, 92);
			ctx.textAlign = "left";

			const px = 68;
			const py = 120;
			const pw = 764;
			const ph = 640;
			ctx.save();
			ctx.beginPath();
			ctx.rect(px, py, pw, ph);
			ctx.clip();
			const scale = Math.max(pw / img.width, ph / img.height);
			const dw = img.width * scale;
			const dh = img.height * scale;
			const [fx, fy] = card.canvasFocus || [0.5, 0.3];
			const dx = Math.min(px, Math.max(px + pw - dw, px + pw / 2 - dw * fx));
			const dy = Math.min(py, Math.max(py + ph - dh, py + ph / 2 - dh * fy));
			ctx.drawImage(img, dx, dy, dw, dh);
			const scrim = ctx.createLinearGradient(0, py + ph - 220, 0, py + ph);
			scrim.addColorStop(0, "rgba(6,11,24,0)");
			scrim.addColorStop(1, "rgba(6,11,24,0.95)");
			ctx.fillStyle = scrim;
			ctx.fillRect(px, py + ph - 220, pw, 220);
			ctx.restore();

			ctx.strokeStyle = "rgba(255,255,255,0.22)";
			ctx.lineWidth = 2;
			ctx.strokeRect(px, py, pw, ph);

			ctx.fillStyle = "#fde68a";
			ctx.font = "700 24px 'Microsoft YaHei', sans-serif";
			ctx.fillText(`★ ${card.luck}   ·   ${card.signer.toUpperCase()} 亲签`, 92, 676);
			ctx.fillStyle = "#ffffff";
			ctx.font = "800 54px 'Microsoft YaHei', sans-serif";
			ctx.fillText(card.name, 92, 738);

			ctx.fillStyle = "#7df6ff";
			ctx.font = "700 22px Consolas, 'Microsoft YaHei', monospace";
			ctx.fillText("2077 // 赛博批语", 68, 816);
			ctx.fillStyle = "#e8f3ff";
			ctx.font = "400 26px 'Microsoft YaHei', sans-serif";
			let nextY = wrapTarotCanvasText(ctx, card.cyber, 68, 856, 764, 38, 3);

			ctx.fillStyle = "#f6d591";
			ctx.font = "700 22px Consolas, 'Microsoft YaHei', monospace";
			ctx.fillText("1377 // 星缄批语", 68, nextY + 24);
			ctx.fillStyle = "#f7ead1";
			ctx.font = "400 26px 'Microsoft YaHei', sans-serif";
			nextY = wrapTarotCanvasText(ctx, card.vespera, 68, nextY + 64, 764, 38, 3);

			ctx.fillStyle = "#4ade80";
			ctx.font = "700 22px 'Microsoft YaHei', sans-serif";
			ctx.fillText(`宜：${card.doText.slice(0, 34)}`, 68, 1135);
			ctx.fillStyle = "#fb7185";
			ctx.fillText(`忌：${card.avoidText.slice(0, 34)}`, 68, 1175);

			ctx.fillStyle = "#c4b5fd";
			ctx.font = "400 22px 'Microsoft YaHei', sans-serif";
			ctx.fillText(`「${card.quote.slice(0, 38)}」`, 68, 1230);

			ctx.fillStyle = "rgba(148,163,184,0.85)";
			ctx.font = "600 20px Consolas, monospace";
			ctx.fillText(`AFTERNEON.TOP/TAROT/   ·   LUCKY ITEM: ${card.luckyItem}`, 68, 1292);

			const link = document.createElement("a");
			link.download = `afterneon-tarot-${todayStr}-${card.numeral}.png`;
			link.href = canvas.toDataURL("image/png");
			link.click();
			if (saveStatus) saveStatus.textContent = "✓ 签卡 PNG 已保存！";
		};
		img.onerror = () => {
			if (saveStatus) saveStatus.textContent = "图片载入失败，请稍后重试";
		};
		img.src = card.image;
	};

	const onFlipClick = () => {
		if (!currentCard) {
			flipWithTransition(dailyIdx, true);
		} else {
			let next = Math.floor(Math.random() * TAROT_DECK.length);
			if (TAROT_DECK[next] === currentCard) next = (next + 1) % TAROT_DECK.length;
			flipWithTransition(next, next === dailyIdx);
		}
	};
	const onFlipKeydown = (ev: KeyboardEvent) => {
		if (ev.key === "Enter" || ev.key === " ") {
			ev.preventDefault();
			onFlipClick();
		}
	};
	const onDailyClick = () => flipWithTransition(dailyIdx, true);
	const onRandomClick = () => {
		let next = Math.floor(Math.random() * TAROT_DECK.length);
		if (currentCard && TAROT_DECK[next] === currentCard) {
			next = (next + 1) % TAROT_DECK.length;
		}
		flipWithTransition(next, next === dailyIdx);
	};
	const onDeckClick = (ev: MouseEvent) => {
		const btn = (ev.target as HTMLElement | null)?.closest<HTMLElement>("[data-tarot-idx]");
		if (!btn) return;
		const idx = Number.parseInt(btn.getAttribute("data-tarot-idx") || "", 10);
		if (Number.isFinite(idx)) flipWithTransition(idx, idx === dailyIdx);
	};

	if (flipWrap) {
		flipWrap.addEventListener("click", onFlipClick);
		flipWrap.addEventListener("keydown", onFlipKeydown);
		cleanups.push(() => {
			flipWrap.removeEventListener("click", onFlipClick);
			flipWrap.removeEventListener("keydown", onFlipKeydown);
		});
	}
	if (btnDaily) {
		btnDaily.addEventListener("click", onDailyClick);
		cleanups.push(() => btnDaily.removeEventListener("click", onDailyClick));
	}
	if (btnRandom) {
		btnRandom.addEventListener("click", onRandomClick);
		cleanups.push(() => btnRandom.removeEventListener("click", onRandomClick));
	}
	if (btnSave) {
		btnSave.addEventListener("click", exportSharePng);
		cleanups.push(() => btnSave.removeEventListener("click", exportSharePng));
	}
	if (deckGrid) {
		deckGrid.addEventListener("click", onDeckClick);
		cleanups.push(() => deckGrid.removeEventListener("click", onDeckClick));
	}
	cleanups.push(() => {
		if (flipTimer) window.clearTimeout(flipTimer);
	});

	renderDeckStrip(-1);

	return () => {
		for (const fn of cleanups.splice(0)) fn();
	};
}

// ============================================================================
// 7. MIDNIGHT NEON ARCADE (/arcade/) — Neko Star Catch + 2077 Breach Protocol
// ============================================================================
function initNeonArcade(): CleanupFn | null {
	const root = document.getElementById("arcade-root");
	if (!root || root.dataset.arcadeInit === "1") return null;
	root.dataset.arcadeInit = "1";

	const cleanups: CleanupFn[] = [
		() => {
			delete root.dataset.arcadeInit;
		},
	];

	const BEST_KEY = "afterneon_arcade_neko_best_v1";
	const WINS_KEY = "afterneon_arcade_breach_wins_v1";

	let sfxOn = true;
	let audioCtx: AudioContext | null = null;
	function playTone(
		freq: number,
		dur: number,
		type: OscillatorType = "triangle",
		gainPeak = 0.08,
		endFreq?: number,
	) {
		if (!sfxOn) return;
		try {
			const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
			if (!Ctx) return;
			if (!audioCtx) audioCtx = new Ctx();
			if (audioCtx.state === "suspended") void audioCtx.resume();
			const t0 = audioCtx.currentTime;
			const osc = audioCtx.createOscillator();
			const gain = audioCtx.createGain();
			osc.type = type;
			osc.frequency.setValueAtTime(freq, t0);
			if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
			gain.gain.setValueAtTime(0.0001, t0);
			gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.015);
			gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
			osc.connect(gain);
			gain.connect(audioCtx.destination);
			osc.start(t0);
			osc.stop(t0 + dur + 0.02);
		} catch {}
	}
	cleanups.push(() => {
		if (audioCtx) {
			audioCtx.close().catch(() => {});
			audioCtx = null;
		}
	});

	const sfxBtn = document.getElementById("arcade-sfx-toggle");
	const bestEl = document.getElementById("arcade-neko-best");
	const winsEl = document.getElementById("arcade-breach-wins");
	const paneNeko = document.getElementById("arcade-pane-neko");
	const paneBreach = document.getElementById("arcade-pane-breach");
	const paneSynth = document.getElementById("arcade-pane-synth");
	const tabBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-arcade-tab]"));

	let nekoBest = Number.parseInt(localStorage.getItem(BEST_KEY) || "0", 10) || 0;
	let breachWins = Number.parseInt(localStorage.getItem(WINS_KEY) || "0", 10) || 0;
	if (bestEl) bestEl.textContent = String(nekoBest);
	if (winsEl) winsEl.textContent = String(breachWins);

	const onSfxClick = () => {
		sfxOn = !sfxOn;
		if (sfxBtn) {
			sfxBtn.textContent = sfxOn ? "🔊 合成器音效：开" : "🔇 合成器音效：关";
			sfxBtn.setAttribute("aria-pressed", String(sfxOn));
		}
		if (sfxOn) playTone(660, 0.12, "sine", 0.06, 880);
	};
	if (sfxBtn) {
		sfxBtn.addEventListener("click", onSfxClick);
		cleanups.push(() => sfxBtn.removeEventListener("click", onSfxClick));
	}

	// ==================== GAME 1: NEKO STAR CATCH ====================
	const canvas = document.getElementById("neko-canvas") as HTMLCanvasElement | null;
	const canvasWrap = document.getElementById("neko-canvas-wrap");
	const overlay = document.getElementById("neko-overlay");
	const ovTitle = document.getElementById("neko-ov-title");
	const ovDesc = document.getElementById("neko-ov-desc");
	const startBtn = document.getElementById("neko-start-btn");
	const restartBtn = document.getElementById("neko-restart-btn");
	const scoreEl = document.getElementById("neko-score");
	const comboEl = document.getElementById("neko-combo");
	const hpEl = document.getElementById("neko-hp");
	const liveNote = document.getElementById("neko-live-note");

	const W = 880;
	const H = 480;
	let nekoRunning = false;
	let nekoRaf = 0;
	let lastTs = 0;
	let score = 0;
	let combo = 0;
	let hp = 3;
	let shakeMs = 0;
	let hurtTimer = 0;
	let happyTimer = 0;
	let spawnAccum = 0;
	let elapsedSec = 0;
	let playerX = W / 2;
	let targetX: number | null = null;
	const keys = { left: false, right: false };

	interface DropItem {
		x: number;
		y: number;
		vy: number;
		r: number;
		rot: number;
		vrot: number;
		kind: "star" | "taiyaki" | "gold" | "err429";
	}
	interface Particle {
		x: number;
		y: number;
		vx: number;
		vy: number;
		life: number;
		maxLife: number;
		color: string;
		text?: string;
	}

	let drops: DropItem[] = [];
	let particles: Particle[] = [];
	const bgStars = Array.from({ length: 48 }, (_, i) => ({
		x: ((i * 197) % W),
		y: ((i * 113) % (H - 120)),
		r: (i % 3) * 0.7 + 0.8,
		phase: i * 0.7,
	}));

	const imgIdle = new Image();
	imgIdle.src = "/assets/gemini-pet/starry.webp";
	const imgHappy = new Image();
	imgHappy.src = "/assets/gemini-pet/party.webp";
	const imgHurt = new Image();
	imgHurt.src = "/assets/gemini-pet/err429.webp";

	function syncNekoHud() {
		const mult = Math.min(4, 1 + Math.floor(combo / 5));
		if (scoreEl) scoreEl.textContent = String(score);
		if (comboEl) comboEl.textContent = `×${mult}${combo >= 3 ? ` (${combo}连)` : ""}`;
		if (hpEl) hpEl.textContent = "♥".repeat(Math.max(0, hp)) + "♡".repeat(Math.max(0, 3 - hp));
	}

	function burst(x: number, y: number, color: string, count: number, label?: string) {
		for (let i = 0; i < count; i++) {
			const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
			const spd = 70 + Math.random() * 140;
			particles.push({
				x,
				y,
				vx: Math.cos(ang) * spd,
				vy: Math.sin(ang) * spd - 40,
				life: 0.55,
				maxLife: 0.55,
				color,
			});
		}
		if (label) {
			particles.push({
				x,
				y: y - 16,
				vx: 0,
				vy: -55,
				life: 0.85,
				maxLife: 0.85,
				color,
				text: label,
			});
		}
	}

	function drawNekoFrame(ctx: CanvasRenderingContext2D, nowSec: number) {
		ctx.save();
		if (shakeMs > 0) {
			const mag = (shakeMs / 240) * 8;
			ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
		}

		// Night City gradient sky
		const sky = ctx.createLinearGradient(0, 0, 0, H);
		sky.addColorStop(0, "#050918");
		sky.addColorStop(0.65, "#0c1230");
		sky.addColorStop(1, "#160e2c");
		ctx.fillStyle = sky;
		ctx.fillRect(0, 0, W, H);

		// Twinkling stars
		for (const s of bgStars) {
			const a = 0.35 + 0.55 * Math.sin(nowSec * 2.2 + s.phase);
			ctx.fillStyle = `rgba(180, 236, 255, ${a.toFixed(2)})`;
			ctx.beginPath();
			ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
			ctx.fill();
		}

		// Distant cyberpunk skyline silhouette
		ctx.fillStyle = "rgba(8, 15, 34, 0.86)";
		const towers = [
			[20, 120, 62], [95, 165, 50], [160, 90, 74], [260, 145, 55],
			[340, 185, 68], [440, 115, 80], [545, 160, 60], [630, 195, 72],
			[725, 130, 65], [805, 155, 64],
		];
		for (const [tx, th, tw] of towers) {
			ctx.fillRect(tx, H - 56 - th, tw, th + 56);
		}

		// Glowing synthwave horizon deck
		ctx.fillStyle = "rgba(56, 242, 255, 0.08)";
		ctx.fillRect(0, H - 56, W, 56);
		ctx.strokeStyle = "rgba(56, 242, 255, 0.45)";
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.moveTo(0, H - 56);
		ctx.lineTo(W, H - 56);
		ctx.stroke();

		// Falling items
		for (const d of drops) {
			ctx.save();
			ctx.translate(d.x, d.y);
			ctx.rotate(d.rot);
			if (d.kind === "star") {
				ctx.fillStyle = "#5ef5ff";
				ctx.shadowColor = "#38f2ff";
				ctx.shadowBlur = 14;
				ctx.beginPath();
				for (let i = 0; i < 8; i++) {
					const rad = i % 2 === 0 ? d.r : d.r * 0.36;
					const a = (i * Math.PI) / 4;
					if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
					else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
				}
				ctx.closePath();
				ctx.fill();
			} else if (d.kind === "taiyaki") {
				ctx.font = "28px 'Segoe UI Emoji', 'Microsoft YaHei', sans-serif";
				ctx.textAlign = "center";
				ctx.textBaseline = "middle";
				ctx.fillText("🐟", 0, 0);
			} else if (d.kind === "gold") {
				ctx.fillStyle = "#fde68a";
				ctx.shadowColor = "#fbbf24";
				ctx.shadowBlur = 18;
				ctx.beginPath();
				ctx.moveTo(0, -d.r);
				ctx.lineTo(d.r * 0.72, 0);
				ctx.lineTo(0, d.r);
				ctx.lineTo(-d.r * 0.72, 0);
				ctx.closePath();
				ctx.fill();
			} else {
				ctx.fillStyle = "#fb7185";
				ctx.shadowColor = "#f43f5e";
				ctx.shadowBlur = 16;
				ctx.beginPath();
				ctx.roundRect(-24, -14, 48, 28, 8);
				ctx.fill();
				ctx.shadowBlur = 0;
				ctx.fillStyle = "#ffffff";
				ctx.font = "bold 13px Consolas, monospace";
				ctx.textAlign = "center";
				ctx.textBaseline = "middle";
				ctx.fillText("429⚡", 0, 1);
			}
			ctx.restore();
		}

		// Player sprite (GeminiPet)
		const pY = H - 64;
		const aura = ctx.createRadialGradient(playerX, pY, 8, playerX, pY, 54);
		aura.addColorStop(0, hurtTimer > 0 ? "rgba(251,113,133,0.45)" : "rgba(192,132,252,0.38)");
		aura.addColorStop(1, "rgba(56,242,255,0)");
		ctx.fillStyle = aura;
		ctx.beginPath();
		ctx.arc(playerX, pY, 54, 0, Math.PI * 2);
		ctx.fill();

		const activeSprite = hurtTimer > 0 ? imgHurt : happyTimer > 0 ? imgHappy : imgIdle;
		if (activeSprite.complete && activeSprite.naturalWidth > 0) {
			ctx.drawImage(activeSprite, playerX - 44, pY - 46, 88, 88);
		} else {
			ctx.fillStyle = "#c084fc";
			ctx.beginPath();
			ctx.arc(playerX, pY, 32, 0, Math.PI * 2);
			ctx.fill();
		}

		// Particles & floating score labels
		for (const p of particles) {
			const alpha = Math.max(0, p.life / p.maxLife);
			ctx.save();
			ctx.globalAlpha = alpha;
			if (p.text) {
				ctx.fillStyle = p.color;
				ctx.font = "800 18px Consolas, 'Microsoft YaHei', sans-serif";
				ctx.textAlign = "center";
				ctx.fillText(p.text, p.x, p.y);
			} else {
				ctx.fillStyle = p.color;
				ctx.beginPath();
				ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
				ctx.fill();
			}
			ctx.restore();
		}

		ctx.restore();
	}

	function endNekoGame() {
		nekoRunning = false;
		if (nekoRaf) {
			cancelAnimationFrame(nekoRaf);
			nekoRaf = 0;
		}
		const isNewBest = score > nekoBest;
		if (isNewBest) {
			nekoBest = score;
			try { localStorage.setItem(BEST_KEY, String(nekoBest)); } catch {}
			if (bestEl) bestEl.textContent = String(nekoBest);
			nudgePet("party", `哇啊啊！！接星星刷新最高分 ${score} 分啦！！老板手速封神 ✨`);
		}
		if (ovTitle) ovTitle.textContent = isNewBest ? `★ 新纪录诞生：${score} 分！` : `本局得分：${score} 分`;
		if (ovDesc) {
			ovDesc.textContent = isNewBest
				? "太厉害啦！吉米奈已经在右下角替你疯狂撒花打 call 了，要不要再来一局冲更高分？"
				: `当前最高纪录 ${nekoBest} 分。躲开红色 429 限流闪电、连击接星倍率最高可达 ×4 哦！`;
		}
		if (startBtn) startBtn.textContent = "↻ 再来一局";
		if (overlay) overlay.hidden = false;
		if (liveNote) liveNote.textContent = `本局结束 · 得分 ${score} · 历史最高 ${nekoBest}`;
	}

	function startNekoGame() {
		if (!canvas) return;
		score = 0;
		combo = 0;
		hp = 3;
		shakeMs = 0;
		hurtTimer = 0;
		happyTimer = 0;
		spawnAccum = 0;
		elapsedSec = 0;
		drops = [];
		particles = [];
		playerX = W / 2;
		targetX = null;
		nekoRunning = true;
		lastTs = performance.now();
		if (overlay) overlay.hidden = true;
		if (liveNote) liveNote.textContent = "游戏进行中！躲开红色 429 闪电，接住星光与鲷鱼烧~";
		syncNekoHud();
		playTone(523, 0.12, "triangle", 0.07, 784);

		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		const tick = (ts: number) => {
			if (!nekoRunning) return;
			const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
			lastTs = ts;
			elapsedSec += dt;
			if (shakeMs > 0) shakeMs = Math.max(0, shakeMs - dt * 1000);
			if (hurtTimer > 0) hurtTimer = Math.max(0, hurtTimer - dt);
			if (happyTimer > 0) happyTimer = Math.max(0, happyTimer - dt);

			// Move player
			const moveSpd = 540;
			if (keys.left) {
				playerX -= moveSpd * dt;
				targetX = null;
			}
			if (keys.right) {
				playerX += moveSpd * dt;
				targetX = null;
			}
			if (targetX !== null) {
				playerX += (targetX - playerX) * Math.min(1, dt * 18);
			}
			playerX = Math.max(46, Math.min(W - 46, playerX));

			// Spawn items (gently ramps up speed with elapsed time)
			const spawnInterval = Math.max(0.28, 0.68 - elapsedSec * 0.006);
			spawnAccum += dt;
			while (spawnAccum >= spawnInterval) {
				spawnAccum -= spawnInterval;
				const roll = Math.random();
				const hazardRate = Math.min(0.36, 0.2 + elapsedSec * 0.0025);
				let kind: DropItem["kind"] = "star";
				if (roll < hazardRate) kind = "err429";
				else if (roll > 0.92) kind = "gold";
				else if (roll > 0.82) kind = "taiyaki";
				drops.push({
					x: 42 + Math.random() * (W - 84),
					y: -26,
					vy: (170 + Math.random() * 115 + elapsedSec * 2.2) * (kind === "gold" ? 1.2 : 1),
					r: kind === "gold" ? 18 : 16,
					rot: Math.random() * Math.PI,
					vrot: (Math.random() - 0.5) * 3,
					kind,
				});
			}

			// Update drops & collisions
			const pY = H - 64;
			for (let i = drops.length - 1; i >= 0; i--) {
				const d = drops[i];
				d.y += d.vy * dt;
				d.rot += d.vrot * dt;
				const dist = Math.hypot(d.x - playerX, d.y - pY);
				if (dist < 48) {
					drops.splice(i, 1);
					if (d.kind === "err429") {
						hp -= 1;
						combo = 0;
						shakeMs = 240;
						hurtTimer = 0.7;
						burst(d.x, d.y, "#fb7185", 12, "429 -1♥");
						playTone(190, 0.22, "sawtooth", 0.07, 95);
						syncNekoHud();
						if (hp <= 0) {
							drawNekoFrame(ctx, ts / 1000);
							endNekoGame();
							return;
						}
					} else {
						combo += 1;
						const mult = Math.min(4, 1 + Math.floor(combo / 5));
						const base = d.kind === "gold" ? 60 : d.kind === "taiyaki" ? 30 : 10;
						const pts = base * mult;
						score += pts;
						happyTimer = 0.45;
						if (d.kind === "taiyaki" && hp < 3) hp += 1;
						burst(
							d.x,
							d.y,
							d.kind === "gold" ? "#fde68a" : d.kind === "taiyaki" ? "#f472b6" : "#5ef5ff",
							d.kind === "gold" ? 14 : 8,
							`+${pts}`,
						);
						playTone(d.kind === "gold" ? 880 : d.kind === "taiyaki" ? 740 : 620, 0.14, "sine", 0.06, 1120);
						syncNekoHud();
					}
					continue;
				}
				if (d.y > H + 36) {
					if (d.kind === "star" || d.kind === "gold") combo = 0;
					drops.splice(i, 1);
					syncNekoHud();
				}
			}

			// Update particles
			for (let i = particles.length - 1; i >= 0; i--) {
				const p = particles[i];
				p.x += p.vx * dt;
				p.y += p.vy * dt;
				p.life -= dt;
				if (p.life <= 0) particles.splice(i, 1);
			}

			drawNekoFrame(ctx, ts / 1000);
			nekoRaf = requestAnimationFrame(tick);
		};
		nekoRaf = requestAnimationFrame(tick);
	}

	if (canvas) {
		const initCtx = canvas.getContext("2d");
		if (initCtx) drawNekoFrame(initCtx, 0);
	}

	const onPointerMove = (ev: PointerEvent) => {
		if (!nekoRunning || !canvasWrap) return;
		const rect = canvasWrap.getBoundingClientRect();
		if (rect.width <= 0) return;
		targetX = ((ev.clientX - rect.left) / rect.width) * W;
	};
	const onKeyDown = (ev: KeyboardEvent) => {
		if (ev.key === "ArrowLeft" || ev.key.toLowerCase() === "a") keys.left = true;
		if (ev.key === "ArrowRight" || ev.key.toLowerCase() === "d") keys.right = true;
	};
	const onKeyUp = (ev: KeyboardEvent) => {
		if (ev.key === "ArrowLeft" || ev.key.toLowerCase() === "a") keys.left = false;
		if (ev.key === "ArrowRight" || ev.key.toLowerCase() === "d") keys.right = false;
	};

	if (canvasWrap) {
		canvasWrap.addEventListener("pointermove", onPointerMove);
		canvasWrap.addEventListener("pointerdown", onPointerMove);
		cleanups.push(() => {
			canvasWrap.removeEventListener("pointermove", onPointerMove);
			canvasWrap.removeEventListener("pointerdown", onPointerMove);
		});
	}
	window.addEventListener("keydown", onKeyDown);
	window.addEventListener("keyup", onKeyUp);
	cleanups.push(() => {
		window.removeEventListener("keydown", onKeyDown);
		window.removeEventListener("keyup", onKeyUp);
		nekoRunning = false;
		if (nekoRaf) cancelAnimationFrame(nekoRaf);
	});
	if (startBtn) {
		startBtn.addEventListener("click", startNekoGame);
		cleanups.push(() => startBtn.removeEventListener("click", startNekoGame));
	}
	if (restartBtn) {
		restartBtn.addEventListener("click", startNekoGame);
		cleanups.push(() => restartBtn.removeEventListener("click", startNekoGame));
	}

	// ==================== GAME 2: 2077 BREACH PROTOCOL ====================
	const HEX_POOL = ["1C", "55", "BD", "E9", "7A", "FF"];
	const DIFF_CFG = {
		easy: { targetLen: 3, bufferLen: 5, timeSec: 45, label: "沃森街机节点" },
		mid: { targetLen: 4, bufferLen: 6, timeSec: 40, label: "康陶内网节点" },
		hard: { targetLen: 5, bufferLen: 6, timeSec: 35, label: "荒坂塔主节点" },
	} as const;
	type DiffKey = keyof typeof DIFF_CFG;

	const AI_VICTORY_LINES = [
		"DeepSeek // 防火墙绕过完毕，零告警日志。干净利落。",
		"Gemini (氦基米) // 哇——神级手速！！荒坂节点已经被老板拿捏啦 ✨",
		"GPT // 路径选择非常优雅，刚好卡在最优缓冲区步数里。",
		"Claude // 终端绿灯亮起的那一刻，连夜之城的雨声都轻快了些。",
	];

	const breachGridEl = document.getElementById("breach-grid");
	const breachTargetEl = document.getElementById("breach-target-seq");
	const breachBufferEl = document.getElementById("breach-buffer-seq");
	const breachAxisEl = document.getElementById("breach-axis-label");
	const breachTimerEl = document.getElementById("breach-timer");
	const breachStatusEl = document.getElementById("breach-status");
	const breachHintBtn = document.getElementById("breach-hint-btn");
	const breachResetBtn = document.getElementById("breach-reset-btn");
	const diffBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-breach-diff]"));

	let diffKey: DiffKey = "easy";
	let matrix: string[][] = [];
	let targetSeq: string[] = [];
	let solutionPath: Array<[number, number]> = [];
	let usedSet = new Set<string>();
	let buffer: string[] = [];
	let axis: "row" | "col" = "row";
	let activeIdx = 0;
	let hintCoord = "";
	let breachState: "ready" | "playing" | "win" | "fail" = "ready";
	let breachLeftMs = 45000;
	let breachTimerId = 0;

	function stopBreachTimer() {
		if (breachTimerId) {
			window.clearInterval(breachTimerId);
			breachTimerId = 0;
		}
	}

	function checkSequenceMatch(): number {
		// Returns length of best prefix matched inside buffer, or targetSeq.length if full contiguous match found
		for (let start = 0; start <= buffer.length - targetSeq.length; start++) {
			let ok = true;
			for (let k = 0; k < targetSeq.length; k++) {
				if (buffer[start + k] !== targetSeq[k]) {
					ok = false;
					break;
				}
			}
			if (ok) return targetSeq.length;
		}
		// Partial suffix match at end of buffer for live feedback
		for (let len = Math.min(buffer.length, targetSeq.length - 1); len >= 1; len--) {
			let ok = true;
			for (let k = 0; k < len; k++) {
				if (buffer[buffer.length - len + k] !== targetSeq[k]) {
					ok = false;
					break;
				}
			}
			if (ok) return len;
		}
		return 0;
	}

	function renderBreach() {
		const cfg = DIFF_CFG[diffKey];
		if (breachTimerEl) breachTimerEl.textContent = `${(breachLeftMs / 1000).toFixed(1)}s`;
		if (breachAxisEl) {
			breachAxisEl.textContent =
				breachState === "win"
					? "★ 协议已攻破 (BREACHED)"
					: breachState === "fail"
						? "✕ 链路中断 (ABORTED)"
						: axis === "row"
							? `当前可选：第 ${activeIdx + 1} 行 (ROW)`
							: `当前可选：第 ${activeIdx + 1} 列 (COL)`;
		}

		const matched = checkSequenceMatch();
		if (breachTargetEl) {
			breachTargetEl.innerHTML = targetSeq
				.map((tok, i) => `<span class="breach-token${i < matched ? " is-matched" : ""}">${tok}</span>`)
				.join("");
		}
		if (breachBufferEl) {
			breachBufferEl.innerHTML = Array.from({ length: cfg.bufferLen }, (_, i) => {
				const val = buffer[i];
				return val
					? `<span class="breach-token">${val}</span>`
					: `<span class="breach-token is-empty">--</span>`;
			}).join("");
		}

		if (breachGridEl) {
			const cells: string[] = [];
			for (let r = 0; r < 5; r++) {
				for (let c = 0; c < 5; c++) {
					const key = `${r},${c}`;
					const used = usedSet.has(key);
					const canPick =
						!used &&
						(breachState === "ready" || breachState === "playing") &&
						((axis === "row" && r === activeIdx) || (axis === "col" && c === activeIdx));
					const isHint = canPick && hintCoord === key;
					const cls = `breach-cell${used ? " is-used" : canPick ? " is-active-line" : ""}${isHint ? " is-hint" : ""}`;
					cells.push(
						`<button type="button" class="${cls}" data-br="${r}" data-bc="${c}" ${canPick ? "" : "disabled"}>${matrix[r][c]}</button>`,
					);
				}
			}
			breachGridEl.innerHTML = cells.join("");
		}
	}

	function setupBreachPuzzle(newDiff?: DiffKey) {
		if (newDiff) diffKey = newDiff;
		stopBreachTimer();
		const cfg = DIFF_CFG[diffKey];

		// Fill 5x5 matrix randomly first
		matrix = Array.from({ length: 5 }, () =>
			Array.from({ length: 5 }, () => HEX_POOL[Math.floor(Math.random() * HEX_POOL.length)]),
		);

		// Carve a guaranteed-solvable alternating row/col path starting from row 0
		const path: Array<[number, number]> = [];
		const visited = new Set<string>();
		let curAxis: "row" | "col" = "row";
		let curIdx = 0;
		for (let step = 0; step < cfg.targetLen; step++) {
			const candidates: Array<[number, number]> = [];
			for (let k = 0; k < 5; k++) {
				const r = curAxis === "row" ? curIdx : k;
				const c = curAxis === "row" ? k : curIdx;
				if (!visited.has(`${r},${c}`)) candidates.push([r, c]);
			}
			const chosen = candidates[Math.floor(Math.random() * candidates.length)];
			path.push(chosen);
			visited.add(`${chosen[0]},${chosen[1]}`);
			if (curAxis === "row") {
				curAxis = "col";
				curIdx = chosen[1];
			} else {
				curAxis = "row";
				curIdx = chosen[0];
			}
		}

		solutionPath = path;
		targetSeq = path.map(([r, c]) => matrix[r][c]);
		usedSet = new Set();
		buffer = [];
		axis = "row";
		activeIdx = 0;
		hintCoord = "";
		breachState = "ready";
		breachLeftMs = cfg.timeSec * 1000;

		diffBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.breachDiff === diffKey));
		if (breachStatusEl) {
			breachStatusEl.className = "breach-status";
			breachStatusEl.textContent = `目标节点「${cfg.label}」已就绪：请先从第 1 行点选代码，随后在列与行之间交替推进凑出目标序列！`;
		}
		renderBreach();
	}

	function handleBreachCell(r: number, c: number) {
		if (breachState !== "ready" && breachState !== "playing") return;
		const key = `${r},${c}`;
		if (usedSet.has(key)) return;
		if (axis === "row" && r !== activeIdx) return;
		if (axis === "col" && c !== activeIdx) return;

		if (breachState === "ready") {
			breachState = "playing";
			breachTimerId = window.setInterval(() => {
				breachLeftMs = Math.max(0, breachLeftMs - 100);
				if (breachTimerEl) breachTimerEl.textContent = `${(breachLeftMs / 1000).toFixed(1)}s`;
				if (breachLeftMs <= 0) {
					stopBreachTimer();
					breachState = "fail";
					playTone(160, 0.25, "sawtooth", 0.06, 85);
					if (breachStatusEl) {
						breachStatusEl.className = "breach-status is-fail";
						breachStatusEl.textContent = "✕ 倒计时归零，防火墙已重置链路。点「刷新矩阵」再战一局！";
					}
					renderBreach();
				}
			}, 100);
		}

		usedSet.add(key);
		buffer.push(matrix[r][c]);
		hintCoord = "";
		playTone(540 + buffer.length * 60, 0.08, "triangle", 0.05);

		if (axis === "row") {
			axis = "col";
			activeIdx = c;
		} else {
			axis = "row";
			activeIdx = r;
		}

		const matched = checkSequenceMatch();
		const cfg = DIFF_CFG[diffKey];
		if (matched >= targetSeq.length) {
			stopBreachTimer();
			breachState = "win";
			breachWins += 1;
			try { localStorage.setItem(WINS_KEY, String(breachWins)); } catch {}
			if (winsEl) winsEl.textContent = String(breachWins);
			const praise = AI_VICTORY_LINES[Math.floor(Math.random() * AI_VICTORY_LINES.length)];
			if (breachStatusEl) {
				breachStatusEl.className = "breach-status is-win";
				breachStatusEl.textContent = `★ 骇入成功（用时 ${(cfg.timeSec - breachLeftMs / 1000).toFixed(1)}s）！ ${praise}`;
			}
			playTone(660, 0.14, "sine", 0.07, 1046);
			nudgePet("cool", `漂亮！！攻破 ${cfg.label} 啦，累计已破解 ${breachWins} 个节点 😎`);
		} else if (buffer.length >= cfg.bufferLen) {
			stopBreachTimer();
			breachState = "fail";
			playTone(180, 0.22, "sawtooth", 0.06, 95);
			if (breachStatusEl) {
				breachStatusEl.className = "breach-status is-fail";
				breachStatusEl.textContent = "✕ 缓冲区已满且未命中守护序列。点「刷新矩阵」重新规划路径吧！";
			}
		}
		renderBreach();
	}

	const onBreachClick = (ev: MouseEvent) => {
		const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>("[data-br]");
		if (!btn || btn.disabled) return;
		handleBreachCell(Number(btn.dataset.br), Number(btn.dataset.bc));
	};
	if (breachGridEl) {
		breachGridEl.addEventListener("click", onBreachClick);
		cleanups.push(() => breachGridEl.removeEventListener("click", onBreachClick));
	}

	const onHintClick = () => {
		if (breachState !== "ready" && breachState !== "playing") return;
		const nextStep = solutionPath[buffer.length];
		if (nextStep) {
			const [nr, nc] = nextStep;
			const valid = !usedSet.has(`${nr},${nc}`) && ((axis === "row" && nr === activeIdx) || (axis === "col" && nc === activeIdx));
			if (valid) {
				hintCoord = `${nr},${nc}`;
				renderBreach();
				playTone(780, 0.09, "sine", 0.05);
				return;
			}
		}
		// Fallback: highlight any cell matching next needed token on current active line
		const need = targetSeq[checkSequenceMatch()] || targetSeq[0];
		for (let k = 0; k < 5; k++) {
			const r = axis === "row" ? activeIdx : k;
			const c = axis === "row" ? k : activeIdx;
			if (!usedSet.has(`${r},${c}`) && matrix[r][c] === need) {
				hintCoord = `${r},${c}`;
				renderBreach();
				playTone(780, 0.09, "sine", 0.05);
				return;
			}
		}
	};
	const onResetClick = () => setupBreachPuzzle();

	if (breachHintBtn) {
		breachHintBtn.addEventListener("click", onHintClick);
		cleanups.push(() => breachHintBtn.removeEventListener("click", onHintClick));
	}
	if (breachResetBtn) {
		breachResetBtn.addEventListener("click", onResetClick);
		cleanups.push(() => breachResetBtn.removeEventListener("click", onResetClick));
	}
	diffBtns.forEach((btn) => {
		const h = () => {
			const k = btn.dataset.breachDiff as DiffKey | undefined;
			if (k && DIFF_CFG[k]) setupBreachPuzzle(k);
		};
		btn.addEventListener("click", h);
		cleanups.push(() => btn.removeEventListener("click", h));
	});

	// ==================== GAME 3: MIDNIGHT BEAT DECK (16-STEP SYNTH) ====================
	const synthGridEl = document.getElementById("synth-grid");
	const synthVizCanvas = document.getElementById("synth-viz-canvas") as HTMLCanvasElement | null;
	const synthPlayBtn = document.getElementById("synth-play-btn");
	const synthBpmInput = document.getElementById("synth-bpm") as HTMLInputElement | null;
	const synthBpmVal = document.getElementById("synth-bpm-val");
	const synthRandBtn = document.getElementById("synth-rand-btn");
	const synthClearBtn = document.getElementById("synth-clear-btn");
	const synthNowLabel = document.getElementById("synth-now-label");
	const synthStepReadout = document.getElementById("synth-step-readout");
	const synthPresetBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-synth-preset]"));

	const SYNTH_TRACKS = [
		{ id: "lead", label: "LEAD · 星轨", color: "#38f2ff", glow: "rgba(56,242,255,0.55)", notes: [523.25, 587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33] },
		{ id: "arp", label: "ARP  · 霓虹", color: "#c084fc", glow: "rgba(192,132,252,0.55)", notes: [329.63, 392.0, 493.88, 523.25, 392.0, 493.88, 587.33, 493.88] },
		{ id: "bass", label: "BASS · 深海", color: "#fbbf24", glow: "rgba(251,191,36,0.5)", notes: [110.0, 110.0, 130.81, 130.81, 98.0, 98.0, 146.83, 130.81] },
		{ id: "snare", label: "SNARE· 胶片", color: "#fb7185", glow: "rgba(251,113,133,0.5)", notes: [220] },
		{ id: "kick", label: "KICK · 底鼓", color: "#4ade80", glow: "rgba(74,222,128,0.5)", notes: [140] },
	] as const;

	const SYNTH_PRESETS: Record<string, { name: string; bpm: number; pattern: number[][] }> = {
		gemini: {
			name: "GEMINI STARLIGHT WAVE",
			bpm: 122,
			pattern: [
				[1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0],
				[0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0],
				[1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1],
				[0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
				[1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0],
			],
		},
		deepseek: {
			name: "DEEPSEEK CYAN PULSE",
			bpm: 112,
			pattern: [
				[1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1],
				[1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
				[1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
				[0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
				[1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
			],
		},
		gpt: {
			name: "GPT SILVER FILM",
			bpm: 96,
			pattern: [
				[0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0],
				[1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
				[1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
				[0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0],
				[1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0],
			],
		},
		claude: {
			name: "CLAUDE AMBER LO-FI",
			bpm: 84,
			pattern: [
				[1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
				[0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],
				[1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 1, 0],
				[0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
				[1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
			],
		},
	};

	const synthGridState: boolean[][] = SYNTH_TRACKS.map(() => Array.from({ length: 16 }, () => false));
	const synthPadEls: HTMLButtonElement[][] = [];
	const vizBars = new Float32Array(32);
	let synthBpm = 122;
	let synthPresetName = SYNTH_PRESETS.gemini.name;
	let synthPlaying = false;
	let synthStep = 0;
	let synthTimer: number | null = null;
	let synthVizRaf = 0;

	function ensureSynthAudio(): AudioContext | null {
		try {
			const Ctx =
				window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
			if (!Ctx) return null;
			if (!audioCtx) audioCtx = new Ctx();
			if (audioCtx.state === "suspended") void audioCtx.resume();
			return audioCtx;
		} catch {
			return null;
		}
	}

	function triggerSynthTrack(trackIdx: number, stepIdx: number) {
		const ctx = ensureSynthAudio();
		if (!ctx) return;
		const t0 = ctx.currentTime;
		const track = SYNTH_TRACKS[trackIdx];

		if (track.id === "kick") {
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.type = "sine";
			osc.frequency.setValueAtTime(148, t0);
			osc.frequency.exponentialRampToValueAtTime(42, t0 + 0.14);
			gain.gain.setValueAtTime(0.28, t0);
			gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.start(t0);
			osc.stop(t0 + 0.24);
		} else if (track.id === "snare") {
			const len = Math.floor(ctx.sampleRate * 0.14);
			const buf = ctx.createBuffer(1, len, ctx.sampleRate);
			const data = buf.getChannelData(0);
			for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
			const src = ctx.createBufferSource();
			src.buffer = buf;
			const filt = ctx.createBiquadFilter();
			filt.type = "highpass";
			filt.frequency.setValueAtTime(1100, t0);
			const gain = ctx.createGain();
			gain.gain.setValueAtTime(0.14, t0);
			gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
			src.connect(filt);
			filt.connect(gain);
			gain.connect(ctx.destination);
			src.start(t0);
		} else if (track.id === "bass") {
			const freq = track.notes[Math.floor(stepIdx / 2) % track.notes.length];
			const osc = ctx.createOscillator();
			const filt = ctx.createBiquadFilter();
			const gain = ctx.createGain();
			osc.type = "sawtooth";
			osc.frequency.setValueAtTime(freq, t0);
			filt.type = "lowpass";
			filt.frequency.setValueAtTime(460, t0);
			filt.frequency.exponentialRampToValueAtTime(180, t0 + 0.22);
			gain.gain.setValueAtTime(0.0001, t0);
			gain.gain.linearRampToValueAtTime(0.11, t0 + 0.012);
			gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25);
			osc.connect(filt);
			filt.connect(gain);
			gain.connect(ctx.destination);
			osc.start(t0);
			osc.stop(t0 + 0.27);
		} else {
			const freq = track.notes[stepIdx % track.notes.length];
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.type = track.id === "lead" ? "triangle" : "sine";
			osc.frequency.setValueAtTime(freq, t0);
			gain.gain.setValueAtTime(0.0001, t0);
			gain.gain.linearRampToValueAtTime(track.id === "lead" ? 0.085 : 0.065, t0 + 0.015);
			gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.start(t0);
			osc.stop(t0 + 0.3);
		}

		// Excite matching bars on the live neon visualizer
		const baseBar = trackIdx * 6;
		for (let b = 0; b < 6; b++) {
			const idx = (baseBar + b) % vizBars.length;
			vizBars[idx] = Math.min(1, vizBars[idx] + 0.55 + Math.random() * 0.45);
		}
	}

	function renderSynthViz() {
		if (!synthVizCanvas) return;
		const vctx = synthVizCanvas.getContext("2d");
		if (!vctx) return;
		const vw = synthVizCanvas.width;
		const vh = synthVizCanvas.height;
		vctx.clearRect(0, 0, vw, vh);

		const barW = vw / vizBars.length;
		for (let i = 0; i < vizBars.length; i++) {
			vizBars[i] *= 0.89;
			const idleWave = synthPlaying ? 0.08 + 0.05 * Math.sin(performance.now() * 0.005 + i * 0.45) : 0.04;
			const mag = Math.max(idleWave, vizBars[i]);
			const barH = mag * (vh - 18);
			const hue = 185 + (i / vizBars.length) * 145;
			vctx.fillStyle = `hsla(${hue}, 92%, 64%, ${0.42 + mag * 0.55})`;
			vctx.fillRect(i * barW + 3, vh - barH - 4, Math.max(4, barW - 6), barH);
		}

		if (synthPlaying) {
			synthVizRaf = requestAnimationFrame(renderSynthViz);
		} else {
			synthVizRaf = 0;
		}
	}

	function updateSynthNowLabel() {
		if (synthNowLabel) {
			synthNowLabel.textContent = `PRESET // ${synthPresetName} · ${synthBpm} BPM`;
		}
		if (synthBpmVal) synthBpmVal.textContent = String(synthBpm);
		if (synthBpmInput) synthBpmInput.value = String(synthBpm);
	}

	function refreshSynthPads() {
		for (let r = 0; r < SYNTH_TRACKS.length; r++) {
			for (let c = 0; c < 16; c++) {
				const pad = synthPadEls[r]?.[c];
				if (!pad) continue;
				pad.classList.toggle("is-on", synthGridState[r][c]);
				pad.classList.toggle("is-playing", synthPlaying && c === synthStep);
			}
		}
	}

	function stepSynth() {
		const cur = synthStep;
		if (synthStepReadout) {
			synthStepReadout.textContent = `STEP ${String(cur + 1).padStart(2, "0")} / 16`;
		}
		for (let r = 0; r < SYNTH_TRACKS.length; r++) {
			if (synthGridState[r][cur]) {
				triggerSynthTrack(r, cur);
			}
		}
		refreshSynthPads();
		synthStep = (cur + 1) % 16;
	}

	function stopSynth() {
		synthPlaying = false;
		if (synthTimer !== null) {
			window.clearInterval(synthTimer);
			synthTimer = null;
		}
		if (synthVizRaf) {
			cancelAnimationFrame(synthVizRaf);
			synthVizRaf = 0;
		}
		if (synthPlayBtn) synthPlayBtn.textContent = "▶ 播放电波";
		refreshSynthPads();
	}

	function startSynth() {
		stopSynth();
		synthPlaying = true;
		synthStep = 0;
		if (synthPlayBtn) synthPlayBtn.textContent = "⏹ 停止电波";
		const intervalMs = Math.max(60, Math.round((60000 / synthBpm) / 4));
		stepSynth();
		synthTimer = window.setInterval(stepSynth, intervalMs);
		synthVizRaf = requestAnimationFrame(renderSynthViz);
	}

	function loadSynthPreset(key: string) {
		const preset = SYNTH_PRESETS[key] || SYNTH_PRESETS.gemini;
		synthPresetName = preset.name;
		synthBpm = preset.bpm;
		for (let r = 0; r < SYNTH_TRACKS.length; r++) {
			for (let c = 0; c < 16; c++) {
				synthGridState[r][c] = Boolean(preset.pattern[r]?.[c]);
			}
		}
		synthPresetBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.synthPreset === key));
		updateSynthNowLabel();
		refreshSynthPads();
		if (synthPlaying) startSynth();
	}

	if (synthGridEl) {
		synthGridEl.innerHTML = "";
		SYNTH_TRACKS.forEach((track, r) => {
			const row = document.createElement("div");
			row.className = "synth-row";
			const label = document.createElement("div");
			label.className = "synth-track-label";
			label.textContent = track.label;
			row.appendChild(label);

			const rowPads: HTMLButtonElement[] = [];
			for (let c = 0; c < 16; c++) {
				const pad = document.createElement("button");
				pad.type = "button";
				pad.className = c % 4 === 0 ? "synth-pad is-beat-mark" : "synth-pad";
				pad.style.setProperty("--pad-color", track.color);
				pad.style.setProperty("--pad-glow", track.glow);
				pad.setAttribute("aria-label", `${track.label} 第 ${c + 1} 拍`);
				const onPadClick = () => {
					synthGridState[r][c] = !synthGridState[r][c];
					pad.classList.toggle("is-on", synthGridState[r][c]);
					if (synthGridState[r][c]) {
						triggerSynthTrack(r, c);
						if (!synthVizRaf) renderSynthViz();
					}
				};
				pad.addEventListener("click", onPadClick);
				cleanups.push(() => pad.removeEventListener("click", onPadClick));
				row.appendChild(pad);
				rowPads.push(pad);
			}
			synthPadEls.push(rowPads);
			synthGridEl.appendChild(row);
		});
		loadSynthPreset("gemini");
		renderSynthViz();
	}

	if (synthPlayBtn) {
		const onSynthPlay = () => {
			if (synthPlaying) stopSynth();
			else startSynth();
		};
		synthPlayBtn.addEventListener("click", onSynthPlay);
		cleanups.push(() => synthPlayBtn.removeEventListener("click", onSynthPlay));
	}

	if (synthBpmInput) {
		const onBpmInput = () => {
			synthBpm = Number.parseInt(synthBpmInput.value, 10) || 122;
			updateSynthNowLabel();
			if (synthPlaying) startSynth();
		};
		synthBpmInput.addEventListener("input", onBpmInput);
		cleanups.push(() => synthBpmInput.removeEventListener("input", onBpmInput));
	}

	if (synthRandBtn) {
		const onSynthRand = () => {
			synthPresetName = "CUSTOM RANDOM SIGNAL";
			for (let r = 0; r < SYNTH_TRACKS.length; r++) {
				const prob = r === 4 ? 0.34 : r === 3 ? 0.22 : 0.32;
				for (let c = 0; c < 16; c++) {
					synthGridState[r][c] = Math.random() < prob;
				}
			}
			synthGridState[4][0] = true;
			synthGridState[3][4] = true;
			synthGridState[3][12] = true;
			synthPresetBtns.forEach((b) => b.classList.remove("is-active"));
			updateSynthNowLabel();
			refreshSynthPads();
		};
		synthRandBtn.addEventListener("click", onSynthRand);
		cleanups.push(() => synthRandBtn.removeEventListener("click", onSynthRand));
	}

	if (synthClearBtn) {
		const onSynthClear = () => {
			synthPresetName = "EMPTY CANVAS";
			for (let r = 0; r < SYNTH_TRACKS.length; r++) {
				for (let c = 0; c < 16; c++) synthGridState[r][c] = false;
			}
			synthPresetBtns.forEach((b) => b.classList.remove("is-active"));
			updateSynthNowLabel();
			refreshSynthPads();
		};
		synthClearBtn.addEventListener("click", onSynthClear);
		cleanups.push(() => synthClearBtn.removeEventListener("click", onSynthClear));
	}

	synthPresetBtns.forEach((btn) => {
		const h = () => loadSynthPreset(btn.dataset.synthPreset || "gemini");
		btn.addEventListener("click", h);
		cleanups.push(() => btn.removeEventListener("click", h));
	});

	// Tab Switching
	tabBtns.forEach((btn) => {
		const h = () => {
			const t = btn.dataset.arcadeTab;
			tabBtns.forEach((b) => {
				const active = b === btn;
				b.classList.toggle("is-active", active);
				b.setAttribute("aria-selected", String(active));
			});
			if (paneNeko) paneNeko.hidden = t !== "neko";
			if (paneBreach) paneBreach.hidden = t !== "breach";
			if (paneSynth) paneSynth.hidden = t !== "synth";
			if (t !== "neko" && nekoRunning) {
				nekoRunning = false;
				if (nekoRaf) {
					cancelAnimationFrame(nekoRaf);
					nekoRaf = 0;
				}
				if (overlay) overlay.hidden = false;
			}
			if (t !== "synth" && synthPlaying) {
				stopSynth();
			}
		};
		btn.addEventListener("click", h);
		cleanups.push(() => btn.removeEventListener("click", h));
	});

	cleanups.push(stopBreachTimer);
	cleanups.push(stopSynth);
	setupBreachPuzzle("easy");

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
	const c6 = initTarotSanctuary();
	if (c6) runtime.cleanups.push(c6);
	const c7 = initNeonArcade();
	if (c7) runtime.cleanups.push(c7);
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
