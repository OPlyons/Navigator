(() => {
  const header = document.getElementById('nh');
  if (!header) return;
  const nav = header.querySelector('nav');
  const pin = nav.querySelector('.community-link');
  const reading = header.querySelector('details');

  if (nav.id === 'primary-nav') {
    // Keep the original one-tap shortcut available when the menu is closed.
    const mobile = matchMedia('(max-width: 900px)');
    const next = pin.nextElementSibling;
    const tools = header.querySelector('.neo-utility');
    function placeShortcut() {
      if (mobile.matches) tools.before(pin);
      else next.before(pin);
    }
    mobile.addEventListener('change', placeShortcut);
    placeShortcut();
  } else {
    // The board controls its own preferences and restores them on page show.
    const setting = reading.querySelector('[data-setting=energy]');
    const energy = header.querySelector('#energy-toggle');
    function sync() {
      energy.setAttribute('aria-pressed', setting.getAttribute('aria-pressed'));
    }
    new MutationObserver(sync).observe(setting, {attributeFilter:['aria-pressed']});
    energy.addEventListener('click', () => setting.click());
    sync();
    energy.hidden = false;
  }
  const neighbourhood = nav.querySelector('[data-nav=neighbourhood]');
  if (neighbourhood.hasAttribute('aria-current')) {
    const saved = header.querySelector('.nh-saved');
    function currentSection() {
      const active = location.hash === '#saved' ? saved : neighbourhood;
      for (const link of [saved, neighbourhood]) {
        if (link === active) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      }
    }
    addEventListener('hashchange', currentSection);
    addEventListener('pageshow', currentSection);
    currentSection();
  }
  header.classList.add('nh-ready');
})();
