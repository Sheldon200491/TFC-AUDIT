// ---- inline values ----
dash.draw('v', (el) => {
  const r = dash.data(el.dataset.source);
  if (r.status !== 'ok' || !Array.isArray(r.data)) { el.textContent = '—'; el.style.color = ''; return; }
  const row = TFC.find(r.data, el.dataset.where);
  const val = row ? row[el.dataset.field] : null;
  el.textContent = TFC.fmt(val, el.dataset.fmt);
  if (el.dataset.tone && val !== null && val !== undefined && val !== '') {
    const n = +val;
    el.style.color = Math.abs(n) < 2 ? 'var(--color-fg-muted)' : (el.dataset.tone === 'up' ? n > 0 : n < 0) ? 'var(--color-ok)' : 'var(--color-bad)';
  }
});

// ---- daily trend ----
dash.draw('trend', (el) => {
  const d = dash.data('daily'), p = dash.data('posts');
  if (d.status !== 'ok') { TFC.msg(el, d.status, 'Daily data'); return; }
  const m = TFC.state.trendMetric;
  const parse = d3.utcParse('%Y-%m-%d');
  const full = TFC.state.trendRange === 'year', from = full ? '2026-01-01' : '2026-11-01';
  const rows = d.data.filter((r) => r.date >= from && r.date <= '2026-12-17' && r[m] !== null && r[m] !== '').map((r) => ({ date: parse(r.date), v: +r[m], raw: r }));
  rows.forEach((r, i) => { r.avg = d3.mean(rows.slice(Math.max(0, i - 6), i + 1), (q) => q.v); });
  const posts = p.status === 'ok' ? p.data.filter((r) => r.date >= from).map((r) => ({ ...r, d: parse(r.date), reach: +r.reach })) : [];
  el.replaceChildren();
  const W = Math.max(300, el.clientWidth), H = 320, M = { t: 16, r: 18, b: 106, l: 54 };
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Daily ' + m.replace('_', ' ') + (full ? ' from 1 Jan' : ' from 1 Nov') + ' to 17 Dec 2026, with feed posts marked by reach');
  const x = d3.scaleUtc().domain([parse(from), parse('2026-12-17')]).range([M.l, W - M.r]);
  const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.v) || 1]).nice().range([H - M.b, M.t]);
  svg.append('g').attr('class', 'tfc-gridl').attr('transform', `translate(${M.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - M.l - M.r)).tickFormat('')).call((g) => g.select('.domain').remove());
  svg.append('g').attr('transform', `translate(${M.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => TFC.fmt(v, 'k'))).call((g) => g.select('.domain').remove());
  svg.append('g').attr('transform', `translate(0,${H - M.b})`).call(d3.axisBottom(x).ticks(full ? d3.utcMonth.every(W < 520 ? 3 : 1) : (W < 520 ? 4 : 8)).tickFormat(d3.utcFormat(full ? '%b' : '%-d %b')));
  if (full) {
    svg.append('path').datum(rows).attr('fill', 'none').style('stroke', TFC.C[2]).attr('stroke-width', 1).attr('d', d3.line().x((r) => x(r.date)).y((r) => y(r.v)));
    svg.append('path').datum(rows).attr('fill', 'none').style('stroke', TFC.C[0]).attr('stroke-width', 2.4).attr('d', d3.line().x((r) => x(r.date)).y((r) => y(r.avg)));
  } else {
    svg.append('path').datum(rows).attr('fill', 'none').style('stroke', TFC.C[0]).attr('stroke-width', 2).attr('d', d3.line().x((r) => x(r.date)).y((r) => y(r.v)));
  }
  const tip = TFC.tip(el);
  if (!full) svg.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (r) => x(r.date)).attr('cy', (r) => y(r.v)).attr('r', 3.5).style('fill', TFC.C[0]).style('pointer-events', 'none');
  // hover anywhere on the chart: crosshair plus every number for that day
  const names = [['views', 'Views'], ['reach', 'Accounts reached'], ['follows', 'New follows'], ['profile_visits', 'Profile visits'], ['interactions', 'Interactions'], ['link_clicks', 'Link clicks']];
  const postsByDay = d3.group(posts, (q) => q.date);
  const focus = svg.append('g').style('display', 'none').style('pointer-events', 'none');
  const fline = focus.append('line').attr('y1', M.t).attr('y2', H - M.b).style('stroke', 'var(--cds-chart-reference)').attr('stroke-dasharray', '3 3');
  const fdot = focus.append('circle').attr('r', 5).style('fill', TFC.C[0]).style('stroke', '#fff').attr('stroke-width', 2);
  const fval = focus.append('text').attr('class', 'tfc-vlab').attr('text-anchor', 'middle').style('font-weight', 600);
  const near = d3.bisector((r) => r.date).center;
  svg.append('rect').attr('x', M.l).attr('y', M.t).attr('width', W - M.l - M.r).attr('height', H - M.b - M.t).style('fill', 'transparent').style('cursor', 'crosshair')
    .on('pointermove', (ev) => {
      const r = rows[near(rows, x.invert(d3.pointer(ev)[0]))];
      if (!r) return;
      const cx = x(r.date), cy = y(r.v);
      focus.style('display', null);
      fline.attr('x1', cx).attr('x2', cx);
      fdot.attr('cx', cx).attr('cy', cy);
      fval.attr('x', cx).attr('y', Math.max(M.t + 10, cy - 10)).text(TFC.fmt(r.v, 'int'));
      const lines = [d3.utcFormat('%a %-d %b %Y')(r.date)];
      names.forEach(([k, label]) => { const val = r.raw[k]; if (val !== null && val !== undefined && val !== '') lines.push((k === m ? '▸ ' : '') + label + ': ' + TFC.fmt(val, 'int')); });
      lines.push('7-day average (' + names.find((n) => n[0] === m)[1].toLowerCase() + '): ' + TFC.fmt(r.avg, 'int'));
      (postsByDay.get(r.raw.date) || []).forEach((q) => lines.push('Posted: ' + Array.from(q.hook).slice(0, 48).join('') + '… (' + q.format + ', ' + TFC.fmt(q.reach, 'int') + ' reached)'));
      tip.show(ev, lines);
    })
    .on('pointerleave', () => { focus.style('display', 'none'); tip.hide(); });
  // post markers
  const py = H - M.b + 66;
  const rr = d3.scaleSqrt().domain([0, d3.max(posts, (q) => q.reach) || 1]).range([2, 12]);
  svg.append('line').attr('x1', M.l).attr('x2', W - M.r).attr('y1', py).attr('y2', py).style('stroke', 'var(--cds-chart-grid)');
  svg.append('g').selectAll('circle').data(posts).join('circle').attr('cx', (q) => x(q.d)).attr('cy', py).attr('r', (q) => rr(q.reach))
    .style('fill', TFC.C[1]).style('fill-opacity', 0.55).style('stroke', TFC.C[1])
    .style('cursor', 'pointer')
    .on('pointermove', (ev, q) => tip.show(ev, [Array.from(q.hook).slice(0, 80).join(''), q.date + ' · ' + q.format + ' · ' + q.pillar, 'Reached: ' + TFC.fmt(q.reach, 'int') + ' · Views: ' + TFC.fmt(q.views, 'int'), 'Likes: ' + TFC.fmt(q.likes, 'int') + ' · Comments: ' + TFC.fmt(q.comments, 'int'), 'Sends: ' + TFC.fmt(q.shares, 'int') + ' · Saves: ' + TFC.fmt(q.saves, 'int') + ' · Follows: ' + TFC.fmt(q.follows, 'int')])).on('pointerleave', () => tip.hide());
  const big = posts.filter((q) => !q.flag).sort((a, b) => b.reach - a.reach).slice(0, W < 520 ? 1 : full ? 4 : 3).sort((a, b) => a.d - b.d);
  svg.append('g').selectAll('text').data(big).join('text').attr('x', (q) => x(q.d)).attr('y', (q, i) => py - 14 - (i % 2) * 12).attr('text-anchor', (q) => (x(q.d) > W - 90 ? 'end' : x(q.d) < M.l + 60 ? 'start' : 'middle'))
    .text((q) => TFC.shortPillar(q.pillar).replace('Going First', 'GF') + ' · ' + TFC.fmt(q.reach, 'k'));
  svg.append('text').attr('x', M.l).attr('y', H - 4).text('Feed posts, sized by reach');
});

