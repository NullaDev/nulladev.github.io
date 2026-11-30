document.querySelectorAll('[data-project-filters]').forEach((filters) => {
  filters.hidden = false;
  const cards = [...document.querySelectorAll('[data-category]')];
  const count = document.querySelector('[data-result-count]');
  filters.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-filter]');
    if (!button) return;
    filters.querySelectorAll('button').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
    let visible = 0;
    cards.forEach((card) => {
      card.hidden = button.dataset.filter !== 'all' && card.dataset.category !== button.dataset.filter;
      if (!card.hidden) visible++;
    });
    if (count) count.textContent = `${visible} 个项目`;
  });
});
