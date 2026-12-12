(() => {
  const section = document.getElementById('ats-cases');
  if (!section) return;
  const list = section.querySelector('[role="tablist"]');
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));

  function select(active) {
    tabs.forEach((tab, index) => {
      const selected = tab === active;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[index].hidden = !selected;
    });
  }

  // Each case can be bookmarked without adding links to the main navigation.
  function readHash() {
    const hash = location.hash.slice(1);
    const tab = tabs.find(item => item.id === hash);
    if (tab || hash === section.id) select(tab || tabs[0]);
  }

  function activate(tab) {
    select(tab);
    history.replaceState(history.state, '', '#' + tab.id);
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activate(tab));
    tab.addEventListener('keydown', event => {
      const next = {
        ArrowRight: (index + 1) % tabs.length,
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      activate(tabs[next]);
      tabs[next].focus();
    });
  });

  select(tabs[0]);
  list.hidden = false;
  readHash();
  window.addEventListener('hashchange', readHash);
})();
