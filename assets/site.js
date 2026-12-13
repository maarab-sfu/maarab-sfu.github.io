const menu = document.querySelector('.menu-toggle');
const nav = document.querySelector('#nav');
const header = document.querySelector('.site-header');

function toggleMenu(open) {
  menu.setAttribute('aria-expanded', open);
  nav.classList.toggle('open', open);
}
header.classList.add('enhanced');
menu.addEventListener('click', () => {
  const opening = !nav.classList.contains('open');
  toggleMenu(opening);
  if (opening) nav.querySelector('a').focus();
});
nav.addEventListener('click', () => toggleMenu(false));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});
for (const type of ['click','focusin']) {
  document.addEventListener(type, e => {
    if (!header.contains(e.target)) toggleMenu(false);
  });
}

const copy = document.querySelector('.copy-btn');
if (copy && navigator.clipboard) {
  copy.hidden = false;
  const message = document.querySelector('.copy-status');
  let clear;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(document.querySelector('.address a').textContent);
      message.textContent = 'Copied';
    } catch {
      message.textContent = 'Select the email address to copy it.';
    }
    clearTimeout(clear);
    clear = setTimeout(() => message.textContent = '', 3000);
  });
}
