// ---- calculations ----
dash.calc('kpis', {
  inputs: ['daily'],
  title: 'Headline daily averages',
  description: 'Daily average of each account metric, 1 Nov to 17 Dec 2026 vs 15 Sep to 31 Oct (47 days each), and the change.',
  fn: (daily) => ['views', 'reach', 'follows', 'profile_visits', 'link_clicks', 'interactions'].map((metric) => {
    const avg = (from, to) => {
      const v = daily.filter((r) => r.date >= from && r.date <= to && r[metric] !== null && r[metric] !== '').map((r) => +r[metric]);
      return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
    };
    const cur = avg('2026-11-01', '2026-12-17'), prior = avg('2026-09-15', '2026-10-31');
    return { metric, cur, prior, change: prior ? (cur / prior - 1) * 100 : null };
  })
});

dash.calc('postrates', {
  inputs: ['posts'],
  title: 'Rates for each post',
  description: 'Sends, saves and follows per 1,000 accounts reached, and engagement rate, for each feed post.',
  fn: (posts) => posts.map((p) => {
    const reach = +p.reach;
    return {
      id: p.id,
      sh1k: reach ? (+p.shares / reach) * 1000 : null,
      sv1k: reach ? (+p.saves / reach) * 1000 : null,
      fo1k: reach ? (+p.follows / reach) * 1000 : null,
      er: reach ? ((+p.likes + +p.comments + +p.shares + +p.saves) / reach) * 100 : null
    };
  })
});

dash.calc('cuts', {
  inputs: ['posts'],
  title: 'Post performance by group',
  description: 'Median reach and per-1,000-reach rates by format, pillar, hashtag count, call to action, hook type and guest-led vs own voice, for 1 Nov to 9 Dec and the full year. Flagged posts are left out.',
  fn: (posts) => {
    const clean = posts.filter((p) => !p.flag);
    const windows = { focus: clean.filter((p) => p.date >= '2026-11-01'), year: clean };
    const dims = {
      format: (p) => p.format,
      pillar: (p) => p.pillar,
      hashtags: (p) => { const h = +p.hashtags; return h <= 3 ? '0–3 hashtags' : h <= 5 ? '4–5 hashtags' : h <= 8 ? '6–8 hashtags' : '9+ hashtags'; },
      cta: (p) => p.cta,
      hook: (p) => (p.hook_is_question === 'Yes' ? 'Opens with a question' : 'Opens with a statement'),
      guest: (p) => (p.guest_led === 'Yes' ? 'Celebrity or guest-led' : 'Our own voice')
    };
    const out = [];
    for (const [window, rows] of Object.entries(windows)) {
      for (const [dim, groupOf] of Object.entries(dims)) {
        for (const [group, g] of d3.groups(rows, groupOf)) {
          const total = (k) => d3.sum(g, (p) => +p[k]);
          const reach = total('reach');
          out.push({
            key: dim + '|' + window + '|' + group, dim, window, group, posts: g.length,
            med_reach: d3.median(g, (p) => +p.reach), reach,
            sh1k: (total('shares') / reach) * 1000, sv1k: (total('saves') / reach) * 1000,
            fo1k: (total('follows') / reach) * 1000, cm1k: (total('comments') / reach) * 1000,
            er: ((total('likes') + total('comments') + total('shares') + total('saves')) / reach) * 100
          });
        }
      }
    }
    return out;
  }
});

dash.calc('monthly', {
  inputs: ['daily', 'posts'],
  title: 'Monthly scorecard',
  description: 'Account views, follows, link clicks and interactions summed by month, with posts published and the median reach and rates of clean posts.',
  fn: (daily, posts) => d3.groups(daily.filter((r) => r.date >= '2026-01-01'), (r) => r.date.slice(0, 7)).map(([month, days]) => {
    const sum = (k) => d3.sum(days, (r) => (r[k] === null || r[k] === '' ? 0 : +r[k]));
    const all = posts.filter((p) => p.month === month);
    const clean = all.filter((p) => !p.flag);
    const reach = d3.sum(clean, (p) => +p.reach);
    const best = clean.slice().sort((a, b) => +b.reach - +a.reach)[0];
    return {
      month, label: d3.utcFormat('%b %Y')(d3.utcParse('%Y-%m')(month)) + (month === '2026-12' ? ' (1–17)' : ''),
      posts: all.length, reels: all.filter((p) => p.format === 'Reel').length,
      carousels: all.filter((p) => p.format === 'Carousel').length, images: all.filter((p) => p.format === 'Image').length,
      med_reach: clean.length ? d3.median(clean, (p) => +p.reach) : null,
      sh1k: reach ? (d3.sum(clean, (p) => +p.shares) / reach) * 1000 : null,
      sv1k: reach ? (d3.sum(clean, (p) => +p.saves) / reach) * 1000 : null,
      views: sum('views'), follows: sum('follows'), link_clicks: sum('link_clicks'), interactions: sum('interactions'),
      best_hook: best ? best.hook : null, best_reach: best ? +best.reach : null
    };
  })
});

