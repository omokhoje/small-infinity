import {sizes} from './play/scale.js';
const labels = { fly: 'fairyfly', crawl: 'beetle', cell: 'cell', micro: 'bacterium' };
const numbers = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const distance = document.getElementById('distance');
const lengths = document.getElementById('lengths');
const choices = document.querySelectorAll('[data-body]');
function compare(body) {
  const bodies = 19.05 / sizes[body];
  const feet = bodies * sizes.human / 304.8;
  for (const button of choices) {
    button.setAttribute('aria-pressed', String(button.dataset.body === body));
  }
  distance.textContent = body === 'human' ? '¾ inch' :
    feet < 5280 ? numbers.format(feet) + ' feet' : numbers.format(feet / 5280) + ' miles';
  lengths.textContent = body === 'human' ? 'About 1.1% of your height' :
    numbers.format(bodies) + ' ' + labels[body] + ' lengths';
}
for (const button of choices) {
  button.addEventListener('click', () => compare(button.dataset.body));
}
compare('cell');
