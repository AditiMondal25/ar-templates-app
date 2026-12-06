const THEME_KEY = 'ar_theme_mode_v1';

export function getSavedTheme() {
  const val = localStorage.getItem(THEME_KEY);
  return val === 'light' || val === 'dark' || val === 'auto' ? val : 'auto';
}

export function applyTheme(mode) {
  const valid = mode === 'light' || mode === 'dark' || mode === 'auto' ? mode : 'auto';
  localStorage.setItem(THEME_KEY, valid);
  if (valid === 'auto') {
    document.documentElement.removeAttribute('data-theme');
  } else {
    document.documentElement.setAttribute('data-theme', valid);
  }
  document.querySelectorAll('[data-theme-opt]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.themeOpt === valid);
  });
}

export function initTheme() {
  applyTheme(getSavedTheme());
  document.querySelectorAll('[data-theme-opt]').forEach((btn) => {
    btn.addEventListener('click', () => applyTheme(btn.dataset.themeOpt));
  });
}
