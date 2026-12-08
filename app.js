/* Dandy's World Fan Kit — app.js (sin dependencias de build; JSZip por CDN). */
(function (root) {
  'use strict';

  // ===========================================================================
  // Núcleo puro (sin DOM): clasificación, URLs, formato. Exportable a Node.
  // ===========================================================================
  const Core = (() => {
    const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    function compileCharacters(chars) {
      return chars.map((c) => {
        const aliases = [c.name, ...(c.aliases || [])].sort((a, b) => b.length - a.length);
        const re = new RegExp('(?<![\\p{L}\\p{N}])(' + aliases.map(escapeRe).join('|') + ')(monster)?(?![\\p{L}])', 'iu');
        return { name: c.name, rarity: c.rarity, re };
      });
    }

    function compileTypes(types) {
      return types.map((t) => {
        let itemsRe = null;
        if (t.items && t.items.length) {
          const sorted = [...t.items].sort((a, b) => b.length - a.length);
          itemsRe = new RegExp('(?<![\\p{L}\\p{N}])(' + sorted.map(escapeRe).join('|') + ')(?![\\p{L}])', 'iu');
        }
        return { id: t.id, label: t.label, title: t.title || null, mime: t.mime || null, itemsRe };
      });
    }

    function stripText(text, stripPhrases) {
      let out = text;
      for (const re of stripPhrases) out = out.replace(new RegExp(re.source, re.flags), ' ');
      return out;
    }

    function findCharacter(text, compiled) {
      let best = null;
      for (const c of compiled) {
        const m = c.re.exec(text);
        if (!m) continue;
        if (!best || m.index < best.index || (m.index === best.index && m[1].length > best.len)) {
          best = { c, index: m.index, len: m[1].length, monster: Boolean(m[2]), text };
        }
      }
      return best;
    }

    function classifyCharacter(base, cats, compiled, stripPhrases) {
      let hit = findCharacter(stripText(base, stripPhrases), compiled);
      if (!hit) {
        for (const cat of cats) {
          hit = findCharacter(stripText(cat, stripPhrases), compiled);
          if (hit) break;
        }
      }
      if (!hit) return null;
      const before = hit.text.slice(0, hit.index);
      const twisted = hit.monster || /twisted[\s_-]*$/iu.test(before);
      return { name: hit.c.name, rarity: hit.c.rarity, variant: twisted ? 'twisted' : 'toon' };
    }

    function classifyType(base, mime, compiledTypes) {
      for (const t of compiledTypes) {
        if (t.itemsRe && t.itemsRe.test(base)) return t.id;
        if (t.title && t.title.test(base)) return t.id;
        if (t.mime && t.mime.test(mime || '')) return t.id;
      }
      return 'other';
    }

    const VIGNETTE_RE = /^(https:\/\/static\.wikia\.nocookie\.net\/[^?#]+?\/revision\/latest)(\/[^?#]*)?(\?[^#]*)?$/;

    function scaledUrl(url, width) {
      const m = VIGNETTE_RE.exec(url || '');
      if (!m || !width) return url;
      return `${m[1]}/scale-to-width-down/${Math.round(width)}${m[3] || ''}`;
    }

    function originalUrl(url, forceFormat) {
      if (!forceFormat || !VIGNETTE_RE.test(url || '')) return url;
      const u = new URL(url);
      u.searchParams.set('format', 'original');
      return u.toString();
    }

    function formatBytes(n) {
      if (!Number.isFinite(n) || n < 0) return '—';
      if (n < 1024) return `${n} B`;
      if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
      return `${(n / 1024 / 1024).toFixed(1)} MB`;
    }

    function sanitizeName(s) {
      const cleaned = String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').replace(/\s+/g, ' ').trim();
      return (cleaned || 'archivo').slice(0, 120);
    }

    const MIME_EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'image/avif': 'avif', 'image/bmp': 'bmp' };
    const extFromMime = (mime, fallback) => MIME_EXT[(mime || '').split(';')[0].trim().toLowerCase()] || fallback || 'bin';

    function parseCount(wikitext) {
      if (typeof wikitext !== 'string') return null;
      const m = /\|(\d+)\}\}/.exec(wikitext);
      return m ? Number(m[1]) : null;
    }

    function parseTotd(wikitext) {
      if (typeof wikitext !== 'string') return null;
      const name = wikitext
        .replace(/<noinclude>[\s\S]*?<\/noinclude>/gi, '')
        .replace(/\[\[Category:[\s\S]*?\]\]/gi, '')
        .trim();
      return name ? `Twisted ${name}` : null;
    }

    function buildFile(raw, ctx) {
      const ii = raw.ii;
      const title = raw.title.replace(/^File:/i, '');
      const extMatch = /\.([a-z0-9]+)$/i.exec(title);
      const ext = extMatch ? extMatch[1].toLowerCase() : extFromMime(ii.mime);
      const base = title.replace(/\.[^.]+$/, '');
      const cats = Array.isArray(raw.cats) ? raw.cats : [];
      const type = classifyType(base, ii.mime, ctx.types);
      const ch = (type === 'trinket' || type === 'item') ? null : classifyCharacter(base, cats, ctx.characters, ctx.stripPhrases);
      const width = Number(ii.width) || 0;
      const height = Number(ii.height) || 0;
      return {
        id: title,
        title,
        base,
        ext,
        mime: ii.mime || '',
        url: ii.url,
        descUrl: ii.descriptionurl || `${ctx.wikiBase}/wiki/File:${encodeURIComponent(title.replace(/ /g, '_'))}`,
        width,
        height,
        size: Number(ii.size) || 0,
        timestamp: ii.timestamp || '',
        cats,
        type,
        character: ch ? ch.name : null,
        variant: ch ? ch.variant : null,
        rarity: ch ? ch.rarity : null,
        search: [title, ch ? ch.name : '', ch && ch.variant === 'twisted' ? 'twisted' : '', type, ...cats].join(' ').toLowerCase()
      };
    }

    function characterLabel(f) {
      if (!f.character) return null;
      return f.variant === 'twisted' ? `Twisted ${f.character}` : f.character;
    }

    return {
      compileCharacters, compileTypes, classifyCharacter, classifyType, scaledUrl, originalUrl,
      formatBytes, sanitizeName, extFromMime, parseCount, parseTotd, buildFile, characterLabel
    };
  })();

  if (typeof module === 'object' && module.exports) module.exports = Core;
  if (typeof document === 'undefined') return;

  // ===========================================================================
  // UI
  // ===========================================================================
  const C = root.DW_CONFIG;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const CTX = {
    characters: Core.compileCharacters(C.characters),
    types: Core.compileTypes(C.assetTypes),
    stripPhrases: C.stripPhrases,
    wikiBase: C.wikiBase
  };
  const TYPE_LABEL = Object.fromEntries(C.assetTypes.map((t) => [t.id, t.label]));
  const TYPE_ORDER = C.assetTypes.map((t) => t.id);

  const state = {
    files: [],
    byId: new Map(),
    filtered: [],
    displayOrder: [],
    filters: { q: '', types: new Set(), rarities: new Set(), cats: new Set(), formats: new Set(), character: null, variant: 'all' },
    sort: 'name',
    group: true,
    selected: new Set(),
    sectionLimits: new Map(),
    zipWidth: 0,
    viewer: { list: [], index: -1, zoom: 'fit', bg: 'checker' },
    truncated: false,
    loadedAt: 0
  };

  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'dataset') Object.assign(el.dataset, v);
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'checked' || k === 'value' || k === 'disabled' || k === 'hidden' || k === 'selected') el[k] = v;
        else el.setAttribute(k, v === true ? '' : String(v));
      }
    }
    for (const kid of kids.flat()) {
      if (kid === null || kid === undefined || kid === false) continue;
      el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }

  function toast(msg, kind = 'info', ms = 4200) {
    const box = $('#toasts');
    const t = h('div', { class: `toast toast-${kind}`, role: 'status' }, msg);
    box.append(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, ms);
  }

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } }
  };

  // ---------------------------------------------------------------------------
  // Caché IndexedDB del índice (datos crudos; la clasificación se recalcula).
  // ---------------------------------------------------------------------------
  const IDB = {
    db: null,
    async open() {
      if (this.db) return this.db;
      if (!('indexedDB' in root)) return null;
      try {
        this.db = await new Promise((resolve, reject) => {
          const req = indexedDB.open('dw-fankit', 1);
          req.onupgradeneeded = () => req.result.createObjectStore('kv');
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
      } catch { this.db = null; }
      return this.db;
    },
    async get(key) {
      const db = await this.open();
      if (!db) return null;
      try {
        return await new Promise((resolve, reject) => {
          const r = db.transaction('kv', 'readonly').objectStore('kv').get(key);
          r.onsuccess = () => resolve(r.result ?? null);
          r.onerror = () => reject(r.error);
        });
      } catch { return null; }
    },
    async set(key, val) {
      const db = await this.open();
      if (!db) return;
      try {
        await new Promise((resolve, reject) => {
          const tx = db.transaction('kv', 'readwrite');
          tx.objectStore('kv').put(val, key);
          tx.oncomplete = resolve;
          tx.onerror = () => reject(tx.error);
        });
      } catch { /* cuota o modo privado */ }
    },
    async del(key) {
      const db = await this.open();
      if (!db) return;
      try { db.transaction('kv', 'readwrite').objectStore('kv').delete(key); } catch { /* nada */ }
    }
  };
  const CACHE_KEY = `index-v${C.cacheVersion}`;

  // ---------------------------------------------------------------------------
  // API de la wiki (MediaWiki). Las tres plantillas son las mismas que usa
  // la librería Lua (bywiki): TOTDName, ToonAmount, TwistedAmount.
  // ---------------------------------------------------------------------------
  async function apiGet(params, signal) {
    const url = new URL(C.apiUrl);
    const all = { format: 'json', formatversion: '2', origin: '*', ...params };
    for (const [k, v] of Object.entries(all)) url.searchParams.set(k, String(v));
    const res = await fetch(url.toString(), { signal, credentials: 'omit' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data.error) throw new Error(`${data.error.code}: ${data.error.info}`);
    return data;
  }

  async function byWiki(template) {
    try {
      const d = await apiGet({ action: 'parse', page: `Template:${template}`, prop: 'wikitext' });
      const w = d.parse && d.parse.wikitext;
      return typeof w === 'string' ? w : (w && w['*']) || null;
    } catch { return null; }
  }

  async function fetchIndex(onProgress, signal) {
    const pages = new Map();
    let cont = { continue: '' };
    let requests = 0;
    let truncated = false;
    while (cont) {
      if (requests >= C.maxApiRequests) { truncated = true; break; }
      const d = await apiGet({
        action: 'query',
        generator: 'allimages',
        gailimit: 500,
        prop: 'imageinfo|categories',
        iiprop: 'url|size|mime|timestamp',
        cllimit: 'max',
        clshow: '!hidden',
        ...cont
      }, signal);
      requests++;
      const list = (d.query && d.query.pages) || [];
      for (const p of list) {
        if (!p || typeof p.title !== 'string') continue;
        const key = p.pageid ?? p.title;
        let e = pages.get(key);
        if (!e) { e = { title: p.title, ii: null, cats: [] }; pages.set(key, e); }
        if (Array.isArray(p.imageinfo) && p.imageinfo[0]) e.ii = p.imageinfo[0];
        if (Array.isArray(p.categories)) {
          for (const c of p.categories) {
            const name = String(c.title || '').replace(/^Category:/i, '');
            if (name && !e.cats.includes(name)) e.cats.push(name);
          }
        }
      }
      onProgress(pages.size, requests);
      cont = d.continue || null;
      if (cont) await sleep(C.apiDelayMs);
    }
    const raw = [];
    for (const e of pages.values()) {
      if (!e.ii || typeof e.ii.url !== 'string' || !/^image\//i.test(e.ii.mime || '')) continue;
      raw.push({ title: e.title, cats: e.cats, ii: { url: e.ii.url, descriptionurl: e.ii.descriptionurl, mime: e.ii.mime, width: e.ii.width, height: e.ii.height, size: e.ii.size, timestamp: e.ii.timestamp } });
    }
    return { raw, truncated };
  }

  // ---------------------------------------------------------------------------
  // Carga
  // ---------------------------------------------------------------------------
  let loadCtrl = null;

  async function loadData(force) {
    if (loadCtrl) loadCtrl.abort();
    loadCtrl = new AbortController();
    const signal = loadCtrl.signal;
    showLoading('Conectando con la Dandy\'s World Wiki…');

    let payload = null;
    if (!force) {
      const cached = await IDB.get(CACHE_KEY);
      if (cached && Array.isArray(cached.raw) && Date.now() - cached.savedAt < C.cacheTTLHours * 3600e3) payload = cached;
    } else {
      await IDB.del(CACHE_KEY);
    }

    if (!payload) {
      try {
        const res = await fetchIndex((n, req) => showLoading(`Leyendo la wiki… ${n.toLocaleString('es')} archivos (${req} solicitudes)`), signal);
        payload = { raw: res.raw, truncated: res.truncated, savedAt: Date.now() };
        if (payload.raw.length) IDB.set(CACHE_KEY, payload);
      } catch (err) {
        if (signal.aborted) return;
        showError(err);
        return;
      }
    }

    state.files = payload.raw.map((r) => Core.buildFile(r, CTX));
    state.byId = new Map(state.files.map((f) => [f.id, f]));
    state.truncated = Boolean(payload.truncated);
    state.loadedAt = payload.savedAt;
    for (const id of [...state.selected]) if (!state.byId.has(id)) state.selected.delete(id);

    $('#statFiles').textContent = state.files.length.toLocaleString('es');
    $('#cacheInfo').textContent = `Índice: ${new Date(state.loadedAt).toLocaleString('es')}${state.truncated ? ' (incompleto: límite de solicitudes)' : ''}`;
    buildFilterMenus();
    renderCharacters();
    applyFilters();
    openFromHash();
  }

  async function loadStats() {
    const [totd, toons, twisteds] = await Promise.all([byWiki('TOTDName'), byWiki('ToonAmount'), byWiki('TwistedAmount')]);
    const totdName = Core.parseTotd(totd);
    const btn = $('#statTotd');
    btn.textContent = totdName || '—';
    btn.disabled = !totdName;
    btn.dataset.name = totdName ? totdName.replace(/^Twisted\s+/i, '') : '';
    $('#statToons').textContent = Core.parseCount(toons) ?? '—';
    $('#statTwisteds').textContent = Core.parseCount(twisteds) ?? '—';
  }

  function showLoading(msg) {
    const res = $('#results');
    res.replaceChildren(
      h('div', { class: 'state-box' },
        h('div', { class: 'spinner', 'aria-hidden': 'true' }),
        h('p', { class: 'state-title', text: msg })),
      h('div', { class: 'grid' }, Array.from({ length: 12 }, () => h('div', { class: 'card skeleton' })))
    );
  }

  function showError(err) {
    const res = $('#results');
    res.replaceChildren(h('div', { class: 'state-box error' },
      h('p', { class: 'state-title', text: 'No se pudo leer la wiki' }),
      h('p', { class: 'state-sub', text: `${err && err.message ? err.message : err}. Puede ser un corte de red, un bloqueo del navegador o que Fandom no esté respondiendo.` }),
      h('button', { class: 'btn btn-primary', onclick: () => loadData(true), text: 'Reintentar' })));
  }

  // ---------------------------------------------------------------------------
  // Filtros
  // ---------------------------------------------------------------------------
  function countBy(fn) {
    const m = new Map();
    for (const f of state.files) {
      for (const k of [].concat(fn(f))) {
        if (k === null || k === undefined || k === '') continue;
        m.set(k, (m.get(k) || 0) + 1);
      }
    }
    return m;
  }

  function buildFilterMenus() {
    const typeCounts = countBy((f) => f.type);
    fillChecklist('type', TYPE_ORDER.filter((id) => typeCounts.has(id)).map((id) => ({ value: id, label: TYPE_LABEL[id], count: typeCounts.get(id) })), state.filters.types);

    const rarCounts = countBy((f) => f.rarity);
    fillChecklist('rarity', C.rarityOrder.filter((r) => rarCounts.has(r)).map((r) => ({ value: r, label: C.rarityLabels[r] || r, count: rarCounts.get(r), dot: r })), state.filters.rarities);

    const fmtCounts = countBy((f) => f.ext);
    fillChecklist('format', [...fmtCounts.entries()].sort((a, b) => b[1] - a[1]).map(([v, n]) => ({ value: v, label: v.toUpperCase(), count: n })), state.filters.formats);

    const catCounts = countBy((f) => f.cats);
    fillChecklist('category', [...catCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, C.maxCategoryOptions).map(([v, n]) => ({ value: v, label: v, count: n })), state.filters.cats);
  }

  function fillChecklist(key, options, set) {
    const dd = $(`.dd[data-filter="${key}"]`);
    const list = $('.dd-list', dd);
    list.replaceChildren(...(options.length ? options.map((o) => h('label', { class: 'dd-opt', dataset: { label: o.label.toLowerCase() } },
      h('input', { type: 'checkbox', value: o.value, checked: set.has(o.value) }),
      o.dot ? h('span', { class: `dot rarity-${o.dot.toLowerCase()}` }) : null,
      h('span', { class: 'dd-opt-label', text: o.label }),
      h('span', { class: 'dd-opt-count', text: o.count.toLocaleString('es') }))) : [h('p', { class: 'dd-empty', text: 'Sin opciones' })]));
    updateDropdownBadge(key);
  }

  const FILTER_SETS = { type: 'types', rarity: 'rarities', format: 'formats', category: 'cats' };

  function updateDropdownBadge(key) {
    const dd = $(`.dd[data-filter="${key}"]`);
    const n = state.filters[FILTER_SETS[key]].size;
    const badge = $('.dd-badge', dd);
    badge.textContent = n ? String(n) : '';
    badge.hidden = !n;
    dd.classList.toggle('active', n > 0);
  }

  function applyFilters() {
    const f = state.filters;
    const tokens = f.q.toLowerCase().split(/\s+/).filter(Boolean);
    const list = state.files.filter((x) =>
      (!f.types.size || f.types.has(x.type)) &&
      (!f.rarities.size || (x.rarity && f.rarities.has(x.rarity))) &&
      (!f.formats.size || f.formats.has(x.ext)) &&
      (!f.cats.size || x.cats.some((c) => f.cats.has(c))) &&
      (!f.character || x.character === f.character) &&
      (f.variant === 'all' || x.variant === f.variant) &&
      tokens.every((t) => x.search.includes(t)));

    const cmp = {
      name: (a, b) => a.base.localeCompare(b.base, 'es', { numeric: true }),
      newest: (a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''),
      resolution: (a, b) => b.width * b.height - a.width * a.height,
      size: (a, b) => b.size - a.size
    }[state.sort] || ((a, b) => 0);
    list.sort(cmp);
    state.filtered = list;
    state.sectionLimits.clear();
    renderResults();
    renderFocus();
    renderCharacterSelection();
    updateActionBar();
    $('#clearFilters').hidden = !hasActiveFilters();
  }

  function hasActiveFilters() {
    const f = state.filters;
    return Boolean(f.q || f.types.size || f.rarities.size || f.formats.size || f.cats.size || f.character || f.variant !== 'all');
  }

  function clearFilters() {
    const f = state.filters;
    f.q = ''; f.types.clear(); f.rarities.clear(); f.formats.clear(); f.cats.clear(); f.character = null; f.variant = 'all';
    $('#search').value = '';
    $$('.dd input[type=checkbox]').forEach((i) => { i.checked = false; });
    Object.keys(FILTER_SETS).forEach(updateDropdownBadge);
    syncVariantSeg();
    applyFilters();
  }

  // ---------------------------------------------------------------------------
  // Personajes
  // ---------------------------------------------------------------------------
  function characterSummary() {
    const m = new Map();
    for (const f of state.files) {
      if (!f.character) continue;
      let e = m.get(f.character);
      if (!e) { e = { name: f.character, rarity: f.rarity, total: 0, toon: 0, twisted: 0, avatar: null, avatarScore: -1 }; m.set(f.character, e); }
      e.total++;
      e[f.variant]++;
      const score = (f.variant === 'toon' ? 10 : 0) + ({ render: 5, icon: 4, 'full-icon': 3, 'full-render': 2 }[f.type] || 0) + (f.ext === 'png' ? 1 : 0);
      if (score > e.avatarScore) { e.avatarScore = score; e.avatar = f; }
    }
    const order = new Map(C.rarityOrder.map((r, i) => [r, i]));
    return [...m.values()].sort((a, b) => (order.get(a.rarity) ?? 99) - (order.get(b.rarity) ?? 99) || a.name.localeCompare(b.name));
  }

  function renderCharacters() {
    const strip = $('#charStrip');
    const chars = characterSummary();
    state.characterIndex = new Map(chars.map((c) => [c.name, c]));
    if (!chars.length) { strip.replaceChildren(h('p', { class: 'muted', text: 'No se detectaron personajes en los nombres de archivo.' })); return; }
    strip.replaceChildren(...chars.map((c) => h('button', {
      class: 'char-chip', type: 'button', dataset: { name: c.name }, title: `${c.name} · ${c.total} archivos`,
      onclick: () => selectCharacter(state.filters.character === c.name ? null : c.name)
    },
      h('span', { class: `char-avatar checker rarity-ring-${(c.rarity || 'none').toLowerCase()}` },
        c.avatar ? h('img', { referrerpolicy: 'no-referrer', src: Core.scaledUrl(c.avatar.url, C.avatarWidth), alt: '', loading: 'lazy', decoding: 'async' }) : h('span', { class: 'char-initial', text: c.name[0] })),
      h('span', { class: 'char-name', text: c.name }),
      h('span', { class: 'char-count', text: c.total }))));
    renderCharacterSelection();
  }

  function renderCharacterSelection() {
    $$('.char-chip').forEach((b) => b.classList.toggle('selected', b.dataset.name === state.filters.character));
  }

  function selectCharacter(name, variant) {
    state.filters.character = name;
    if (variant) state.filters.variant = variant;
    syncVariantSeg();
    applyFilters();
    if (name) $('#assets').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function syncVariantSeg() {
    $$('#variantSeg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.variant === state.filters.variant)));
  }

  function renderFocus() {
    const box = $('#focus');
    const name = state.filters.character;
    if (!name) { box.hidden = true; box.replaceChildren(); return; }
    const c = state.characterIndex && state.characterIndex.get(name);
    const variant = state.filters.variant;
    const all = state.files.filter((f) => f.character === name && (variant === 'all' || f.variant === variant));
    const label = variant === 'twisted' ? `Twisted ${name}` : variant === 'toon' ? `${name} (Toon)` : name;
    box.hidden = false;
    box.replaceChildren(
      h('div', { class: `focus-avatar checker rarity-ring-${(c && c.rarity || 'none').toLowerCase()}` },
        c && c.avatar ? h('img', { referrerpolicy: 'no-referrer', src: Core.scaledUrl(c.avatar.url, 240), alt: '' }) : null),
      h('div', { class: 'focus-text' },
        h('p', { class: 'eyebrow', text: c && c.rarity ? `Rareza ${c.rarity}` : 'Personaje' }),
        h('h2', { text: label }),
        h('p', { class: 'muted', text: `${all.length} archivos · ${c ? c.toon : 0} de Toon · ${c ? c.twisted : 0} de Twisted` })),
      h('div', { class: 'focus-actions' },
        h('button', { class: 'btn btn-primary', type: 'button', disabled: !all.length, onclick: () => downloadZip(all, `dandys-world-${slug(label)}`), text: `Descargar todo de ${label}` }),
        h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => selectCharacter(null), text: 'Quitar' })));
  }

  // ---------------------------------------------------------------------------
  // Resultados
  // ---------------------------------------------------------------------------
  function sections() {
    if (!state.group) return [{ id: 'all', label: 'Todos los resultados', items: state.filtered }];
    const by = new Map();
    for (const f of state.filtered) { if (!by.has(f.type)) by.set(f.type, []); by.get(f.type).push(f); }
    return TYPE_ORDER.filter((id) => by.has(id)).map((id) => ({ id, label: TYPE_LABEL[id], items: by.get(id) }));
  }

  function renderResults() {
    const res = $('#results');
    const secs = sections();
    state.displayOrder = secs.flatMap((s) => s.items);
    $('#resultCount').textContent = `${state.filtered.length.toLocaleString('es')} de ${state.files.length.toLocaleString('es')} archivos`;

    if (!state.files.length) {
      res.replaceChildren(h('div', { class: 'state-box' }, h('p', { class: 'state-title', text: 'La wiki no devolvió imágenes.' })));
      return;
    }
    if (!state.filtered.length) {
      res.replaceChildren(h('div', { class: 'state-box' },
        h('p', { class: 'state-title', text: 'Nada coincide con esos filtros' }),
        h('button', { class: 'btn btn-ghost', type: 'button', onclick: clearFilters, text: 'Borrar todos los filtros' })));
      return;
    }
    res.replaceChildren(...secs.map(renderSection));
  }

  function renderSection(sec) {
    const limit = state.sectionLimits.get(sec.id) || C.sectionPageSize;
    const shown = sec.items.slice(0, limit);
    const allSelected = sec.items.every((f) => state.selected.has(f.id));
    const grid = h('div', { class: 'grid' }, shown.map(renderCard));
    return h('section', { class: 'asset-section', dataset: { section: sec.id } },
      h('header', { class: 'section-bar' },
        h('div', { class: 'section-title' },
          h('h3', { text: sec.label }),
          h('span', { class: 'pill', text: sec.items.length.toLocaleString('es') })),
        h('div', { class: 'section-actions' },
          h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => { toggleMany(sec.items, !allSelected); }, text: allSelected ? 'Quitar selección' : 'Seleccionar sección' }),
          h('button', { class: 'btn btn-soft btn-sm', type: 'button', onclick: () => downloadZip(sec.items, `dandys-world-${slug(focusPrefix() + sec.label)}`), text: 'Descargar sección' }))),
      grid,
      sec.items.length > limit ? h('div', { class: 'more-row' },
        h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => { state.sectionLimits.set(sec.id, limit + C.sectionPageSize * 2); rerenderSection(sec.id); }, text: `Mostrar más (${(sec.items.length - limit).toLocaleString('es')} restantes)` })) : null);
  }

  function rerenderSection(id) {
    const sec = sections().find((s) => s.id === id);
    const old = $(`.asset-section[data-section="${CSS.escape(id)}"]`);
    if (sec && old) old.replaceWith(renderSection(sec));
  }

  function focusPrefix() {
    const f = state.filters;
    if (!f.character) return '';
    return (f.variant === 'twisted' ? `twisted ${f.character}` : f.character) + ' ';
  }

  function renderCard(f) {
    const sel = state.selected.has(f.id);
    return h('article', { class: `card${sel ? ' selected' : ''}`, dataset: { id: f.id } },
      h('button', { class: 'card-media checker', type: 'button', dataset: { action: 'open' }, 'aria-label': `Ver ${f.base}` },
        h('img', { referrerpolicy: 'no-referrer', src: Core.scaledUrl(f.url, Math.min(C.thumbWidth, f.width || C.thumbWidth)), alt: f.base, loading: 'lazy', decoding: 'async', width: f.width || null, height: f.height || null })),
      h('label', { class: 'card-check', title: 'Seleccionar' },
        h('input', { type: 'checkbox', checked: sel, dataset: { action: 'select' }, 'aria-label': `Seleccionar ${f.base}` }),
        h('span', { class: 'check-ui', 'aria-hidden': 'true' })),
      h('div', { class: 'card-body' },
        h('h4', { class: 'card-title', title: f.title, text: f.base }),
        h('div', { class: 'card-meta' },
          h('span', { class: 'pill', text: f.ext.toUpperCase() }),
          h('span', { text: f.width ? `${f.width} × ${f.height}` : '—' }),
          h('span', { class: 'sep', 'aria-hidden': 'true', text: '•' }),
          h('span', { text: Core.formatBytes(f.size) })),
        f.character ? h('span', { class: `char-tag rarity-${(f.rarity || 'none').toLowerCase()}`, text: Core.characterLabel(f) }) : null));
  }

  function toggleMany(items, on) {
    for (const f of items) { if (on) state.selected.add(f.id); else state.selected.delete(f.id); }
    $$('.card').forEach((c) => {
      const s = state.selected.has(c.dataset.id);
      c.classList.toggle('selected', s);
      const cb = $('input[type=checkbox]', c);
      if (cb) cb.checked = s;
    });
    renderResults();
    updateActionBar();
  }

  function updateActionBar() {
    const n = state.selected.size;
    const bar = $('#actionBar');
    bar.hidden = !state.files.length;
    $('#selCount').textContent = n ? `${n.toLocaleString('es')} seleccionados` : 'Nada seleccionado';
    $('#dlSelected').disabled = !n;
    $('#clearSelection').hidden = !n;
    $('#dlFiltered').textContent = `Descargar filtrados (${state.filtered.length.toLocaleString('es')})`;
    $('#dlFiltered').disabled = !state.filtered.length;
  }

  // ---------------------------------------------------------------------------
  // Descargas
  // ---------------------------------------------------------------------------
  const slug = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'assets';

  async function fetchAsset(f, width, signal) {
    const scaled = width && f.width && width < f.width;
    const candidates = scaled ? [Core.scaledUrl(f.url, width)] : [Core.originalUrl(f.url, C.forceOriginalFormatParam), f.url];
    let lastErr = null;
    for (const url of [...new Set(candidates)]) {
      try {
        const res = await fetch(url, { signal, mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        if (!blob.size) throw new Error('respuesta vacía');
        return blob;
      } catch (e) {
        if (signal && signal.aborted) throw e;
        lastErr = e;
      }
    }
    throw lastErr || new Error('descarga fallida');
  }

  function fileNameFor(f, blob, width, forcedExt) {
    const ext = forcedExt || Core.extFromMime(blob && blob.type, f.ext);
    const suffix = width && f.width && width < f.width ? `_${width}px` : '';
    return `${Core.sanitizeName(f.base)}${suffix}.${ext}`;
  }

  function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async function convertBlob(blob, format) {
    const mime = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }[format];
    if (!mime) return blob;
    const bmp = await createImageBitmap(blob);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = bmp.width;
      canvas.height = bmp.height;
      const ctx = canvas.getContext('2d');
      if (format === 'jpg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
      ctx.drawImage(bmp, 0, 0);
      const out = await new Promise((r) => canvas.toBlob(r, mime, 0.92));
      if (!out) throw new Error(`el navegador no puede exportar ${format.toUpperCase()}`);
      return out;
    } finally { bmp.close && bmp.close(); }
  }

  async function downloadSingle(f, width, format) {
    try {
      let blob = await fetchAsset(f, width);
      let forced = null;
      if (format && format !== 'original') {
        if (f.ext === 'gif') toast('Los GIF animados se convierten solo con su primer fotograma.', 'warn');
        blob = await convertBlob(blob, format);
        forced = format;
      }
      saveBlob(blob, fileNameFor(f, blob, width, forced));
    } catch (e) {
      const url = width && width < f.width ? Core.scaledUrl(f.url, width) : f.url;
      root.open(url, '_blank', 'noopener');
      toast(`No se pudo descargar directo (${e.message}). Se abrió en otra pestaña: usa “Guardar imagen como”.`, 'warn', 7000);
    }
  }

  async function pool(items, size, worker, signal) {
    let i = 0;
    const run = async () => {
      while (i < items.length) {
        if (signal.aborted) return;
        const item = items[i++];
        await worker(item);
      }
    };
    await Promise.all(Array.from({ length: Math.min(size, items.length) }, run));
  }

  let zipBusy = false;

  async function downloadZip(files, baseName) {
    if (!files.length) return;
    if (zipBusy) { toast('Ya hay una descarga en curso.', 'warn'); return; }
    if (typeof root.JSZip !== 'function') { toast('No se cargó JSZip (CDN bloqueado). Revisa tu conexión o bloqueador.', 'error', 7000); return; }
    zipBusy = true;
    const width = state.zipWidth;
    const ctrl = new AbortController();
    const dlg = $('#progressDialog');
    const bar = $('#progBar');
    const text = $('#progText');
    $('#progTitle').textContent = `Preparando ${files.length.toLocaleString('es')} archivos`;
    $('#progCancel').onclick = () => ctrl.abort();
    bar.style.width = '0%';
    dlg.showModal();

    const chunks = [];
    for (let i = 0; i < files.length; i += C.maxFilesPerZip) chunks.push(files.slice(i, i + C.maxFilesPerZip));
    const failed = [];
    let done = 0;

    try {
      for (let pi = 0; pi < chunks.length; pi++) {
        const part = chunks[pi];
        const zip = new root.JSZip();
        const used = new Set();
        const partFailed = [];
        const sources = [];
        await pool(part, C.downloadConcurrency, async (f) => {
          try {
            const blob = await fetchAsset(f, width, ctrl.signal);
            const folder = [Core.sanitizeName(Core.characterLabel(f) || 'General'), Core.sanitizeName(TYPE_LABEL[f.type] || 'Otros')].join('/');
            let name = fileNameFor(f, blob, width);
            let path = `${folder}/${name}`;
            for (let k = 2; used.has(path.toLowerCase()); k++) path = `${folder}/${name.replace(/(\.[^.]+)$/, ` (${k})$1`)}`;
            used.add(path.toLowerCase());
            zip.file(path, blob, { binary: true });
            sources.push(`${path}\t${f.descUrl}`);
          } catch (e) {
            if (ctrl.signal.aborted) return;
            partFailed.push({ f, err: e && e.message ? e.message : String(e) });
          }
          done++;
          bar.style.width = `${(done / files.length) * 90}%`;
          text.textContent = `Descargando ${done.toLocaleString('es')} / ${files.length.toLocaleString('es')}${chunks.length > 1 ? ` · parte ${pi + 1} de ${chunks.length}` : ''}`;
        }, ctrl.signal);
        if (ctrl.signal.aborted) throw new DOMException('cancelado', 'AbortError');

        failed.push(...partFailed);
        if (!sources.length) continue;
        zip.file('_fuentes.txt', `Archivos obtenidos de la Dandy's World Wiki (${C.wikiBase}).\nFan kit no oficial. Las imágenes pertenecen a sus autores.\n\n${sources.sort().join('\n')}\n`);
        if (partFailed.length) zip.file('_errores.txt', partFailed.map((x) => `${x.f.title}\t${x.err}\t${x.f.url}`).join('\n') + '\n');
        text.textContent = `Comprimiendo${chunks.length > 1 ? ` parte ${pi + 1} de ${chunks.length}` : ''}…`;
        const out = await zip.generateAsync({ type: 'blob', compression: 'STORE', streamFiles: true }, (meta) => {
          bar.style.width = `${90 + meta.percent * 0.1}%`;
        });
        const suffix = width ? `-${width}px` : '';
        saveBlob(out, chunks.length > 1 ? `${baseName}${suffix}-parte-${pi + 1}-de-${chunks.length}.zip` : `${baseName}${suffix}.zip`);
      }

      if (failed.length === files.length) {
        toast('Ningún archivo se pudo descargar desde el navegador. Te dejo la lista de URLs para descargarlos aparte.', 'error', 9000);
        saveBlob(new Blob([files.map((f) => Core.originalUrl(f.url, C.forceOriginalFormatParam)).join('\n') + '\n'], { type: 'text/plain' }), `${baseName}-urls.txt`);
      } else if (failed.length) {
        toast(`${failed.length} archivos fallaron; están listados en _errores.txt dentro del ZIP.`, 'warn', 8000);
      } else {
        toast('ZIP listo.', 'success');
      }
    } catch (e) {
      if (e && e.name === 'AbortError') toast('Descarga cancelada.', 'info');
      else toast(`Error al crear el ZIP: ${e && e.message ? e.message : e}`, 'error', 8000);
    } finally {
      zipBusy = false;
      if (dlg.open) dlg.close();
    }
  }

  // ---------------------------------------------------------------------------
  // Visor
  // ---------------------------------------------------------------------------
  function openViewer(f) {
    const list = state.displayOrder.length ? state.displayOrder : state.filtered;
    let index = list.findIndex((x) => x.id === f.id);
    state.viewer.list = index >= 0 ? list : [f];
    state.viewer.index = index >= 0 ? index : 0;
    const dlg = $('#viewer');
    if (!dlg.open) dlg.showModal();
    renderViewer();
  }

  function closeViewer() {
    const dlg = $('#viewer');
    if (dlg.open) dlg.close();
  }

  function stepViewer(d) {
    const v = state.viewer;
    if (!v.list.length) return;
    v.index = (v.index + d + v.list.length) % v.list.length;
    renderViewer();
  }

  function renderViewer() {
    const v = state.viewer;
    const f = v.list[v.index];
    if (!f) return;
    history.replaceState(null, '', `#f=${encodeURIComponent(f.id)}`);

    const img = $('#vImg');
    const stage = $('#vCanvas');
    stage.classList.add('loading');
    img.alt = f.base;
    img.src = Core.scaledUrl(f.url, Math.min(C.thumbWidth, f.width || C.thumbWidth));
    const full = new Image();
    full.referrerPolicy = 'no-referrer';
    img.referrerPolicy = 'no-referrer';
    const target = f.ext === 'gif' || !f.width || f.width <= C.viewerWidth ? f.url : Core.scaledUrl(f.url, C.viewerWidth);
    full.onload = () => { if (state.viewer.list[state.viewer.index] === f) { img.src = target; stage.classList.remove('loading'); applyZoom(); } };
    full.onerror = () => stage.classList.remove('loading');
    full.src = target;
    applyZoom();

    $('#vCount').textContent = `${v.index + 1} / ${v.list.length}`;
    $('#vEyebrow').textContent = TYPE_LABEL[f.type] || 'Asset';
    $('#vTitle').textContent = f.base;
    $('#vChips').replaceChildren(
      h('span', { class: 'pill pill-strong', text: f.ext.toUpperCase() }),
      h('span', { text: Core.formatBytes(f.size) }),
      h('span', { text: f.width ? `${f.width} × ${f.height} px` : '—' }));

    $('#vInfo').replaceChildren(
      infoRow('Formato', f.ext.toUpperCase()),
      infoRow('Resolución', f.width ? `${f.width} × ${f.height} px` : '—'),
      infoRow('Tamaño', Core.formatBytes(f.size)),
      infoRow('Subido', f.timestamp ? new Date(f.timestamp).toLocaleDateString('es', { year: 'numeric', month: 'short', day: 'numeric' }) : '—'));

    const charBtn = f.character ? h('button', { class: 'link-btn', type: 'button', onclick: () => { closeViewer(); selectCharacter(f.character, f.variant); }, text: Core.characterLabel(f) }) : '—';
    $('#vMeta').replaceChildren(
      infoRow('Personaje', charBtn),
      infoRow('Rareza', f.rarity ? h('span', { class: `char-tag rarity-${f.rarity.toLowerCase()}`, text: f.rarity }) : '—'),
      infoRow('Tipo de asset', TYPE_LABEL[f.type] || '—'),
      infoRow('Variante', f.variant === 'twisted' ? 'Twisted' : f.variant === 'toon' ? 'Toon' : '—'));

    $('#vCats').replaceChildren(...(f.cats.length ? f.cats.map((c) => h('button', {
      class: 'tag', type: 'button', text: c,
      onclick: () => { closeViewer(); state.filters.cats = new Set([c]); fillChecklistState('category'); applyFilters(); }
    })) : [h('span', { class: 'muted', text: 'Sin categorías visibles' })]));

    const widths = [0, ...C.qualityWidths.filter((w) => f.width && w < f.width)];
    $('#vQualities').replaceChildren(...widths.map((w) => {
      const hgt = w && f.width ? Math.round((f.height * w) / f.width) : f.height;
      return h('div', { class: 'q-row' },
        h('div', { class: 'q-text' },
          h('strong', { text: w ? `${w} px` : 'Original' }),
          h('span', { class: 'muted', text: w ? `${w} × ${hgt} px` : `${f.width} × ${f.height} px · ${Core.formatBytes(f.size)}` })),
        h('button', { class: `btn btn-sm ${w ? 'btn-soft' : 'btn-primary'}`, type: 'button', onclick: () => downloadSingle(f, w, $('#vFormat').value), text: 'Descargar' }));
    }));
    $('#vWiki').href = f.descUrl;
    $('#vBest').onclick = () => downloadSingle(f, 0, $('#vFormat').value);
  }

  function fillChecklistState(key) {
    const set = state.filters[FILTER_SETS[key]];
    $$(`.dd[data-filter="${key}"] input[type=checkbox]`).forEach((i) => { i.checked = set.has(i.value); });
    updateDropdownBadge(key);
  }

  function infoRow(label, value) {
    return h('div', { class: 'info-row' }, h('dt', { text: label }), h('dd', null, value));
  }

  function applyZoom() {
    const z = state.viewer.zoom;
    const img = $('#vImg');
    const stage = $('#vCanvas');
    const f = state.viewer.list[state.viewer.index];
    stage.classList.toggle('zoomed', z !== 'fit');
    if (z === 'fit' || !f) { img.style.width = ''; img.style.height = ''; }
    else { img.style.width = `${(f.width || img.naturalWidth) * Number(z)}px`; img.style.height = 'auto'; }
    $$('#vZoom button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.zoom === z)));
  }

  function openFromHash() {
    const m = /^#f=(.+)$/.exec(location.hash);
    if (!m) return;
    let id;
    try { id = decodeURIComponent(m[1]); } catch { return; }
    const f = state.byId.get(id);
    if (f) openViewer(f);
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      const ta = h('textarea', { style: 'position:fixed;opacity:0' });
      ta.value = text;
      document.body.append(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
      return ok;
    }
  }

  // ---------------------------------------------------------------------------
  // Eventos
  // ---------------------------------------------------------------------------
  function setupTheme() {
    const saved = store.get('dw-theme');
    if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved;
    $('#themeToggle').addEventListener('click', () => {
      const cur = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
      const next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      store.set('dw-theme', next);
    });
  }

  function bindEvents() {
    let t = null;
    $('#search').addEventListener('input', (e) => {
      clearTimeout(t);
      t = setTimeout(() => { state.filters.q = e.target.value.trim(); applyFilters(); }, 160);
    });

    document.addEventListener('keydown', (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName);
      if ($('#viewer').open) {
        if (e.key === 'ArrowRight') { e.preventDefault(); stepViewer(1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); stepViewer(-1); }
        return;
      }
      if (e.key === '/' && !typing) { e.preventDefault(); $('#search').focus(); }
    });

    $$('.dd').forEach((dd) => {
      dd.addEventListener('toggle', () => {
        if (dd.open) $$('.dd').forEach((o) => { if (o !== dd) o.open = false; });
      });
      dd.addEventListener('change', (e) => {
        const input = e.target;
        if (input.type !== 'checkbox') return;
        const key = dd.dataset.filter;
        const set = state.filters[FILTER_SETS[key]];
        if (input.checked) set.add(input.value); else set.delete(input.value);
        updateDropdownBadge(key);
        applyFilters();
      });
      const search = $('.dd-search', dd);
      if (search) search.addEventListener('input', () => {
        const q = search.value.trim().toLowerCase();
        $$('.dd-opt', dd).forEach((o) => { o.hidden = q && !o.dataset.label.includes(q); });
      });
      const clear = $('.dd-clear', dd);
      if (clear) clear.addEventListener('click', () => {
        state.filters[FILTER_SETS[dd.dataset.filter]].clear();
        fillChecklistState(dd.dataset.filter);
        applyFilters();
      });
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.dd')) $$('.dd').forEach((d) => { d.open = false; });
    });

    $('#clearFilters').addEventListener('click', clearFilters);
    $('#sortSelect').addEventListener('change', (e) => { state.sort = e.target.value; applyFilters(); });
    $$('#groupSeg button').forEach((b) => b.addEventListener('click', () => {
      state.group = b.dataset.group === 'type';
      $$('#groupSeg button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      state.sectionLimits.clear();
      renderResults();
    }));
    $$('#variantSeg button').forEach((b) => b.addEventListener('click', () => {
      state.filters.variant = b.dataset.variant;
      syncVariantSeg();
      applyFilters();
    }));

    $('#results').addEventListener('click', (e) => {
      const card = e.target.closest('.card');
      if (!card || card.classList.contains('skeleton')) return;
      const f = state.byId.get(card.dataset.id);
      if (!f) return;
      if (e.target.closest('[data-action="open"]')) openViewer(f);
    });
    $('#results').addEventListener('change', (e) => {
      if (!e.target.matches('input[data-action="select"]')) return;
      const card = e.target.closest('.card');
      const id = card.dataset.id;
      if (e.target.checked) state.selected.add(id); else state.selected.delete(id);
      card.classList.toggle('selected', e.target.checked);
      updateActionBar();
    });

    $('#zipQuality').addEventListener('change', (e) => { state.zipWidth = Number(e.target.value) || 0; });
    $('#dlSelected').addEventListener('click', () => {
      const files = state.files.filter((f) => state.selected.has(f.id));
      downloadZip(files, 'dandys-world-seleccion');
    });
    $('#dlFiltered').addEventListener('click', () => downloadZip(state.displayOrder, `dandys-world-${slug(focusPrefix() || 'filtrados')}`));
    $('#clearSelection').addEventListener('click', () => toggleMany(state.files.filter((f) => state.selected.has(f.id)), false));

    const viewer = $('#viewer');
    $('#vClose').addEventListener('click', closeViewer);
    viewer.addEventListener('close', () => {
      if (/^#f=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
    });
    $('#vPrev').addEventListener('click', () => stepViewer(-1));
    $('#vNext').addEventListener('click', () => stepViewer(1));
    $$('#vZoom button').forEach((b) => b.addEventListener('click', () => { state.viewer.zoom = b.dataset.zoom; applyZoom(); }));
    $$('#vBg button').forEach((b) => b.addEventListener('click', () => {
      state.viewer.bg = b.dataset.bg;
      $('#vCanvas').dataset.bg = b.dataset.bg;
      $$('#vBg button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }));
    $('#vCopy').addEventListener('click', async () => {
      const ok = await copyText(location.href);
      toast(ok ? 'Enlace copiado.' : 'No se pudo copiar el enlace.', ok ? 'success' : 'error');
    });
    $('#vCopyUrl').addEventListener('click', async () => {
      const f = state.viewer.list[state.viewer.index];
      if (!f) return;
      const ok = await copyText(Core.originalUrl(f.url, C.forceOriginalFormatParam));
      toast(ok ? 'URL de la imagen copiada.' : 'No se pudo copiar.', ok ? 'success' : 'error');
    });
    $('#vSelect').addEventListener('click', () => {
      const f = state.viewer.list[state.viewer.index];
      if (!f) return;
      const on = !state.selected.has(f.id);
      toggleMany([f], on);
      toast(on ? 'Añadido a la selección.' : 'Quitado de la selección.', 'info', 2000);
    });

    $('#statTotd').addEventListener('click', (e) => {
      const name = e.currentTarget.dataset.name;
      if (!name) return;
      const known = C.characters.find((c) => c.name.toLowerCase() === name.toLowerCase() || (c.aliases || []).some((a) => a.toLowerCase() === name.toLowerCase()));
      if (known) selectCharacter(known.name, 'twisted');
      else { state.filters.q = name.toLowerCase(); $('#search').value = name; applyFilters(); }
    });

    $('#refreshIndex').addEventListener('click', () => loadData(true));
    root.addEventListener('hashchange', openFromHash);
  }

  function init() {
    $('#year').textContent = new Date().getFullYear();
    setupTheme();
    bindEvents();
    updateActionBar();
    loadStats();
    loadData(false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : globalThis);
