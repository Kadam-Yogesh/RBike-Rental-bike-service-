document.addEventListener('DOMContentLoaded', () => {
  const from = document.getElementById('ride-from');
  const to = document.getElementById('ride-to');
  const search = document.getElementById('route-search');
  if (search) search.addEventListener('click', () => {
    const destination = to.value.trim();
    if (!destination) { to.focus(); to.setAttribute('placeholder', 'Add a destination to continue'); return; }
    const bikeSection = document.getElementById('dashboard-bike-grid');
    if (bikeSection) bikeSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    search.innerHTML = 'Showing rides near ' + (from.value || 'you') + ' <span>✓</span>';
  });
  document.querySelectorAll('.mobile-menu').forEach(button => button.addEventListener('click', () => document.querySelector('.workspace-sidebar')?.classList.toggle('mobile-open')));
});