dash.calc('facts', {
  inputs: ['posts', 'daily', 'stories', 'profile'],
  title: 'Key figures in the text',
  description: 'Counts, shares and rates quoted in sentences across the page.',
  fn: (posts, daily, stories, profile) => {
    const clean = posts.filter((p) => !p.flag);
    const focusAll = posts.filter((p) => p.date >= '2026-11-01');
    const focus = clean.filter((p) => p.date >= '2026-11-01');
    const sum = (rows, k) => d3.sum(rows, (r) => (r[k] === null || r[k] === '' ? 0 : +r[k]));
    const gf = focus.filter((p) => p.pillar.startsWith('Going First'));
    const games = focus.filter((p) => p.pillar === 'Games and prompts');
    const ranked = clean.slice().sort((a, b) => +b.reach - +a.reach);
    const top10 = ranked.slice(0, 10), rest = ranked.slice(10);
    const pv = (m) => +profile.find((r) => r.metric === m).value;
    const followers = pv('followers');
    const storyMedian = d3.median(stories, (s) => +s.reach);
    const days = daily.filter((r) => r.date >= '2026-11-01' && r.date <= '2026-12-17' && r.reach !== null && r.profile_visits !== null && r.follows !== null);
    return [
      ['focus_posts', focusAll.length],
      ['posts_per_day', focusAll.length / 47],
      ['gf_posts_focus', gf.length],
      ['gf_reach_share', (sum(gf, 'reach') / sum(focus, 'reach')) * 100],
      ['gf_follows_focus', sum(gf, 'follows')],
      ['game_comment_share', (sum(games, 'comments') / sum(focus, 'comments')) * 100],
      ['top20_gf', ranked.slice(0, 20).filter((p) => p.pillar.startsWith('Going First')).length],
      ['top10_fo1k', (sum(top10, 'follows') / sum(top10, 'reach')) * 1000],
      ['rest_fo1k', (sum(rest, 'follows') / sum(rest, 'reach')) * 1000],
      ['top10_sh1k', (sum(top10, 'shares') / sum(top10, 'reach')) * 1000],
      ['rest_sh1k', (sum(rest, 'shares') / sum(rest, 'reach')) * 1000],
      ['story_n', stories.length],
      ['story_median', storyMedian],
      ['story_pct', (storyMedian / followers) * 100],
      ['story_replies', sum(stories, 'replies')],
      ['story_link_clicks', sum(stories, 'link_clicks')],
      ['visits_per_1k', (sum(days, 'profile_visits') / sum(days, 'reach')) * 1000],
      ['follows_per_1k_acct', (sum(days, 'follows') / sum(days, 'reach')) * 1000],
      ['ytd_posts', posts.filter((p) => p.date >= '2026-01-01').length],
      ['ytd_posts_per_week', posts.filter((p) => p.date >= '2026-01-01').length / (351 / 7)],
      ['ytd_med_reach', d3.median(clean.filter((p) => p.date >= '2026-01-01'), (p) => +p.reach)],
      ['follows_ytd', sum(daily.filter((r) => r.date >= '2026-01-01'), 'follows')],
      ['follows_recent', sum(daily.filter((r) => r.date >= '2026-11-01'), 'follows')],
      ['net_ytd', sum(daily.filter((r) => r.date >= '2026-01-01'), 'follows') - pv('unfollows_ytd')],
      ['net_recent', sum(daily.filter((r) => r.date >= '2026-11-01'), 'follows') - pv('unfollows_recent')],
      ['unfollow_rate_ytd', (pv('unfollows_ytd') / sum(daily.filter((r) => r.date >= '2026-01-01'), 'follows')) * 100],
      ['unfollow_rate_recent', (pv('unfollows_recent') / sum(daily.filter((r) => r.date >= '2026-11-01'), 'follows')) * 100]
    ].map(([key, value]) => ({ key, value }));
  }
});

dash.calc('ytd', {
  inputs: ['daily'],
  title: 'Year to date',
  description: 'Totals and daily averages for 1 Jan to 17 Dec 2026, and the daily average since 1 Jul compared with 1 Jan to 30 Jun.',
  fn: (daily) => ['views', 'reach', 'profile_visits', 'follows', 'link_clicks', 'interactions'].map((metric) => {
    const vals = (from, to) => daily.filter((r) => r.date >= from && r.date <= to && r[metric] !== null && r[metric] !== '').map((r) => +r[metric]);
    const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
    const all = vals('2026-01-01', '2026-12-17'), h1 = mean(vals('2026-01-01', '2026-06-30')), h2 = mean(vals('2026-07-01', '2026-12-17'));
    return { metric, total: all.reduce((a, b) => a + b, 0), avg: mean(all), days: all.length, h1_avg: h1, h2_avg: h2, change: h1 ? (h2 / h1 - 1) * 100 : null };
  })
});
