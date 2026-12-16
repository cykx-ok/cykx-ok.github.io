document.addEventListener('click', event => {
  const button = event.target.closest('[data-demo-product]');
  if (!button) return;
  const dialog = document.getElementById('tryout');
  dialog.dataset.demo = button.dataset.demoProduct;
  button.closest('.demo-entry').querySelector('[data-try]').click();
});