// ---- monthly bars ----
dash.draw('mbar', (el) => {
  const r = dash.data('monthly');
  if (r.status !== 'ok' || !Array.isArray(r.data)) { TFC.msg(el, r.status, 'Monthly data'); return; }
  const f = el.dataset.field;
  const rows = r.data.filter((d) => d[f] !== null);
  el.replaceChildren();
  const W = Math.max(240, el.clientWidth), H = 200, M = { t: 18, r: 6, b: 22, l: 6 };
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', f.replace('_', ' ') + ' by month, January to December 2026');
  const x = d3.scaleBand().domain(rows.map((d) => d.month)).range([M.l, W - M.r]).padding(0.18);
  const y = d3.scaleLinear().domain([0, d3.max(rows, (d) => +d[f]) || 1]).range([H - M.b, M.t]);
  const tip = TFC.tip(el);
  svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.month)).attr('width', x.bandwidth()).attr('y', (d) => y(+d[f])).attr('height', (d) => H - M.b - y(+d[f]))
    .style('fill', (d) => (d.month === '2026-12' ? 'var(--cds-chart-muted)' : TFC.C[0])).attr('rx', 2).style('pointer-events', 'none');
  const label = { views: 'Account views', follows: 'New follows', med_reach: 'Median reach per post' }[f] || f;
  svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.month) - (x.step() - x.bandwidth()) / 2).attr('width', x.step()).attr('y', M.t).attr('height', H - M.b - M.t).style('fill', 'transparent').style('cursor', 'pointer')
    .on('pointerenter', function () { d3.select(this).style('fill', 'rgba(46, 107, 85, .08)'); })
    .on('pointermove', (ev, d) => tip.show(ev, [d.label, '▸ ' + label + ': ' + TFC.fmt(d[f], 'int'), ...(f === 'views' ? [] : ['Account views: ' + TFC.fmt(d.views, 'int')]), ...(f === 'follows' ? [] : ['New follows: ' + TFC.fmt(d.follows, 'int')]), 'Interactions: ' + TFC.fmt(d.interactions, 'int'), 'Link clicks: ' + TFC.fmt(d.link_clicks, 'int'), 'Feed posts: ' + d.posts + ' (' + d.reels + ' reels, ' + d.carousels + ' carousels, ' + d.images + ' images)', ...(f === 'med_reach' ? [] : ['Median reach per post: ' + TFC.fmt(d.med_reach, 'int')]), 'Sends / saves per 1k: ' + TFC.fmt(d.sh1k, 'dec1') + ' / ' + TFC.fmt(d.sv1k, 'dec1')]))
    .on('pointerleave', function () { d3.select(this).style('fill', 'transparent'); tip.hide(); });
  svg.append('g').selectAll('text').data(rows).join('text').attr('x', (d) => x(d.month) + x.bandwidth() / 2).attr('y', H - 6).attr('text-anchor', 'middle').text((d) => TFC.monthLabel(d.month).slice(0, W < 360 ? 1 : 3));
  if (x.bandwidth() > 26) svg.append('g').selectAll('text').data(rows).join('text').attr('class', 'tfc-vlab').attr('x', (d) => x(d.month) + x.bandwidth() / 2).attr('y', (d) => y(+d[f]) - 4).attr('text-anchor', 'middle').style('font-size', '10px').text((d) => TFC.fmt(d[f], 'k'));
});

