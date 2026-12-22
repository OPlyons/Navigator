(() => {
  const link = document.querySelector('.shangela-link');
  const dialog = document.getElementById('shangela-card');
  if (!link || !dialog?.showModal) return;

  link.setAttribute('aria-haspopup', 'dialog');
  link.addEventListener('click', event => {
    // Keep normal link behaviour for new tabs and browsers without dialogs.
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
    dialog.showModal();
    event.preventDefault();
    dialog.querySelector('button').focus();

    // Only load the external widget on request, in its own browsing context.
    const frame = document.createElement('iframe');
    frame.title = 'GoFundMe for Shangela’s chemotherapy';
    frame.referrerPolicy = 'no-referrer';
    frame.sandbox = 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox';
    frame.src = dialog.dataset.widget;
    dialog.append(frame);
    dialog.addEventListener('close', () => frame.remove(), {once: true});
  });

  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
})();
