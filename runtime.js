// Small runtime: serves the embedded data, runs calculations and redraws charts on resize.
(function () {
  var raw = window.TFC_DATA || {}, calcDefs = {}, cache = {}, draws = {}, order = [];
  function ok(data) { return { status: 'ok', data: data, columns: data && data.length ? Object.keys(data[0]) : [] }; }
  window.dash = {
    colors: ['#2E6B55', '#A74A42', '#8FB09C', '#C9955A'],
    calc: function (id, def) { calcDefs[id] = def; },
    data: function (id) {
      if (raw[id]) return ok(raw[id]);
      var def = calcDefs[id];
      if (!def) return { status: 'missing', data: [] };
      if (!(id in cache)) {
        try { cache[id] = def.fn.apply(null, def.inputs.map(function (i) { return window.dash.data(i).data; })); }
        catch (e) { console.error('calc ' + id, e); return { status: 'error', data: null, message: String(e) }; }
      }
      return ok(cache[id]);
    },
    draw: function (name, fn) {
      if (fn) { if (!draws[name]) order.push(name); draws[name] = fn; return; }
      run(name);
    },
    onData: function (fn) { try { fn(); } catch (e) { console.error(e); } },
    start: function () {
      runAll();
      var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(runAll, 150); });
      new MutationObserver(function (recs) { if (recs.some(function (r) { return !r.target.classList.contains('tfc-tip'); })) runAll(); }).observe(document.body, { attributes: true, attributeFilter: ['hidden'], subtree: true });
    }
  };
  function run(name) {
    var fn = draws[name]; if (!fn) return;
    document.querySelectorAll('[data-draw="' + name + '"]').forEach(function (el) {
      if (el.closest('[hidden]')) return;
      try { fn(el); } catch (e) { console.error('draw ' + name, e); }
    });
  }
  function runAll() { order.forEach(run); }
})();
