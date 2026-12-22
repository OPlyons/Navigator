(() => {
  const tile = document.getElementById('thanks');
  if (tile) {
    const hide = tile.querySelector('#hide-thanks');
    const restore = document.createElement('button');
    restore.type = 'button';
    restore.id = 'show-thanks';
    restore.textContent = 'Show Shangela’s tile';
    document.querySelector('.page-bottom').append(restore);
    const key = 'navigator-shangela-dismissed';
    function setDismissed(value) {
      tile.hidden = value;
      restore.hidden = !value;
    }
    setDismissed(false);
    try { setDismissed(sessionStorage.getItem(key) === 'yes'); } catch {}
    hide.hidden = false;
    hide.addEventListener('click', () => {
      setDismissed(true);
      try { sessionStorage.setItem(key, 'yes'); } catch {}
      document.getElementById('support-heading').focus({preventScroll:true});
    });
    restore.addEventListener('click', () => {
      setDismissed(false);
      try { sessionStorage.removeItem(key); } catch {}
      window.scrollTo(0, 0);
      tile.querySelector('.give').focus({preventScroll:true});
    });
  }

  const dialog = document.getElementById('shangela-card');
  if (!dialog?.showModal) return;

  function openCard(event) {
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
  }
  for (const link of document.querySelectorAll('.shangela-link, #thanks .give')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', openCard);
  }

  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
})();