dash.draw('mtable', (tb) => {
  const r = dash.data('monthly');
  tb.replaceChildren();
  if (r.status !== 'ok' || !Array.isArray(r.data)) { const tr = tb.insertRow(); const td = tr.insertCell(); td.colSpan = 11; td.className = 'tfc-l'; td.textContent = r.status === 'error' ? 'Monthly data failed to load.' : '—'; return; }
  r.data.forEach((d) => {
    const tr = tb.insertRow(); tr.dataset.key = encodeURIComponent(d.month);
    const cells = [[d.label, null, 'tfc-l'], [d.posts, 'int'], [d.reels, 'int'], [d.carousels, 'int'], [d.images, 'int'], [d.med_reach, 'int'], [d.sh1k, 'dec1'], [d.sv1k, 'dec1'], [d.views, 'int'], [d.follows, 'int'], [d.best_hook ? Array.from(d.best_hook).slice(0, 60).join('') + (Array.from(d.best_hook).length > 60 ? '…' : '') : 'n/a', null, 'tfc-l']];
    cells.forEach(([v, f, c]) => { const td = tr.insertCell(); if (c) td.className = c; td.textContent = f ? TFC.fmt(v, f) : v; });
  });
});

// ---- group tables ----
dash.draw('cuttable', (tb) => {
  const r = dash.data('cuts');
  tb.replaceChildren();
  if (r.status !== 'ok' || !Array.isArray(r.data)) { const tr = tb.insertRow(); const td = tr.insertCell(); td.colSpan = 9; td.className = 'tfc-l'; td.textContent = r.status === 'error' ? 'Post data failed to load.' : '—'; return; }
  const rows = r.data.filter((d) => d.dim === tb.dataset.dim && d.window === TFC.state.cutWindow).sort((a, b) => b.med_reach - a.med_reach);
  const cols = [['group', null], ['posts', 'int'], ['med_reach', 'int'], ['reach', 'int'], ['sh1k', 'dec1'], ['sv1k', 'dec1'], ['fo1k', 'dec2'], ['cm1k', 'dec1'], ['er', 'pct1']];
  const best = {};
  cols.slice(2).forEach(([c]) => { best[c] = d3.max(rows.filter((d) => d.posts >= 3), (d) => d[c]); });
  rows.forEach((d) => {
    const tr = tb.insertRow(); tr.dataset.key = encodeURIComponent(d.key);
    cols.forEach(([c, f]) => {
      const td = tr.insertCell();
      if (!f) { td.className = 'tfc-l'; td.textContent = d[c]; return; }
      td.textContent = TFC.fmt(d[c], f);
      if (best[c] !== undefined && d[c] === best[c] && d.posts >= 3) td.className = 'tfc-best';
    });
  });
});

