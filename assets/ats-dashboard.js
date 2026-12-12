(() => {
  const screen = document.querySelector('.dash-screen');
  const dialog = document.querySelector('.dash-dialog');
  if (!screen || !dialog) return;

  const viewport = dialog.querySelector('.dash-viewport');
  const preview = screen.querySelector('svg').cloneNode(true);
  const scales = dialog.querySelectorAll('[data-scale]');
  viewport.append(preview);

  // Keep the clicked point in view when the full interface is wider than the pane.
  function zoom(scale, x, y) {
    preview.style.width = scale === 'fit' ? '' : preview.viewBox.baseVal.width * Number(scale) + 'px';
    for (const button of scales) {
      button.setAttribute('aria-pressed', String(button.dataset.scale === scale));
    }
    const box = preview.getBoundingClientRect();
    viewport.scrollLeft = box.width * x - viewport.clientWidth / 2;
    viewport.scrollTop = box.height * y - viewport.clientHeight / 2;
  }

  screen.addEventListener('click', event => {
    const box = screen.getBoundingClientRect();
    const x = event.detail ? (event.clientX - box.left) / box.width : .25;
    const y = event.detail ? (event.clientY - box.top) / box.height : .39;
    dialog.showModal();
    zoom(box.width < 1100 ? '1' : '1.5', x, y);
  });
  document.querySelector('.dash-expand').addEventListener('click', () => {
    dialog.showModal();
    zoom('fit', .5, .5);
  });
  for (const button of scales) {
    button.addEventListener('click', () => {
      const frame = viewport.getBoundingClientRect();
      const box = preview.getBoundingClientRect();
      zoom(button.dataset.scale,
        (frame.left + viewport.clientWidth / 2 - box.left) / box.width,
        (frame.top + viewport.clientHeight / 2 - box.top) / box.height);
    });
  }
  dialog.querySelector('.dash-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
})();
