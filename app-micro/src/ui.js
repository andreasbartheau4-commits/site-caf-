// Composants d'interface : icônes, fenêtres, menus, notifications
import { $, $$, esc } from './util.js';

const P = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6 6 0 0 1 3.5 5.5"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  landmark: '<path d="M3 21h18M5 21V11M19 21V11M9 21V11M15 21V11M2 11l10-7 10 7z"/>',
  percent: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  wallet: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3"/><path d="M21 9h-6a3 3 0 0 0 0 6h6z"/>',
  book: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 19.5v-15M8 7h8"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  share: '<path d="M12 3v13M7 8l5-5 5 5"/><path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  dots: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m3 6 9 7 9-7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
};
export const icon = (k, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[k] || ''}</svg>`;
export const badge = ([l, c]) => `<span class="badge b-${c}">${esc(l)}</span>`;
export const kpi = (l, v, s = '', color = '') => `<div class="card kpi"><div class="l">${l}</div><div class="v" ${color ? `style="color:${color}"` : ''}>${v}</div>${s ? `<div class="s">${s}</div>` : ''}</div>`;
export const empty = (t, s, btn = '') => `<div class="empty"><b>${t}</b><span>${s}</span>${btn ? `<div style="margin-top:14px">${btn}</div>` : ''}</div>`;

export function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 2600); }

// fenêtre (plein écran sur téléphone)
const stack = [];
export function openModal({ title, body, foot = '', mount, wide = false }) {
  const m = document.createElement('div'); m.className = 'modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
  m.innerHTML = `<div class="mbox ${wide ? 'wide' : ''}"><div class="mhead"><button class="iconbtn" data-close aria-label="Fermer">${icon('close')}</button><h2>${title}</h2><span style="width:36px"></span></div><div class="mbody">${body}</div>${foot ? `<div class="mfoot">${foot}</div>` : ''}</div>`;
  document.body.appendChild(m); stack.push(m); document.body.classList.add('noscroll');
  requestAnimationFrame(() => m.classList.add('on'));
  $('[data-close]', m).onclick = () => closeModal(m);
  m.addEventListener('click', e => { if (e.target === m) closeModal(m); });
  mount && mount($('.mbox', m));
  return m;
}
export function closeModal(m) { m = m || stack[stack.length - 1]; if (!m) return; const i = stack.indexOf(m); if (i >= 0) stack.splice(i, 1); m.remove(); if (!stack.length) document.body.classList.remove('noscroll'); }
export function closeAllModals() { while (stack.length) closeModal(); }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && stack.length) closeModal(); });

export function confirmBox(msg, ok, label = 'Confirmer', danger = false) {
  openModal({ title: 'Confirmation', body: `<p style="margin:0">${msg}</p>`, foot: `<button class="btn" data-no>Annuler</button><button class="btn ${danger ? 'danger-solid' : 'pri'}" data-ok>${label}</button>`,
    mount(b) { $('[data-no]', b).onclick = () => closeModal(); $('[data-ok]', b).onclick = () => { closeModal(); ok(); }; } });
}
// menu d'actions (feuille du bas sur téléphone)
export function sheet(title, items) {
  items = items.filter(Boolean);
  openModal({ title: esc(title), body: `<div class="sheet">${items.map((it, i) => `<button class="sheetit ${it.danger ? 'danger' : ''}" data-i="${i}">${it.icon ? icon(it.icon) : ''}<span>${esc(it.label)}</span></button>`).join('')}</div>`,
    mount(b) { $$('[data-i]', b).forEach(x => x.onclick = () => { closeModal(); items[+x.dataset.i].run(); }); } });
}
export function formData(box) { const o = {}; $$('[name]', box).forEach(i => { o[i.name] = i.type === 'checkbox' ? i.checked : i.type === 'number' ? (i.value === '' ? '' : +i.value) : i.value.trim(); }); return o; }
export const field = (name, label, value = '', type = 'text', extra = '') => `<div class="field ${extra}"><label for="f_${name}">${label}</label><input id="f_${name}" name="${name}" type="${type}" ${type === 'number' ? 'step="any" inputmode="decimal"' : ''} value="${esc(value)}"></div>`;
export const select = (name, label, value, opts, extra = '') => `<div class="field ${extra}"><label for="f_${name}">${label}</label><select id="f_${name}" name="${name}">${opts.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`;