// ---- scatter ----
dash.draw('scatter', (el) => {
  const p = dash.data('posts'), q = dash.data('postrates');
  if (p.status !== 'ok' || q.status !== 'ok' || !Array.isArray(q.data)) { TFC.msg(el, p.status === 'error' || q.status === 'error' ? 'error' : 'loading', 'Post data'); return; }
  const rate = new Map(q.data.map((r) => [r.id, r]));
  const fmts = ['Reel', 'Carousel', 'Image'];
  const rows = p.data.filter((r) => (TFC.state.cutWindow === 'year' || r.date >= '2026-11-01') && !r.flag).map((r) => ({ ...r, reach: +r.reach, sh: rate.get(r.id) ? rate.get(r.id).sh1k : 0 }));
  el.replaceChildren();
  const W = Math.max(300, el.clientWidth), H = 340, M = { t: 14, r: 20, b: 40, l: 44 };
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Scatter of reach against sends per 1,000 reached for posts since 1 Nov');
  const x = d3.scaleLog().domain([d3.min(rows, (r) => r.reach) * 0.85, d3.max(rows, (r) => r.reach) * 1.15]).range([M.l, W - M.r]);
  const y = d3.scaleLinear().domain([0, (d3.max(rows, (r) => r.sh) || 1) * 1.1]).nice().range([H - M.b, M.t]);
  svg.append('g').attr('class', 'tfc-gridl').attr('transform', `translate(${M.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - M.l - M.r)).tickFormat('')).call((g) => g.select('.domain').remove());
  svg.append('g').attr('transform', `translate(${M.l},0)`).call(d3.axisLeft(y).ticks(5)).call((g) => g.select('.domain').remove());
  svg.append('g').attr('transform', `translate(0,${H - M.b})`).call(d3.axisBottom(x).tickValues([500, 1000, 2000, 5000, 10000, 50000].filter((v) => v >= x.domain()[0] && v <= x.domain()[1])).tickFormat((v) => TFC.fmt(v, 'k')));
  svg.append('text').attr('x', W - M.r).attr('y', H - 6).attr('text-anchor', 'end').text('Accounts reached →');
  svg.append('text').attr('x', M.l).attr('y', M.t - 2).text('Sends per 1k');
  const tip = TFC.tip(el);
  svg.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (r) => x(r.reach)).attr('cy', (r) => y(r.sh)).attr('r', 6)
    .style('fill', (r) => TFC.C[Math.max(0, fmts.indexOf(r.format))]).style('fill-opacity', 0.8)
    .style('cursor', 'pointer')
    .on('pointermove', (ev, r) => tip.show(ev, [Array.from(r.hook).slice(0, 80).join(''), r.date + ' · ' + r.format + ' · ' + r.pillar, 'Reached: ' + TFC.fmt(r.reach, 'int') + ' · Views: ' + TFC.fmt(r.views, 'int'), 'Likes: ' + TFC.fmt(r.likes, 'int') + ' · Comments: ' + TFC.fmt(r.comments, 'int'), 'Sends: ' + TFC.fmt(r.shares, 'int') + ' (' + TFC.fmt(r.sh, 'dec1') + ' per 1k) · Saves: ' + TFC.fmt(r.saves, 'int'), 'Follows: ' + TFC.fmt(r.follows, 'int')])).on('pointerleave', () => tip.hide());
  const lab = new Set([...rows.slice().sort((a, b) => b.reach - a.reach).slice(0, 1), ...rows.slice().sort((a, b) => b.sh - a.sh).slice(0, W < 520 ? 1 : 2)]);
  svg.append('g').selectAll('text').data([...lab]).join('text').attr('x', (r) => x(r.reach) + (x(r.reach) > W - 140 ? -9 : 9)).attr('y', (r) => y(r.sh) + 4)
    .attr('text-anchor', (r) => (x(r.reach) > W - 140 ? 'end' : 'start')).text((r) => r.hook.replace(/^[^A-Za-z“"]+/, '').slice(0, 26) + '…');
});

// ---- horizontal bars for caption features ----
dash.draw('hbar', (el) => {
  const r = dash.data('cuts');
  if (r.status !== 'ok' || !Array.isArray(r.data)) { TFC.msg(el, r.status, 'Post data'); return; }
  const met = el.dataset.metric, rows = r.data.filter((d) => d.dim === el.dataset.dim && d.window === 'year').sort((a, b) => b[met] - a[met]);
  const fm = met === 'med_reach' ? 'int' : met === 'er' ? 'pct1' : met === 'fo1k' ? 'dec2' : 'dec1';
  el.replaceChildren();
  const W = Math.max(260, el.clientWidth), bh = 26, M = { t: 4, r: 56, b: 4, l: Math.min(190, W * 0.45) };
  const H = M.t + M.b + rows.length * bh;
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', met + ' by ' + el.dataset.dim + ', full year');
  const x = d3.scaleLinear().domain([0, d3.max(rows, (d) => d[met]) || 1]).range([M.l, W - M.r]);
  const y = d3.scaleBand().domain(rows.map((d) => d.group)).range([M.t, H - M.b]).padding(0.25);
  svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', M.l).attr('y', (d) => y(d.group)).attr('height', y.bandwidth()).attr('width', (d) => x(d[met]) - M.l).attr('rx', 2).style('fill', (d, i) => (i === 0 ? TFC.C[0] : 'var(--cds-chart-muted)'));
  svg.append('g').selectAll('text').data(rows).join('text').attr('x', M.l - 6).attr('y', (d) => y(d.group) + y.bandwidth() / 2 + 4).attr('text-anchor', 'end').text((d) => d.group + ' (' + d.posts + ')');
  svg.append('g').selectAll('text').data(rows).join('text').attr('class', 'tfc-vlab').attr('x', (d) => x(d[met]) + 5).attr('y', (d) => y(d.group) + y.bandwidth() / 2 + 4).text((d) => TFC.fmt(d[met], fm));
});

// ---- stories ----
dash.draw('stories', (el) => {
  const s = dash.data('stories'), f = dash.data('facts');
  if (s.status !== 'ok') { TFC.msg(el, s.status, 'Story data'); return; }
  const rows = s.data.map((r, i) => ({ ...r, i, reach: Math.max(1, +r.reach) })).sort((a, b) => (a.date < b.date ? -1 : 1));
  const med = f.status === 'ok' && Array.isArray(f.data) ? +(TFC.find(f.data, 'key=story_median') || {}).value : null;
  el.replaceChildren();
  const W = Math.max(300, el.clientWidth), H = 260, M = { t: 12, r: 12, b: 28, l: 48 };
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Reach of each story from 1 Jan to 17 Dec on a log scale, with the median marked');
  const x = d3.scaleBand().domain(rows.map((r) => r.id)).range([M.l, W - M.r]).padding(0.3);
  const y = d3.scaleLog().domain([30, d3.max(rows, (r) => r.reach) * 1.2]).range([H - M.b, M.t]).clamp(true);
  svg.append('g').attr('transform', `translate(${M.l},0)`).call(d3.axisLeft(y).tickValues([30, 100, 300, 1000, 3000, 10000]).tickFormat((v) => TFC.fmt(v, 'k'))).call((g) => g.select('.domain').remove());
  const tip = TFC.tip(el);
  svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (r) => x(r.id)).attr('width', x.bandwidth()).attr('y', (r) => y(r.reach)).attr('height', (r) => H - M.b - y(r.reach)).attr('rx', 1)
    .style('fill', (r) => (med && r.reach > med * 5 ? TFC.C[1] : TFC.C[0])).style('pointer-events', 'none');
  svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (r) => x(r.id) - (x.step() - x.bandwidth()) / 2).attr('width', x.step()).attr('y', M.t).attr('height', H - M.b - M.t).style('fill', 'transparent').style('cursor', 'pointer')
    .on('pointerenter', function () { d3.select(this).style('fill', 'rgba(46, 107, 85, .08)'); })
    .on('pointermove', (ev, r) => tip.show(ev, [r.date + ' · ' + r.caption, 'Views: ' + TFC.fmt(r.views, 'int'), 'Reached: ' + TFC.fmt(r.reach, 'int'), 'Profile visits: ' + TFC.fmt(r.profile_visits, 'int'), 'Replies: ' + TFC.fmt(r.replies, 'int') + ' · Sends: ' + TFC.fmt(r.shares, 'int'), 'Sticker taps: ' + TFC.fmt(r.sticker_taps, 'int') + ' · Link clicks: ' + TFC.fmt(r.link_clicks, 'int')]))
    .on('pointerleave', function () { d3.select(this).style('fill', 'transparent'); tip.hide(); });
  if (med) {
    svg.append('line').attr('x1', M.l).attr('x2', W - M.r).attr('y1', y(med)).attr('y2', y(med)).style('stroke', 'var(--cds-chart-reference)').attr('stroke-dasharray', '4 3');
    svg.append('text').attr('x', W - M.r).attr('y', y(med) - 4).attr('text-anchor', 'end').text('Median ' + TFC.fmt(med, 'int'));
  }
  const first = rows[0], last = rows[rows.length - 1];
  if (first && last) {
    svg.append('text').attr('x', M.l).attr('y', H - 8).text(first.date);
    svg.append('text').attr('x', W - M.r).attr('y', H - 8).attr('text-anchor', 'end').text(last.date);
  }
});

// ---- audience ----
dash.draw('aud', (el) => {
  const r = dash.data('audience');
  if (r.status !== 'ok') { TFC.msg(el, r.status, 'Audience data'); return; }
  const rows = r.data.filter((d) => d.audience === el.dataset.aud);
  const ages = [...new Set(rows.map((d) => d.age))];
  const get = (a, g) => +((rows.find((d) => d.age === a && d.gender === g) || {}).pct || 0);
  el.replaceChildren();
  const W = Math.max(260, el.clientWidth), bh = 24, M = { t: 4, r: 40, b: 4, l: 40 };
  const H = M.t + M.b + ages.length * bh, mid = M.l + (W - M.l - M.r) / 2;
  const mx = d3.max(rows, (d) => +d.pct) || 1;
  const x = d3.scaleLinear().domain([0, mx]).range([0, (W - M.l - M.r) / 2 - 40]);
  const y = d3.scaleBand().domain(ages).range([M.t, H - M.b]).padding(0.2);
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', el.dataset.aud + ': share by age, women left and men right');
  ages.forEach((a) => {
    const w = get(a, 'Women'), m = get(a, 'Men');
    svg.append('rect').attr('x', mid - x(w)).attr('y', y(a)).attr('width', x(w)).attr('height', y.bandwidth()).attr('rx', 2).style('fill', TFC.C[0]);
    svg.append('rect').attr('x', mid).attr('y', y(a)).attr('width', x(m)).attr('height', y.bandwidth()).attr('rx', 2).style('fill', TFC.C[1]);
    svg.append('text').attr('class', 'tfc-vlab').attr('x', mid - x(w) - 4).attr('y', y(a) + y.bandwidth() / 2 + 4).attr('text-anchor', 'end').text(TFC.fmt(w, 'pct1'));
    svg.append('text').attr('class', 'tfc-vlab').attr('x', mid + x(m) + 4).attr('y', y(a) + y.bandwidth() / 2 + 4).text(TFC.fmt(m, 'pct1'));
    svg.append('text').attr('x', 2).attr('y', y(a) + y.bandwidth() / 2 + 4).text(a);
  });
});

dash.draw('cities', (el) => {
  const r = dash.data('cities');
  if (r.status !== 'ok') { TFC.msg(el, r.status, 'City data'); return; }
  const rows = r.data.filter((d) => d.audience === el.dataset.aud).map((d) => ({ ...d, pct: +d.pct })).sort((a, b) => b.pct - a.pct).slice(0, 6);
  el.replaceChildren();
  const W = Math.max(240, el.clientWidth), bh = 22, M = { t: 18, r: 44, b: 2, l: 86 };
  const H = M.t + M.b + rows.length * bh;
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Top cities for ' + el.dataset.aud);
  svg.append('text').attr('x', 0).attr('y', 12).text('Top cities, % of audience');
  const x = d3.scaleLinear().domain([0, d3.max(rows, (d) => d.pct) || 1]).range([M.l, W - M.r]);
  const y = d3.scaleBand().domain(rows.map((d) => d.city)).range([M.t, H - M.b]).padding(0.25);
  svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', M.l).attr('y', (d) => y(d.city)).attr('height', y.bandwidth()).attr('width', (d) => x(d.pct) - M.l).attr('rx', 2).style('fill', 'var(--cds-chart-muted)');
  svg.append('g').selectAll('text').data(rows).join('text').attr('x', M.l - 6).attr('y', (d) => y(d.city) + y.bandwidth() / 2 + 4).attr('text-anchor', 'end').text((d) => d.city);
  svg.append('g').selectAll('text').data(rows).join('text').attr('class', 'tfc-vlab').attr('x', (d) => x(d.pct) + 4).attr('y', (d) => y(d.city) + y.bandwidth() / 2 + 4).text((d) => TFC.fmt(d.pct, 'pct1'));
});

// ---- post table ----
dash.draw('ptable', (tb) => {
  const p = dash.data('posts'), q = dash.data('postrates');
  tb.replaceChildren();
  if (p.status !== 'ok') { const tr = tb.insertRow(); const td = tr.insertCell(); td.colSpan = 14; td.className = 'tfc-l'; td.textContent = p.status === 'error' ? 'Post data failed to load.' : '—'; return; }
  const rate = new Map(q.status === 'ok' && Array.isArray(q.data) ? q.data.map((r) => [r.id, r]) : []);
  const st = TFC.state, key = st.ptSort, dir = st.ptOrder === 'asc' ? 1 : -1;
  let rows = p.data.map((r) => ({ ...r, ...(rate.get(r.id) || {}) }));
  if (st.ptWindow === 'focus') rows = rows.filter((r) => r.date >= '2026-11-01');
  const val = (r) => (r[key] === null || r[key] === undefined || r[key] === '' ? (dir === 1 ? Infinity : -Infinity) : +r[key]);
  rows.sort((a, b) => dir * (val(a) - val(b)));
  if (st.ptWindow === 'year') rows = rows.filter((r) => !r.flag).slice(0, 25);
  rows.forEach((r) => {
    const tr = tb.insertRow(); tr.dataset.key = encodeURIComponent(r.id);
    const add = (text, cls) => { const td = tr.insertCell(); if (cls) td.className = cls; td.textContent = text; return td; };
    add(r.date, 'tfc-l'); add(r.format, 'tfc-l'); add(TFC.shortPillar(r.pillar), 'tfc-l');
    const td = tr.insertCell(); td.className = 'tfc-hook';
    const link = /^https?:\/\//.test(r.permalink || '') ? document.createElement('a') : document.createElement('span');
    if (link.tagName === 'A') { link.href = r.permalink; link.target = '_blank'; link.rel = 'noopener'; }
    link.textContent = r.hook; td.appendChild(link);
    if (r.flag) { const f = document.createElement('span'); f.className = 'tfc-flag'; f.textContent = r.flag; td.appendChild(f); }
    ['reach', 'likes', 'comments', 'shares', 'saves', 'follows', 'hashtags'].forEach((c) => add(TFC.fmt(r[c], 'int')));
    add(TFC.fmt(r.sh1k, 'dec1')); add(TFC.fmt(r.sv1k, 'dec1')); add(TFC.fmt(r.er, 'pct1'));
  });
});
