// ===== التنقل بين الشاشات =====
function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById('screen-' + name).classList.add('active');
}
 
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-go]');
  if (btn) showScreen(btn.dataset.go);
});
 
// ===== تعديل السكن =====
const SKINS = ['#ffffff', '#ffe08a', '#ffb3a7', '#a8e0b5', '#a9d3ff', '#d9b8ff'];
const swatchBox = document.getElementById('swatches');
 
function applySkin(color) {
  document.documentElement.style.setProperty('--skin', color);
  swatchBox.querySelectorAll('.swatch').forEach(s =>
    s.classList.toggle('selected', s.dataset.color === color));
  try { localStorage.setItem('skin', color); } catch (e) {}
}
 
SKINS.forEach(color => {
  const b = document.createElement('button');
  b.className = 'swatch';
  b.style.background = color;
  b.dataset.color = color;
  b.setAttribute('aria-label', 'لون ' + color);
  b.addEventListener('click', () => applySkin(color));
  swatchBox.appendChild(b);
});
 
let saved = SKINS[0];
try { saved = localStorage.getItem('skin') || SKINS[0]; } catch (e) {}
applySkin(saved);
 
