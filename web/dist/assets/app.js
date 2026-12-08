/* Local, read-only navigation. All searchable data is a generated public projection. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const themeButton = $('#theme-toggle');
  function setTheme(dark, persist = true) {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const themeColor = $('meta[name="theme-color"]');
    if (themeColor) themeColor.content = dark ? '#111714' : '#FFFFFF';
    if (themeButton) {
      themeButton.setAttribute('aria-pressed', String(dark));
      themeButton.setAttribute('aria-label', dark ? '라이트모드로 전환' : '다크모드로 전환');
      $('.theme-label').textContent = dark ? '라이트모드' : '다크모드';
      $('.theme-icon').textContent = dark ? '☀' : '◐';
    }
    if (persist) try { localStorage.setItem('meje-theme', dark ? 'dark' : 'light'); } catch (_) {}
  }
  setTheme(document.documentElement.dataset.theme === 'dark', false);
  themeButton?.addEventListener('click', () => setTheme(document.documentElement.dataset.theme !== 'dark'));
  const norm = s => (s || '').normalize('NFKC').toLocaleLowerCase().replace(/[\s_-]+/g, '');
  const esc = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const seenKey = 'meje-seen-cards-v1';
  // Public GA4 measurement ID. Leave blank until the property is ready.
  const analyticsMeasurementId = 'G-6YDW0J42W6';
  if (/^G-[A-Z0-9]+$/.test(analyticsMeasurementId)) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', analyticsMeasurementId);
    const analyticsScript = document.createElement('script');
    analyticsScript.async = true;
    analyticsScript.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(analyticsMeasurementId)}`;
    document.head.append(analyticsScript);
  }
  const cardIdPattern = /^(?:MEJE-KW-\d+|ML-[FT]\d+|MM-[A-Z]+-[A-Z0-9-]+)$/;
  function readCardIds(key) {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '[]');
      return new Set(Array.isArray(saved) ? saved.filter(id => typeof id === 'string' && cardIdPattern.test(id)) : []);
    } catch (_) { return new Set(); }
  }
  let seenCards = readCardIds(seenKey);
  const track = (name, params) => { if (typeof window.gtag === 'function') window.gtag('event', name, params); };
  function seenButtonHTML(id, title) {
    const marked = seenCards.has(id);
    const label = `${title} · ${marked ? '본 카드 표시 해제' : '본 카드로 표시'}`;
    return `<button type="button" class="seen-button" data-seen-card="${esc(id)}" data-seen-title="${esc(title)}" aria-pressed="${marked}" aria-label="${esc(label)}" title="${esc(label)}"><span class="heart" aria-hidden="true">${marked ? '♥' : '♡'}</span></button>`;
  }
  function cardActionsHTML(id, title) {
    return `<div class="card-actions">${seenButtonHTML(id, title)}</div>`;
  }
  function refreshSeenButtons(id) {
    document.querySelectorAll('button[data-seen-card]').forEach(button => {
      if (id && button.dataset.seenCard !== id) return;
      const marked = seenCards.has(button.dataset.seenCard);
      const label = `${button.dataset.seenTitle} · ${marked ? '본 카드 표시 해제' : '본 카드로 표시'}`;
      button.setAttribute('aria-pressed', String(marked));
      button.setAttribute('aria-label', label);
      button.title = label;
      button.querySelector('.heart').textContent = marked ? '♥' : '♡';
    });
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('button[data-seen-card]');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    const id = button.dataset.seenCard;
    if (!cardIdPattern.test(id)) return;
    const marked = !seenCards.has(id);
    if (marked) seenCards.add(id); else seenCards.delete(id);
    try { localStorage.setItem(seenKey, JSON.stringify([...seenCards])); } catch (_) {}
    refreshSeenButtons(id);
    track('motif_seen_toggle', {card_id: id, seen_status: marked ? 'marked' : 'unmarked'});
  });
  addEventListener('storage', event => {
    if (event.key === seenKey) {
      seenCards = readCardIds(seenKey);
      refreshSeenButtons();
    }
  });
  const detailCard = $('.detail-reading[data-card-id]');
  if (detailCard) {
    const heading = detailCard.querySelector('h1');
    const cover = $('.detail-cover-card');
    if (cover) cover.insertAdjacentHTML('beforeend', cardActionsHTML(detailCard.dataset.cardId, heading?.textContent?.trim() || '카드'));
  }
  const nextMotif = $('#next-motif[data-card-id]');
  if (nextMotif) {
    const title = nextMotif.querySelector('h3');
    const trailNav = nextMotif.querySelector('.next-motif-trail');
    const trailList = trailNav.querySelector('ol');
    const choices = nextMotif.querySelector('.next-motif-choices');
    const choiceItems = [...choices.children];
    const limit = Number(nextMotif.dataset.trailLimit);
    const visible = Number(nextMotif.dataset.visible);
    const card = {id: nextMotif.dataset.cardId, title: title.textContent};
    const pendingKey = 'meje-next-motif-navigation';
    const navigation = performance.getEntriesByType('navigation')[0];
    const state = history.state?.nextMotif || {};
    let previous = state.previous || [];
    if (location.hash === '#next-motif' && navigation?.type !== 'back_forward') {
      try {
        const pending = JSON.parse(sessionStorage.getItem(pendingKey) || 'null');
        if (pending?.target === location.pathname) {
          sessionStorage.removeItem(pendingKey);
          if (document.referrer && pending.source === new URL(document.referrer).pathname) previous = pending.previous;
        }
      } catch (_) {}
    }
    previous = (Array.isArray(previous) ? previous : []).filter(entry =>
      entry && typeof entry.id === 'string' && /^[A-Z0-9_-]+$/.test(entry.id) &&
      typeof entry.title === 'string' && entry.id !== card.id
    ).slice(1 - limit);
    const trail = [...previous, card];
    const visited = new Set(trail.map(entry => entry.id));
    function saveNextMotif(focus) {
      try { history.replaceState({...history.state, nextMotif: {previous, focus}}, ''); } catch (_) {}
    }
    saveNextMotif(state.focus);

    if (previous.length) {
      trail.forEach((entry, index) => {
        const item = document.createElement('li');
        if (index === previous.length) {
          item.textContent = entry.title;
          item.setAttribute('aria-current', 'step');
        } else {
          const link = document.createElement('a');
          link.href = `${nextMotif.dataset.cardBase}${entry.id}/index.html#next-motif`;
          link.textContent = entry.title;
          link.dataset.nextCard = entry.id;
          link.dataset.trailIndex = String(index);
          item.append(link);
        }
        trailList.append(item);
      });
      trailNav.hidden = false;
    }
    const unvisited = choiceItems.filter(item => !visited.has(item.querySelector('[data-next-card]').dataset.nextCard));
    const shown = unvisited.slice(0, visible);
    if (!shown.some(item => item.dataset.work === '1')) {
      const work = unvisited.find(item => item.dataset.work === '1');
      if (work) shown[visible - 1] = work;
    }
    for (const item of choiceItems) {
      item.hidden = !shown.includes(item);
      if (!item.hidden) item.querySelector('button').hidden = false;
    }
    choices.hidden = shown.length === 0;
    nextMotif.querySelector('.next-motif-empty').hidden = shown.length > 0;
    nextMotif.querySelector('.next-motif-score-note').hidden = shown.length === 0;
    if (shown.length) setupMotifGraph(nextMotif, card, shown, visited);

    nextMotif.addEventListener('click', event => {
      const link = event.target.closest('a[data-next-card]');
      if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const trailIndex = link.dataset.trailIndex;
      const previous = trailIndex === undefined ? trail : trail.slice(0, Number(trailIndex));
      const control = trailIndex !== undefined ? 'trail' : link.closest('.next-motif-selection') ? 'selection' : 'list';
      saveNextMotif({id: link.dataset.nextCard, control});
      try {
        sessionStorage.setItem(pendingKey, JSON.stringify({source: location.pathname, target: link.pathname, previous}));
      } catch (_) {}
    });
    addEventListener('hashchange', () => {
      if (location.hash === '#next-motif') title.focus({preventScroll: true});
    });
    addEventListener('pageshow', event => {
      if (event.persisted || navigation?.type === 'back_forward') {
        const focus = history.state?.nextMotif?.focus;
        if (!focus) return;
        const matches = [...nextMotif.querySelectorAll('a[data-next-card]')].filter(item =>
          item.dataset.nextCard === focus.id && !item.closest('[hidden]'));
        const match = matches.find(item => item.closest(focus.control === 'selection' ? '.next-motif-selection'
          : focus.control === 'trail' ? '.next-motif-trail' : '.next-motif-choices'));
        requestAnimationFrame(() => (match || matches[0] || title).focus());
      } else if (location.hash === '#next-motif') {
        title.focus({preventScroll: true});
      }
    });
  }
  function setupMotifGraph(section, card, choiceItems, visited) {
    const graph = section.querySelector('.next-motif-graph');
    const nodes = graph.querySelector('.next-motif-nodes');
    const lines = graph.querySelector('svg');
    const selection = section.querySelector('.next-motif-selection');
    const selectionTitle = selection.querySelector('h3');
    const evidence = selection.querySelector('.next-motif-evidence');
    const definition = selection.querySelector('.next-motif-definition');
    const open = selection.querySelector('a');
    const expand = selection.querySelector('button');
    const secondGroup = section.querySelector('.next-motif-second');
    const secondTitle = secondGroup.querySelector('h3');
    const secondList = secondGroup.querySelector('ul');
    const cache = new Map();
    const first = choiceItems.map(item => ({
      id: item.querySelector('[data-next-card]').dataset.nextCard,
      title: item.querySelector('strong').firstChild.textContent.trim(),
      kind: item.dataset.kind,
      strength: Number(item.dataset.strength),
      wiki: item.dataset.wiki === '1',
      case_reason: item.dataset.case,
      label: item.querySelector('.next-motif-action').textContent,
      reason: item.querySelector('.next-motif-reason').textContent
    }));
    let active = null;
    let branch = null;
    let second = [];
    let available = [];
    const cardHref = id => `${section.dataset.cardBase}${id}/index.html#next-motif`;

    function fetchCard(id) {
      if (!cache.has(id)) {
        cache.set(id, fetch(`${section.dataset.graphBase}${id}.json`).then(async response => {
          if (!response.ok) throw new Error('Card unavailable');
          const cardData = await response.json();
          const data = cardData.next_motif;
          if (cardData.id !== id || data?.build !== section.dataset.build) throw new Error('Card revision changed');
          return data;
        }).catch(error => {
          cache.delete(id);
          throw error;
        }));
      }
      return cache.get(id);
    }

    function pick(button, edge) {
      button.dataset.motifPick = edge.id;
      button.setAttribute('aria-pressed', String(active?.id === edge.id));
      button.setAttribute('aria-label', `${edge.title} · ${edge.label} · 연결 우선순위 ${edge.strength}점`);
      button.addEventListener('click', () => select(edge));
    }

    function draw() {
      lines.replaceChildren();
      nodes.replaceChildren();
      const namespace = 'http://www.w3.org/2000/svg';
      const center = {x: second.length ? 15 : 25, y: 50};
      const firstX = second.length ? 49 : 75;
      const yAt = (index, count) => count === 1 ? 50 : 17 + index * 66 / (count - 1);
      const firstPoints = new Map(first.map((edge, index) => [edge.id, {x: firstX, y: yAt(index, first.length)}]));
      function drawLine(edge, from, x, y) {
        const line = document.createElementNS(namespace, 'line');
        for (const [key, value] of Object.entries({x1: from.x, y1: from.y, x2: x, y2: y})) line.setAttribute(key, value);
        line.dataset.kind = edge.kind;
        line.dataset.wiki = String(edge.wiki);
        line.style.strokeWidth = String(1 + edge.strength * 0.42);
        lines.append(line);
      }
      function drawNode(edge, x, y, from) {
        if (from) drawLine(edge, from, x, y);
        const node = document.createElement(from ? 'button' : 'span');
        node.className = 'next-motif-node';
        node.style.left = `${x}%`;
        node.style.top = `${y}%`;
        const label = document.createElement('span');
        label.textContent = edge.title;
        node.append(label);
        if (from) {
          node.type = 'button';
          pick(node, edge);
        }
        nodes.append(node);
      }
      drawNode(card, center.x, center.y);
      for (const edge of first) {
        const point = firstPoints.get(edge.id);
        drawNode(edge, point.x, point.y, center);
      }
      if (branch) second.forEach((child, index) => {
        const from = firstPoints.get(branch.id);
        const point = firstPoints.get(child.id);
        if (point) drawLine(child, from, point.x, point.y);
        else drawNode(child, 84, yAt(index, second.length), from);
      });
      secondList.replaceChildren();
      for (const edge of second) {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        const caseLabel = edge.case_reason ? ' · 작품 사례' : '';
        button.textContent = `${edge.title} · ${edge.label}${caseLabel} · ${edge.strength}점`;
        pick(button, edge);
        item.append(button);
        secondList.append(item);
      }
      secondTitle.textContent = branch ? `${branch.title}에서 이어지는 연결` : '';
      secondGroup.hidden = second.length === 0;
    }

    function updateExpand() {
      const expanded = branch?.id === active?.id && second.length > 0;
      expand.hidden = available.length === 0;
      expand.setAttribute('aria-expanded', String(expanded));
      expand.textContent = expanded ? '두 번째 연결 접기' : '두 번째 연결 펼치기';
    }

    async function select(edge) {
      active = edge;
      available = [];
      selectionTitle.textContent = edge.title;
      const alsoLinked = edge.wiki && !['wiki', 'backlink'].includes(edge.kind) ? ' · 본문 연결도 있음' : '';
      const caseReason = edge.case_reason ? ` 작품 사례 — ${edge.case_reason}` : '';
      evidence.textContent = `${edge.label} · 연결 우선순위 ${edge.strength}점${alsoLinked}. ${edge.reason}${caseReason}`;
      definition.textContent = '요약을 불러오는 중…';
      open.href = cardHref(edge.id);
      open.dataset.nextCard = edge.id;
      selection.hidden = false;
      for (const button of section.querySelectorAll('[data-motif-pick]')) {
        button.setAttribute('aria-pressed', String(edge.id === button.dataset.motifPick));
      }
      updateExpand();
      selectionTitle.focus();
      try {
        const data = await fetchCard(edge.id);
        if (active !== edge) return;
        definition.textContent = data.definition || '등록된 한 줄 정의가 없습니다.';
        if (first.includes(edge)) {
          const destinations = data.links.filter(item => !visited.has(item.id))
            .sort((left, right) => Number(right.wiki) - Number(left.wiki));
          available = destinations.slice(0, 2);
          if (!available.some(item => item.work)) {
            const work = destinations.find(item => item.work);
            if (work) available[1] = work;
          }
          available.sort((left, right) => right.strength - left.strength);
          updateExpand();
        }
      } catch (_) {
        if (active === edge) definition.textContent = '요약을 불러올 수 없습니다. 카드에서 내용을 확인할 수 있습니다.';
      }
    }

    expand.addEventListener('click', () => {
      const collapse = branch?.id === active.id && second.length > 0;
      branch = collapse ? null : active;
      second = collapse ? [] : available;
      draw();
      updateExpand();
    });
    choiceItems.forEach((item, index) => pick(item.querySelector('button'), first[index]));
    draw();
    graph.hidden = false;
    section.querySelector('.next-motif-graph-key').hidden = false;
  }
  const input = $('#card-search') || $('#tree-search');
  document.addEventListener('keydown', event => {
    if (event.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && input) {
      event.preventDefault(); input.focus();
    }
  });
  const catalog = $('#catalog-data');
  if (catalog) {
    $('#card-grid').setAttribute('aria-busy', 'true');
    const {chunkBase, pageSize} = JSON.parse(catalog.textContent);
    const search = $('#card-search'), facet = $('#facet-filter'), state = $('#state-filter'), sort = $('#sort');
    let current = 1, tagFilter = '';
    let cards = [], cardTitles = new Map(), ready = false, renderToken = 0;
    let visitContext = '', visitedPages = new Set();
    const chunkCache = new Map();
    window.MOTIF_CATALOG_CHUNKS = Object.create(null);
    function loadChunk(number) {
      if (!chunkCache.has(number)) chunkCache.set(number, new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `${chunkBase}${number}.js`;
        script.onload = () => {
          script.remove();
          const rows = window.MOTIF_CATALOG_CHUNKS[number];
          delete window.MOTIF_CATALOG_CHUNKS[number];
          if (rows) resolve(rows); else reject(new Error(`Missing catalog chunk ${number}`));
        };
        script.onerror = () => { script.remove(); reject(new Error(`Could not load catalog chunk ${number}`)); };
        document.head.append(script);
      }));
      return chunkCache.get(number);
    }
    const collator = new Intl.Collator('ko');
    const cardHTML = c => {
      const chips = (c.thumbnail_tags || []).map((label, index) => `<span class="thumb-chip ${index ? 'thumb-chip-applied' : 'thumb-chip-primary'}">${esc(label)}</span>`).join('');
      return `<div class="catalog-card"><a class="motif-card ${c.kind === 'work' ? 'work-card' : 'concept-card'}" data-card-id="${esc(c.id)}" data-row-version="${esc(c.row_version)}" href="${esc(c.entry_url || `cards/${c.id}/index.html`)}" style="--accent:${esc(c.accent)};--tab:${esc(c.tab)}"><div class="thumb-mark" aria-hidden="true"></div><h3 class="thumb-title">${esc(c.title)}</h3><div class="thumb-tags">${chips}</div></a>${cardActionsHTML(c.id, c.title)}</div>`;
    };
    function readURL() {
      const p = new URLSearchParams(location.search);
      search.value = p.get('q') || ''; facet.value = p.get('facet') || ''; state.value = p.get('state') || ''; tagFilter = p.get('tag') || '';
      document.querySelectorAll('.site-header nav a').forEach(a => a.removeAttribute('aria-current'));
      const active = document.querySelector(`.site-header nav a[data-menu="${state.value === 'unset' ? 'unset' : 'cards'}"]`);
      if (active) active.setAttribute('aria-current', 'page');
      sort.value = p.get('sort') === 'title' ? 'title' : 'newest'; current = Math.max(1, Number.parseInt(p.get('page'), 10) || 1);
    }
    function setURL(push = false) {
      const p = new URLSearchParams();
      if (search.value) p.set('q', search.value);
      if (facet.value) p.set('facet', facet.value);
      if (tagFilter) p.set('tag', tagFilter);
      if (state.value) p.set('state', state.value);
      if (sort.value === 'title') p.set('sort', sort.value);
      if (current > 1) p.set('page', current);
      const url = location.pathname + (p.size ? '?' + p : '');
      history[push ? 'pushState' : 'replaceState'](null, '', url);
    }
    function rememberPage() {
      const context = JSON.stringify([search.value, facet.value, tagFilter, state.value, sort.value]);
      if (context !== visitContext) {
        visitContext = context;
        visitedPages = new Set();
        try {
          const saved = JSON.parse(sessionStorage.getItem('motif-visited-pages') || 'null');
          if (saved?.context === context && Array.isArray(saved.pages)) visitedPages = new Set(saved.pages);
        } catch (_) {}
      }
      visitedPages.add(current);
      try { sessionStorage.setItem('motif-visited-pages', JSON.stringify({context, pages: [...visitedPages]})); } catch (_) {}
    }
    function paginationHTML(total) {
      const start = Math.floor((current - 1) / 10) * 10 + 1;
      const end = Math.min(total, start + 9);
      const numbers = Array.from({length: end - start + 1}, (_, index) => {
        const page = start + index;
        const state = page === current ? ' is-current' : visitedPages.has(page) ? ' is-visited' : '';
        return `<button type="button" class="page-number${state}" data-page="${page}" ${page === current ? 'aria-current="page"' : ''} aria-label="${page}페이지">${page}</button>`;
      }).join('');
      return `<button type="button" class="page-skip" data-page="${Math.max(1, start - 10)}" aria-label="이전 10페이지" ${start === 1 ? 'disabled' : ''}>‹</button>${numbers}<button type="button" class="page-skip" data-page="${Math.min(total, start + 10)}" aria-label="다음 10페이지" ${end === total ? 'disabled' : ''}>›</button>`;
    }
    async function render(updateURL = true, push = false) {
      if (!ready) return;
      const token = ++renderToken;
      const grid = $('#card-grid');
      grid.setAttribute('aria-busy', 'true');
      const q = norm(search.value);
      let matches = cards.filter(c => (!facet.value || c.facet_id === facet.value) && (!tagFilter || (c.browse_path || c.tag_path || []).includes(tagFilter)) && (state.value === 'defined' ? c.has_summary : state.value === 'unset' ? !c.has_summary : true) && (!q || norm([c.title, c.original, ...c.aliases].join(' ')).includes(q)));
      if (sort.value === 'newest') {
        matches = [...matches].sort((a, b) => b.updated_at.localeCompare(a.updated_at) || b.source_order - a.source_order);
      } else {
        matches = [...matches].sort((a, b) => collator.compare(a.title, b.title) || a.id.localeCompare(b.id));
      }
      const total = Math.max(1, Math.ceil(matches.length / pageSize));
      current = Math.min(current, total);
      if (updateURL) setURL(push);
      const pageCards = matches.slice((current - 1) * pageSize, current * pageSize);
      try {
        const chunks = await Promise.all([...new Set(pageCards.map(c => c.chunk))].map(loadChunk));
        if (token !== renderToken) return;
        const visibleById = new Map(chunks.flat().map(c => [c.id, c]));
        grid.innerHTML = pageCards.map(c => cardHTML(visibleById.get(c.id))).join('');
      } catch (error) {
        if (token !== renderToken) return;
        grid.innerHTML = '';
        $('#empty-state').hidden = false;
        $('#empty-state').textContent = '카드 목록을 불러오지 못했습니다. 페이지를 새로고침해 주세요.';
        console.error(error);
        grid.setAttribute('aria-busy', 'false');
        return;
      }
      $('#result-count').textContent = `${tagFilter ? (cardTitles.get(tagFilter) || tagFilter) : state.value === 'unset' ? '미설정 카드' : q || facet.value || state.value ? '검색 결과' : '전체'} ${matches.length.toLocaleString('ko')}장${matches.length ? ` · ${current} / ${total}` : ''}`;
      $('#empty-state').hidden = matches.length > 0;
      $('#empty-state').textContent = state.value === 'unset' && !q && !facet.value && !tagFilter
        ? '현재 설명을 기다리는 카드가 없습니다.'
        : '일치하는 카드가 없습니다. 다른 이름이나 분류로 찾아보세요.';
      if (matches.length) rememberPage();
      const pageMarkup = matches.length ? paginationHTML(total) : '';
      $('#pagination-top').innerHTML = pageMarkup;
      $('#pagination').innerHTML = pageMarkup;
      document.querySelectorAll('[data-facet-link]').forEach(a => {
        const selected = a.dataset.facetLink === facet.value;
        a.classList.toggle('selected', selected);
        if (selected) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
      grid.setAttribute('aria-busy', 'false');
    }
    let searchTimer = 0, lastTrackedSearch = '';
    function trackSearch() {
      clearTimeout(searchTimer);
      const term = search.value.trim();
      if (!term || term.length > 100 || /@|\d{3}[-. ]?\d{3,4}[-. ]?\d{4}/.test(term)) { lastTrackedSearch = ''; return; }
      searchTimer = setTimeout(() => {
        if (term !== lastTrackedSearch) {
          track('view_search_results', {search_term: term});
          lastTrackedSearch = term;
        }
      }, 800);
    }
    search.addEventListener('input', () => { current = 1; render(); trackSearch(); });
    [facet, state, sort].forEach(el => el.addEventListener('change', () => {
      if (el === facet) tagFilter = '';
      current = 1; render();
      track('catalog_filter', {filter_type: el.id, filter_value: el.value || 'all'});
    }));
    $('#catalog-form').addEventListener('submit', e => { e.preventDefault(); current = 1; render(); trackSearch(); });
    $('#card-grid').addEventListener('click', event => {
      const card = event.target.closest('a.motif-card[data-card-id]');
      if (card) track('select_content', {content_type: 'motif_card', item_id: card.dataset.cardId});
    });
    document.querySelectorAll('[data-facet-link]').forEach(a => a.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
      e.preventDefault(); facet.value = a.dataset.facetLink; tagFilter = ''; current = 1; render(true, true);
      track('catalog_filter', {filter_type: 'facet', filter_value: facet.value || 'all'});
    }));
    document.querySelectorAll('.pagination').forEach(nav => nav.addEventListener('click', e => {
      const button = e.target.closest('button[data-page]');
      if (!button || button.disabled) return;
      current = Number(button.dataset.page); render(true, true); $('#catalog-form').scrollIntoView({block:'start'});
      track('catalog_page', {page_number: current});
    }));
    addEventListener('popstate', () => { readURL(); render(false); });
    readURL();
    try {
      cards = window.MOTIF_CATALOG_INDEX.cards;
      cardTitles = new Map(cards.map(c => [c.id, c.title]));
      ready = true;
      render(false);
    } catch (error) {
      console.error(error);
      $('#card-grid').setAttribute('aria-busy', 'false');
      $('#empty-state').hidden = false;
      $('#empty-state').textContent = '카드 목록을 불러오지 못했습니다. 페이지를 새로고침해 주세요.';
    }
  }
  const treeInput = $('#tree-search');
  if (treeInput) {
    const facets = [...document.querySelectorAll('.facet-tree')];
    const groups = [...document.querySelectorAll('.tree-group')];
    for (const d of [...facets, ...groups]) d.dataset.initialOpen = d.open ? '1' : '0';
    function searchTree() {
      const q = norm(treeInput.value); let hits = 0;
      for (const f of facets) {
        const facetMatch = q && norm(f.querySelector(':scope > summary').textContent).includes(q);
        let facetVisible = !q || facetMatch;
        for (const g of f.querySelectorAll('.tree-group')) {
          const groupMatch = facetMatch || (q && norm(g.dataset.search || g.querySelector('summary').textContent).includes(q));
          let visible = !q || groupMatch;
          for (const leaf of g.querySelectorAll('.tree-leaf')) {
            const match = !q || groupMatch || norm(leaf.dataset.search).includes(q);
            leaf.hidden = !match; if (match) { visible = true; if (q) hits++; }
          }
          g.hidden = !visible; g.open = q ? visible : g.dataset.initialOpen === '1';
          if (visible) facetVisible = true;
        }
        f.hidden = !facetVisible; f.open = q ? facetVisible : f.dataset.initialOpen === '1';
      }
      $('#tree-search-result').textContent = q ? `${hits.toLocaleString('ko')}개 세부 키워드가 연결됩니다.` : '';
      const p = new URLSearchParams(); if (treeInput.value) p.set('q', treeInput.value);
      history.replaceState(null, '', location.pathname + (p.size ? '?' + p : '') + location.hash);
    }
    treeInput.value = new URLSearchParams(location.search).get('q') || '';
    treeInput.addEventListener('input', searchTree);
    if (treeInput.value) searchTree();
    function openHash() {
      const id = decodeURIComponent(location.hash.slice(1));
      const target = document.getElementById(id);
      if (target?.classList.contains('facet-tree')) { target.open = true; target.scrollIntoView({block:'start'}); }
    }
    addEventListener('hashchange', openHash); openHash();
  }
})();

