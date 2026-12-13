// Branch-only art direction switcher. Apply the URL choice before the first paint.
(() => {
  const colours = { fjord: '#f8f3e4', transit: '#ffdf3e', signal: '#091411' };
  const current = () => {
    const key = new URLSearchParams(location.search).get('design');
    return Object.hasOwn(colours, key) ? key : 'fjord';
  };
  function render() {
    const key = current();
    document.documentElement.dataset.design = key;
    document.querySelector('meta[name="theme-color"]').content = colours[key];
    for (const link of document.querySelectorAll('[data-design-choice]')) {
      link.setAttribute('aria-current', String(link.dataset.designChoice === key));
    }
  }
  render();
  window.addEventListener('popstate', render);
  document.addEventListener('DOMContentLoaded', () => {
    const bar = document.querySelector('.comparison');
    const choices = bar.querySelector('.directions');
    const toggle = bar.querySelector('button');
    bar.hidden = new URLSearchParams(location.search).get('clean') === '1';
    toggle.addEventListener('click', () => {
      choices.hidden = !choices.hidden;
      toggle.setAttribute('aria-expanded', String(!choices.hidden));
      toggle.setAttribute('aria-label', choices.hidden ? 'Show design controls' : 'Hide design controls');
      toggle.textContent = choices.hidden ? 'Designs' : '×';
    });
    for (const link of choices.querySelectorAll('a')) {
      link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (link.dataset.designChoice === current()) return;
        const section = [...document.querySelectorAll('main > .chapter, #inventory, .closing')]
          .reverse().find(node => node.getBoundingClientRect().top <= innerHeight * .3);
        const offset = section?.getBoundingClientRect().top;
        const next = new URL(location.href);
        next.searchParams.set('design', link.dataset.designChoice);
        history.pushState(null, '', next);
        render();
        if (section) window.scrollBy({top: section.getBoundingClientRect().top - offset, behavior: 'instant'});
        else window.scrollTo({top: 0, behavior: 'instant'});
      });
    }
    render();
  });
})();
