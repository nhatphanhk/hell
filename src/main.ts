const app = document.getElementById('app');
if (app) {
  const h1 = document.createElement('h1');
  h1.dataset.test = 'placeholder';
  h1.textContent = 'Inferno: The Seven Sins';
  app.append(h1);
}
