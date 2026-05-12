(function () {
	'use strict';

	const api = typeof browser !== 'undefined' ? browser : chrome;

	const DEFAULTS = {
		color: '#3498db',
		darkColor: '#64b5f6',
		height: 4,
		position: 'top',
		theme: 'default',
		autoTheme: true,
		networkBadge: true,
		spaSupport: true,
		devMode: false,
	};

	let cfg = { ...DEFAULTS };
	let blocked = false;
	let bar = null;
	let networkEl = null;
	let perfEl = null;
	let rafId = null;
	let loading = false;

	// ── Utilities ─────────────────────────────────────────────────

	function reduced() {
		return matchMedia('(prefers-reduced-motion: reduce)').matches;
	}

	function getColor() {
		if (cfg.theme !== 'default') return null;
		if (cfg.autoTheme && matchMedia('(prefers-color-scheme: dark)').matches) {
			return cfg.darkColor;
		}
		return cfg.color;
	}

	// ── Bar management ────────────────────────────────────────────

	function createBar() {
		if (bar) return;
		bar = document.createElement('div');
		bar.setAttribute('role', 'progressbar');
		bar.setAttribute('aria-label', 'Page loading');
		bar.setAttribute('aria-valuemin', '0');
		bar.setAttribute('aria-valuemax', '100');
		bar.setAttribute('aria-valuenow', '0');
		applyBarStyles();
		bar.style.display = 'none';
		document.documentElement.appendChild(bar);
	}

	function applyBarStyles() {
		if (!bar) return;
		const isTop = cfg.position !== 'bottom';
		Object.assign(bar.style, {
			position: 'fixed',
			[isTop ? 'top' : 'bottom']: '0',
			[isTop ? 'bottom' : 'top']: 'auto',
			left: '0',
			width: '0%',
			height: `${cfg.height}px`,
			zIndex: '2147483647',
			pointerEvents: 'none',
			borderRadius: isTop
				? `0 0 ${cfg.height}px ${cfg.height}px`
				: `${cfg.height}px ${cfg.height}px 0 0`,
			transition: reduced() ? 'none' : 'width 0.3s ease-out',
		});
		applyThemeStyles();
	}

	function applyThemeStyles() {
		if (!bar) return;
		bar.style.background = '';
		bar.style.backgroundColor = '';
		bar.style.boxShadow = '';
		bar.style.backdropFilter = '';
		bar.style.opacity = '1';
		bar.style.border = '';

		switch (cfg.theme) {
			case 'neon':
				bar.style.backgroundColor = '#00ff88';
				bar.style.boxShadow = '0 0 8px #00ff88, 0 0 16px rgba(0,255,136,0.4)';
				break;
			case 'fire':
				bar.style.background = 'linear-gradient(90deg, #ff9500, #ff3b00)';
				break;
			case 'glassmorphism':
				bar.style.background = 'rgba(255,255,255,0.35)';
				bar.style.backdropFilter = 'blur(8px)';
				bar.style.border = '1px solid rgba(255,255,255,0.5)';
				break;
			case 'minimal':
				bar.style.backgroundColor = 'rgba(255,255,255,0.85)';
				break;
			default:
				bar.style.backgroundColor = getColor();
		}
	}

	function setWidth(pct) {
		if (!bar) return;
		bar.style.width = `${pct}%`;
		bar.setAttribute('aria-valuenow', String(Math.round(pct)));
	}

	function animTo(from, to, ms, onDone) {
		if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
		if (reduced()) { setWidth(to); if (onDone) onDone(); return; }

		const start = performance.now();
		function tick(now) {
			const t = Math.min((now - start) / ms, 1);
			const eased = 1 - Math.pow(1 - t, 3);
			setWidth(from + (to - from) * eased);
			if (t < 1) {
				rafId = requestAnimationFrame(tick);
			} else {
				rafId = null;
				if (onDone) onDone();
			}
		}
		rafId = requestAnimationFrame(tick);
	}

	function show() {
		if (blocked || !bar || loading) return;
		loading = true;
		bar.style.display = 'block';
		bar.style.opacity = '1';
		setWidth(0);

		const slow = navigator.connection &&
			['slow-2g', '2g'].includes(navigator.connection.effectiveType);
		animTo(0, 90, slow ? 10000 : 3000);
	}

	function complete() {
		if (!bar || !loading) return;
		if (rafId) { cancelAnimationFrame(rafId); rafId = null; }

		setWidth(100);
		bar.style.transition = reduced() ? 'none' : 'width 0.15s ease-out';

		setTimeout(function () {
			if (reduced()) { reset(); return; }
			bar.style.transition = 'opacity 0.25s ease-out';
			bar.style.opacity = '0';
			setTimeout(reset, 250);
		}, 150);
	}

	function reset() {
		if (!bar) return;
		bar.style.display = 'none';
		bar.style.opacity = '1';
		bar.style.transition = '';
		setWidth(0);
		loading = false;
	}

	// ── Page load listeners ───────────────────────────────────────

	function setupPageListeners() {
		// Show bar when user navigates away from the current page
		window.addEventListener('beforeunload', show);

		// Anchor progress to real DOM milestones
		if (document.readyState === 'loading') {
			document.addEventListener('DOMContentLoaded', function () {
				if (!loading) return;
				if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
				var current = parseFloat(bar.style.width) || 0;
				animTo(current, 80, 400);
			});
		}

		document.addEventListener('readystatechange', function () {
			if (document.readyState === 'complete') {
				complete();
				if (cfg.devMode) renderPerf();
			}
		});

		// BFCache: page restored from cache — no real load occurred
		window.addEventListener('pageshow', function (e) {
			if (e.persisted) reset();
		});
	}

	// ── SPA support ───────────────────────────────────────────────

	var spaTimer = null;

	function setupSPA() {
		var wrap = function (orig) {
			return function () {
				var r = orig.apply(this, arguments);
				triggerSPA();
				return r;
			};
		};
		history.pushState = wrap(history.pushState);
		history.replaceState = wrap(history.replaceState);
		window.addEventListener('popstate', triggerSPA);
	}

	function triggerSPA() {
		if (spaTimer) clearTimeout(spaTimer);
		if (loading) reset();
		if (blocked || !bar) return;

		loading = true;
		bar.style.display = 'block';
		bar.style.opacity = '1';
		bar.style.transition = 'none';
		setWidth(0);

		requestAnimationFrame(function () {
			bar.style.transition = '';
			animTo(0, 90, 600, function () {
				spaTimer = setTimeout(complete, 300);
			});
		});
	}

	// ── Network badge ─────────────────────────────────────────────

	function setupNetworkBadge() {
		if (!navigator.connection) return;
		function check() {
			var t = navigator.connection.effectiveType;
			if (t === 'slow-2g' || t === '2g') {
				showNetwork(t === 'slow-2g' ? 'Very slow network' : 'Slow network (2G)');
			} else {
				hideNetwork();
			}
		}
		navigator.connection.addEventListener('change', check);
		check();
	}

	function showNetwork(label) {
		if (!networkEl) {
			networkEl = document.createElement('div');
			Object.assign(networkEl.style, {
				position: 'fixed',
				bottom: '12px',
				right: '12px',
				background: 'rgba(0,0,0,0.78)',
				color: '#ffc107',
				padding: '5px 11px',
				borderRadius: '5px',
				fontSize: '12px',
				fontFamily: 'system-ui,sans-serif',
				zIndex: '2147483646',
				pointerEvents: 'none',
				lineHeight: '1.5',
			});
			document.documentElement.appendChild(networkEl);
			setTimeout(hideNetwork, 6000);
		}
		networkEl.textContent = '⚠ ' + label;
	}

	function hideNetwork() {
		if (networkEl) { networkEl.remove(); networkEl = null; }
	}

	// ── Performance overlay ───────────────────────────────────────

	function setupPerfOverlay() {
		perfEl = document.createElement('div');
		Object.assign(perfEl.style, {
			position: 'fixed',
			bottom: '12px',
			left: '12px',
			background: 'rgba(0,0,0,0.88)',
			color: '#00ff88',
			padding: '8px 12px',
			borderRadius: '6px',
			fontSize: '11px',
			fontFamily: 'monospace',
			zIndex: '2147483646',
			pointerEvents: 'none',
			lineHeight: '1.8',
			display: 'none',
			whiteSpace: 'pre',
		});
		document.documentElement.appendChild(perfEl);

		document.addEventListener('keydown', function (e) {
			if (e.altKey && e.shiftKey && e.code === 'KeyP') {
				perfEl.style.display = perfEl.style.display === 'none' ? 'block' : 'none';
			}
		});
	}

	function renderPerf() {
		if (!perfEl) return;
		var nav = performance.getEntriesByType('navigation')[0];
		var lines = nav ? [
			'Load:  ' + Math.round(nav.loadEventEnd) + 'ms',
			'DOM:   ' + Math.round(nav.domContentLoadedEventEnd) + 'ms',
			'TTFB:  ' + Math.round(nav.responseStart) + 'ms',
			'DNS:   ' + Math.round(nav.domainLookupEnd - nav.domainLookupStart) + 'ms',
		] : ['Metrics unavailable'];

		try {
			var obs = new PerformanceObserver(function (list) {
				list.getEntries().forEach(function (entry) {
					if (entry.name === 'first-contentful-paint') {
						lines.push('FCP:   ' + Math.round(entry.startTime) + 'ms');
					}
					if (entry.entryType === 'largest-contentful-paint') {
						lines.push('LCP:   ' + Math.round(entry.startTime) + 'ms');
					}
				});
				perfEl.textContent = '⚡ Performance\n' + lines.join('\n');
			});
			obs.observe({ entryTypes: ['paint', 'largest-contentful-paint'] });
		} catch (e) {}

		perfEl.textContent = '⚡ Performance\n' + lines.join('\n');
		perfEl.style.display = 'block';
	}

	// ── Settings sync ─────────────────────────────────────────────

	function listenForChanges() {
		api.storage.onChanged.addListener(function (changes, area) {
			if (area !== 'sync') return;
			if (changes.settings) {
				cfg = Object.assign({}, DEFAULTS, changes.settings.newValue);
				applyBarStyles();
			}
			if (changes.blockedDomains) {
				blocked = (changes.blockedDomains.newValue || []).indexOf(location.hostname) !== -1;
			}
		});
	}

	// ── Init ──────────────────────────────────────────────────────

	function setup() {
		createBar();
		setupPageListeners();
		if (cfg.spaSupport) setupSPA();
		if (cfg.networkBadge) setupNetworkBadge();
		if (cfg.devMode) setupPerfOverlay();
		listenForChanges();
	}

	try {
		api.storage.sync.get(['settings', 'blockedDomains'], function (stored) {
			if (stored.settings) cfg = Object.assign({}, DEFAULTS, stored.settings);
			blocked = (stored.blockedDomains || []).indexOf(location.hostname) !== -1;
			if (!blocked) setup();
		});
	} catch (e) {
		setup();
	}
})();
