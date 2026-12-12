(() => {
  const root = document.getElementById('bin-pareto');
  if (!root) return;
  const find = selector => root.querySelector(selector);
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const reset = find('.pareto-reset');

  // Each synthetic device has one unique (touchdown, site) address and at most one first failure.
  const sites = 8, touchdowns = 50, total = sites * touchdowns;
  const devices = Array.from({ length: total }, (_, i) => ({
    td: Math.floor(i / sites) + 1, site: i % sites + 1
  }));
  function firstFail({td, site}) {
    if (site === 3 && td >= 11 && td <= 26) return 'A';
    if (td === 32 || (td === 33 && site <= 2)) return 'B';
    if (site === 6 && td <= 8) return 'C';
    if (td === site * 5 && site !== 3 && site !== 5) return 'D';
    if (site === 2 && td >= 42 && td <= 46) return 'E';
    if (td === 48 && site % 3 === 1) return 'F';
    return null;
  }
  devices.forEach(d => { d.fail = firstFail(d); });
  const tests = [
    ['A', 2, 21, 1], ['B', 3, 31, -1], ['C', 3, 31, 1],
    ['D', 2, 21, -1], ['E', 4, 41, -1], ['F', 2, 22, 1]
  ].map(([id, hb, sb, tail]) => ({
    id, hb, sb, tail, count: devices.filter(d => d.fail === id).length
  })).sort((a, b) => b.count - a.count);

  const sum = rows => rows.reduce((n, row) => n + row.count, 0);
  const rate = n => (100 * n / total).toFixed(2) + '%';
  const failCount = sum(tests);
  const largestBin = Math.max(...tests.map(t => sum(tests.filter(other => other.hb === t.hb))));
  let hb = null, sb = null, selected = tests[0];
  const filtered = () => tests.filter(t => (!hb || t.hb === hb) && (!sb || t.sb === sb));
  const plotMode = () => !find('#parameter-plots').hidden;

  // All rates use the full batch as denominator, even when a bin is selected.
  function binBars(level, rows, active) {
    const bins = [...new Set(rows.map(t => t[level]))].map(key => ({
      key, count: sum(rows.filter(t => t[level] === key))
    })).sort((a, b) => b.count - a.count);
    find('.pareto-' + level).innerHTML = bins.map(({key, count}) =>
      `<button type="button" data-${level}="${key}" aria-pressed="${key === active}">
        <span>${level.toUpperCase()} ${key}</span><i><b style="width:${count * 100 / largestBin}%"></b></i>
        <span>${rate(count)}</span></button>`).join('');
  }

  function renderOverview(rows) {
    find('.pareto-bins strong').textContent = rate(total - failCount);
    find('.pareto-yield i').style.width = rate(total - failCount);
    binBars('hb', tests, hb);
    binBars('sb', tests.filter(t => !hb || t.hb === hb), sb);
    find('.pareto-bars').innerHTML = rows.map(t =>
      `<button type="button" data-test="${t.id}" aria-label="View plots for Test ${t.id}, ${rate(t.count)} first fail">
        <span class="pareto-column"><b style="height:${100 * t.count / tests[0].count}%"><span>${rate(t.count)}</span></b></span>
        <span>Test ${t.id}</span></button>`).join('');
    const scope = sb ? 'SB ' + sb : hb ? 'HB ' + hb : 'All bins';
    find('.pareto-summary').textContent = scope + ' · ' + sum(rows) + ' first failures out of ' + total + ' devices';
  }

  function updateSelection() {
    const rows = filtered();
    if (!rows.includes(selected)) selected = rows[0];
    find('tbody').innerHTML = rows.map(t =>
      `<tr data-test="${t.id}"><td>${tests.indexOf(t) + 1}</td><td>${t.hb}</td><td>${t.sb}</td>
        <th scope="row"><button type="button" data-test="${t.id}" aria-label="Show parameter plots for Test ${t.id}">Test ${t.id}</button></th>
        <td>${t.count}</td><td>${rate(t.count)}</td></tr>`).join('');
    reset.hidden = hb === null;
    renderOverview(rows);
    updateView(plotMode());
  }

  // Generate the probability plot, heatmap and box plots from the same measurements.
  function measurements(test) {
    return devices.map(({td, site, fail}, i) => {
      const noise = .26 * Math.sin(i * 47.45 + test.sb) + .18 * Math.cos(i * 18.3) + .12 * Math.sin(td * 2.9);
      const shift = test.id === 'A' && site === 3 ? .38 : test.id === 'B' && Math.abs(td - 32) < 4 ? -.36 : 0;
      const failed = fail === test.id;
      const value = failed ? test.tail * (1.17 + .24 * noise) : noise + shift;
      return {td, site, value, failed};
    });
  }
  const svg = (label, body) => `<svg role="img" aria-label="${label}" viewBox="0 0 360 212">${body}</svg>`;
  const text = (x, y, label, anchor = 'middle') =>
    `<text x="${x}" y="${y}" text-anchor="${anchor}">${label}</text>`;
  const line = (x, y, x2, y2, cls = 'grid') =>
    `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" class="${cls}"/>`;
  function probability(points) {
    const x = v => 198 + v * 106;
    const y = p => 182 - 168 * p;
    let body = '';
    for (const p of [0, .25, .5, .75, 1]) {
      body += line(49, y(p), 348, y(p)) + text(43, y(p) + 4, p * 100 + '%', 'end');
    }
    for (const v of [-1, 1]) body += line(x(v), 10, x(v), 183, 'limit');
    body += text(x(-1), 202, 'LSL') + text(x(0), 202, '0') + text(x(1), 202, 'USL');
    [...points].sort((a, b) => a.value - b.value).forEach(({value, failed}, i) => {
      body += `<circle cx="${x(value)}" cy="${y((i + .5) / total)}" r="${failed ? 2.8 : 1.9}" fill="${failed ? '#b8331c' : '#1879af'}"/>`;
    });
    return svg('Cumulative probability. Red points fall outside the dashed test limits.', body);
  }

  function sitePlots(points) {
    const x = site => 41 + (site - .5) * 38;
    const y = value => 155 - 21 * value;
    let body = '';
    for (const {td, site, value, failed} of points) {
      const top = 7 + (touchdowns - td) * 2.12;
      const shade = 97 - Math.min(1, Math.abs(value)) * 44;
      const color = value > 0 ? 11 : 211;
      body += `<rect x="${x(site) - 19}" y="${top}" width="38" height="2.2" fill="hsl(${color} 80% ${shade}%)"/>`;
      if (failed) body += `<rect x="${x(site) - 3}" y="${top}" width="6" height="2.2" fill="#10202c"/>`;
    }
    body += text(32, 16, '50', 'end') + text(32, 65, '25', 'end') + text(32, 112, '1', 'end');
    for (const v of [-1, 1]) body += line(41, y(v), 345, y(v), 'limit');
    body += text(34, y(1) + 4, 'USL', 'end') + text(34, y(-1) + 4, 'LSL', 'end');
    for (let site = 1; site <= sites; site++) {
      const values = points.filter(d => d.site === site).map(d => d.value).sort((a,b) => a - b);
      const q = p => y(values[Math.round(p * (values.length - 1))]);
      const cx = x(site);
      body += line(cx, q(0), cx, q(1), 'range');
      body += `<rect x="${cx - 10}" y="${q(.75)}" width="20" height="${q(.25) - q(.75)}" fill="#bcdbed" stroke="#226797"/>`;
      body += line(cx - 10, q(.5), cx + 10, q(.5), 'median') + text(cx, 202, 'S' + site);
    }
    return svg('Measurements at 50 touchdowns across eight sites. Black marks indicate failures. Site box plots show the spread below.', body);
  }

  function renderPlots() {
    const points = measurements(selected);
    const failures = points.filter(p => p.failed);
    const affected = new Set(failures.map(p => p.site));
    const location = affected.size === 1 ? 'at site S' + failures[0].site : 'across ' + affected.size + ' sites';
    find('.pareto-plot-head h4').textContent = 'Test ' + selected.id + ' · HB ' + selected.hb + ' · SB ' + selected.sb;
    find('.pareto-probability').innerHTML = probability(points);
    find('.pareto-sites').innerHTML = sitePlots(points);
    find('.pareto-finding').textContent = selected.count + ' measurements ' +
      (selected.tail > 0 ? 'above the upper limit ' : 'below the lower limit ') + location + '.';
  }

  function updateView(plots) {
    tabs.forEach((tab, i) => {
      const active = i === Number(plots);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      find('#' + tab.getAttribute('aria-controls')).hidden = !active;
    });
    for (const row of root.querySelectorAll('tbody tr')) {
      row.classList.toggle('selected', row.dataset.test === selected.id);
      row.querySelector('button').setAttribute('aria-pressed', String(row.dataset.test === selected.id));
    }
    if (plots) renderPlots();
    find('.pareto-help').textContent = plots
      ? 'Test ' + selected.id + ' · Red dots and black marks identify failures. Select another row to compare.'
      : 'Select a bin to filter the ranking or a test to view its plots.';
  }

  function revealResults() {
    const box = root.getBoundingClientRect();
    const inset = parseFloat(getComputedStyle(root).scrollMarginTop);
    if (box.height + inset <= window.innerHeight) {
      if (box.top < inset - 1 || box.bottom > window.innerHeight) root.scrollIntoView({block: 'start'});
    } else if (plotMode()) {
      const tools = find('.pareto-tools');
      if (tools.getBoundingClientRect().top < inset || box.bottom > window.innerHeight) {
        tools.scrollIntoView({block: 'start'});
      }
    }
  }

  root.addEventListener('click', event => {
    const item = event.target.closest('[data-test], [data-hb], [data-sb], [role="tab"], .pareto-reset');
    if (!item) return;
    if (tabs.includes(item)) {
      updateView(item === tabs[1]);
      revealResults();
      return;
    }
    if (item.dataset.test) {
      selected = tests.find(t => t.id === item.dataset.test);
      updateView(true);
      if (!item.closest('tbody')) tabs[1].focus({preventScroll: true});
      revealResults();
      return;
    }
    if (item === reset) {
      hb = sb = null;
    } else if (item.dataset.hb) {
      const key = Number(item.dataset.hb);
      hb = hb === key ? null : key;
      sb = null;
    } else {
      const key = Number(item.dataset.sb);
      sb = sb === key ? null : key;
      hb = tests.find(t => t.sb === key).hb;
    }
    updateSelection();
    if (item === reset) tabs[Number(plotMode())].focus({preventScroll: true});
    else find(item.dataset.hb ? '[data-hb="' + item.dataset.hb + '"]' : '[data-sb="' + item.dataset.sb + '"]').focus({preventScroll: true});
    revealResults();
  });
  find('[role="tablist"]').addEventListener('keydown', event => {
    if (!['ArrowRight','ArrowLeft','Home','End'].includes(event.key)) return;
    event.preventDefault();
    const plots = event.key === 'End' || (event.key !== 'Home' && !plotMode());
    updateView(plots);
    tabs[Number(plots)].focus();
  });
  updateSelection();
  find('.pareto-demo').hidden = false;
})();
