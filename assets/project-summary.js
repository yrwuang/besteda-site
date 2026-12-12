(() => {
  const dashboard = document.querySelector('#ai-decision-demo .ai-dashboard');
  if (!dashboard) return;
  const find = selector => dashboard.querySelector(selector);

  // Synthetic first failures by test. Each wafer has 1,000 tested devices.
  // One device can contribute to only one first failure.
  const tests = ['A', 'B', 'C', 'D', 'E', 'F'].map((name, i) => ({
    name: 'Test ' + name, bin: [2, 3, 3, 2, 4, 2][i]
  }));
  const bins = [...new Set(tests.map(test => test.bin))];
  const sum = numbers => numbers.reduce((a, b) => a + b, 0);
  const wafers = [
    ['A',  8,  2, 2, 1, 2, 1],
    ['A', 12,  5, 2, 2, 2, 1],
    ['B',  9, 32, 9, 3, 4, 3],
    ['B', 12, 78, 8, 5, 4, 3],
    ['B', 12, 40, 8, 4, 3, 3],
    ['C', 15,  6, 5, 2, 2, 2],
    ['C', 13,  4, 4, 2, 2, 1],
    ['C', 18,  5, 4, 2, 2, 1]
  ].map(([lot, ...counts], i) => ({
    lot, counts, id: 'W' + String(i + 1).padStart(2, '0'), devices: 1000
  }));
  const amount = n => n.toLocaleString('en-US');
  const pct = n => Number(n.toFixed(1)) + '%';
  const total = rows => sum(rows.map(w => w.devices));
  const fails = rows => sum(rows.map(w => sum(w.counts)));
  const yieldOf = rows => 100 * (total(rows) - fails(rows)) / total(rows);
  const rank = rows => tests.map((t, index) => ({
    ...t, index, count: sum(rows.map(w => w.counts[index]))
  })).sort((a, b) => b.count - a.count);
  const lotNames = [...new Set(wafers.map(w => w.lot))];
  const lotRows = lot => wafers.filter(w => !lot || w.lot === lot);
  const lowest = lotNames.reduce((a, b) => yieldOf(lotRows(a)) < yieldOf(lotRows(b)) ? a : b);

  const stats = [
    ['Project yield', pct(yieldOf(wafers))], ['Devices', amount(total(wafers))],
    ['Lots', lotNames.length], ['Wafers', wafers.length], ['First fails', fails(wafers)]
  ];
  find('.project-stats').innerHTML = stats.map(([label, value]) =>
    `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');
  const table = find('.lot-table tbody');
  table.innerHTML = lotNames.map(lot => {
    const rows = lotRows(lot);
    const rate = pct(yieldOf(rows));
    return `<tr data-lot="${lot}" class="${lot === lowest ? 'low-yield' : ''}">
      <th scope="row"><button type="button" aria-controls="lot-details auto-report" aria-pressed="false">Lot ${lot}</button></th>
      <td><span class="yield-value"><b>${rate}</b><i aria-hidden="true" style="--share:${rate}"></i></span></td>
      <td>${rows.length}</td><td>${rank(rows)[0].name}</td>
    </tr>`;
  }).join('');

  // Keep the full project on a fixed scale when highlighting a single lot.
  function plot(selected) {
    const plotWidth = find('.project-plot').clientWidth;
    const width = plotWidth < 390 ? 320 : plotWidth > 560 ? 600 : 480;
    const step = (width - 48) / wafers.length;
    const x = i => 42 + step * (i + 0.5);
    const y = rate => 16 + (100 - rate) * 10;
    const grid = [100, 96, 92, 88].map(rate =>
      `<text x="35" y="${y(rate)+4}" text-anchor="end">${rate}%</text>
       <path d="M42 ${y(rate)}H${width-6}" stroke="#d9e4e8"/>`).join('');
    const groups = lotNames.map(lot => {
      const left = x(wafers.findIndex(w => w.lot === lot)) - step / 2;
      const span = lotRows(lot).length * step;
      const active = selected === lot;
      return `<rect x="${left+1}" y="6" width="${span-2}" height="137" rx="4"
        fill="${active ? '#d9f5ea' : '#f5f8fa'}"/>
        <text x="${left + span/2}" y="180" font-weight="${active ? 800 : 600}" text-anchor="middle">Lot ${lot}</text>`;
    }).join('');
    const points = wafers.map((w, i) => [x(i), y(yieldOf([w]))]);
    const markers = wafers.map((w, i) => {
      const [cx, cy] = points[i];
      const faded = selected && w.lot !== selected;
      const color = faded ? '#8a9da8' : w.lot === lowest ? '#b45b23' : '#07795e';
      return `<g><title>Lot ${w.lot} · ${w.id} · ${pct(yieldOf([w]))}</title>
        <circle cx="${cx}" cy="${cy}" r="${faded ? 3 : 4.5}" fill="${color}" stroke="white" stroke-width="1.6"/>
        <text x="${cx}" y="159" text-anchor="middle">${w.id}</text></g>`;
    }).join('');
    const focus = lotRows(selected).reduce((a, b) => sum(a.counts) >= sum(b.counts) ? a : b);
    const [cx, cy] = points[wafers.indexOf(focus)];
    const description = wafers.map(w => `Lot ${w.lot} ${w.id} ${pct(yieldOf([w]))}`).join(', ');
    find('.project-plot').innerHTML = `<svg viewBox="0 0 ${width} 188" role="img" aria-label="${description}">
      ${groups}${grid}
      <polyline points="${points.join(' ')}" fill="none" stroke="#228b78" stroke-width="2.5" stroke-linejoin="round"/>
      ${markers}
      <text class="yield-label" x="${cx}" y="${cy-12}" text-anchor="middle" fill="#102f43" font-weight="800">${pct(yieldOf([focus]))}</text>
    </svg>`;
  }

  function explain(selected, scope) {
    const lot = selected || lowest;
    const rows = lotRows(lot);
    const top = rank(rows)[0];
    const peak = rows.reduce((a, b) => a.counts[top.index] > b.counts[top.index] ? a : b);
    const peers = rows.filter(w => w !== peak).map(w => w.id).join(' and ');
    const lead = lot === lowest ? 'has the lowest yield at' : 'has a yield of';
    find('.project-insight p').textContent =
      `Lot ${lot} ${lead} ${pct(yieldOf(rows))}. ${top.name} accounts for ${top.count} of its ${fails(rows)} first failures. Check ${peak.id} first, with ${peak.counts[top.index]} failures on this test.`;
    find('.report-scope').textContent = `${selected ? 'Lot ' + selected : 'All lots'} · Synthetic data`;
    find('.report-workbook').textContent =
      `${amount(total(scope))} devices across ${scope.length} wafers`;
    find('.report-summary').textContent =
      `${top.name} accounts for ${peak.counts[top.index]} of ${fails([peak])} first failures on ${peak.id}. Compare ${peak.id} with ${peers} in Lot ${lot}.`;
  }

  const byBin = w => bins.map(bin => sum(w.counts.filter((n, i) => tests[i].bin === bin)));
  const maxBin = Math.max(...wafers.flatMap(byBin));
  find('.wafer-table thead').innerHTML = `<tr><th scope="col">Wafer</th><th scope="col">Yield</th>
    ${bins.map(bin => `<th scope="col">HB ${bin}</th>`).join('')}</tr>`;
  function details(rows) {
    find('.wafer-table tbody').innerHTML = rows.map(w => `<tr>
      <th scope="row">${w.lot} · ${w.id}</th><td>${pct(yieldOf([w]))}</td>
      ${byBin(w).map(n => `<td style="--heat:${(0.04 + 0.40*n/maxBin).toFixed(3)}">${n}</td>`).join('')}
    </tr>`).join('');
    const ranked = rank(rows);
    find('.fail-table tbody').innerHTML = ranked.map(t => `<tr>
      <th scope="row">${t.name}</th><td>${t.bin}</td>
      <td><span class="fail-count"><i aria-hidden="true" style="--share:${100*t.count/ranked[0].count}%"></i>${t.count}</span></td>
      <td>${(100*t.count/total(rows)).toFixed(2)}%</td>
    </tr>`).join('');
  }

  let selection = null;
  function select(lot) {
    selection = lot;
    const rows = lotRows(lot);
    find('.lots-reset').setAttribute('aria-pressed', !lot);
    for (const row of table.rows) {
      row.querySelector('button').setAttribute('aria-pressed', row.dataset.lot === lot);
    }
    find('.scope-name').textContent = lot ? 'Lot ' + lot : 'All lots';
    find('.scope-size').textContent = `${amount(total(rows))} devices · ${fails(rows)} first failures`;
    explain(lot, rows);
    plot(lot);
    details(rows);
  }
  table.addEventListener('click', event => {
    const row = event.target.closest('tr[data-lot]');
    if (row) select(row.dataset.lot);
  });
  find('.lots-reset').addEventListener('click', () => select(null));
  dashboard.querySelectorAll('[hidden]').forEach(el => { el.hidden = false; });
  select(null);
  new ResizeObserver(() => plot(selection)).observe(find('.project-plot'));
})();
