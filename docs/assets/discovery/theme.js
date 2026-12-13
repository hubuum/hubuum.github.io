(() => {
  const colors = { orbit: '#080c1c', terrain: '#f9f3dd', switchboard: '#fbe434', notes: '#f7efdd' };
  function apply() {
    const requested = new URL(location.href).searchParams.get('design');
    const theme = Object.hasOwn(colors, requested) ? requested : 'orbit';
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = colors[theme];
    for (const a of document.querySelectorAll('[data-theme-choice]')) {
      a.setAttribute('aria-current', String(a.dataset.themeChoice === theme));
    }
  }
  apply();
  window.addEventListener('popstate', apply);
  document.addEventListener('DOMContentLoaded', () => {
    const bar = document.querySelector('#studies');
    const nav = bar.querySelector('nav');
    const button = bar.querySelector('button');
    const params = new URL(location.href).searchParams;
    bar.hidden = params.get('clean') === '1' || (document.documentElement.dataset.theme === 'orbit' && !params.has('compare'));
    button.addEventListener('click', () => {
      nav.hidden = !nav.hidden;
      button.setAttribute('aria-expanded', String(!nav.hidden));
      button.setAttribute('aria-label', nav.hidden ? 'Show design controls' : 'Hide design controls');
      button.textContent = nav.hidden ? 'Designs' : '×';
    });
    for (const a of nav.querySelectorAll('a')) {
      a.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (a.getAttribute('aria-current') === 'true') return;
        const url = new URL(location.href);
        url.searchParams.set('design', a.dataset.themeChoice);
        history.pushState(null, '', url);
        apply();
      });
    }
    apply();
  });
})();
