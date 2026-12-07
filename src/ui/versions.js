// Plusieurs versions d'une même bague : choix par le joaillier (dialogue « Partager ») et carrousel du lien client.
import { t } from './i18n.js';
import { swatchOf } from '../materials/library.js';
import { MAX_VERSIONS } from '../state/store.js';
import { esc } from './pages/util.js';
import { thumbnail } from '../projects/projects.js';

export const CURRENT = '__current'; // la configuration affichée, sans l'avoir enregistrée comme variante

/** Versions (dans l'ordre donné) correspondant aux identifiants ; les variantes disparues sont absentes du résultat. */
export function selectVersions(app, ids) {
  return ids.slice(0, MAX_VERSIONS).map((id) => {
    if (id === CURRENT) return { id, name: t('versionCurrent'), assign: app.assign, hidden: [...app.hidden], light: app.viewer.getLight() };
    const v = app.variants.find((x) => x.id === id);
    return v ? { id, name: v.name, assign: v.snap.assign, hidden: v.snap.hidden || [], light: v.snap.light ?? null } : null;
  }).filter(Boolean);
}

/** Variantes activées pour le client, dans l'ordre du projet (8 au maximum). */
export const shownIds = (app) => app.variants.filter((v) => v.shown).slice(0, MAX_VERSIONS).map((v) => v.id);

/**
 * Remplace les pastilles par des photos de la bague, une version à la fois (le fil principal reste disponible entre deux).
 * `slots` : éléments `.vsw`, dans l'ordre de `versions`. En cas d'échec, la pastille reste.
 */
export async function fillImages(app, versions, slots) {
  for (let i = 0; i < versions.length; i++) {
    await new Promise((r) => setTimeout(r, 30));
    if (!slots[i]?.isConnected || !versions[i]) continue;
    try {
      const img = new Image(); img.alt = ''; img.className = 'vimg';
      img.src = await thumbnail(await app.captureVersion(versions[i]), 192);
      slots[i].replaceWith(img);
    } catch (e) { console.warn('Vignette de version impossible', e); }
  }
}

/** Cases à cocher du dialogue « Partager » (rien si aucune variante enregistrée) ; les variantes activées sont cochées d'avance. */
export function versionPicker(app) {
  if (!app.variants.length) return '';
  const on = shownIds(app);
  const box = (id, name) => `<label><input type="checkbox" data-version="${esc(id)}"${on.includes(id) ? ' checked' : ''}><span>${esc(name)}</span></label>`;
  return `<fieldset class="vpick"><legend class="palette-title">${esc(t('versionsTitle'))}</legend><p class="muted tiny">${esc(t('versionsHint'))}</p>
    ${app.variants.map((v) => box(v.id, v.name)).join('')}${box(CURRENT, t('versionCurrent'))}</fieldset>`;
}

/** Identifiants cochés ; au-delà du maximum, les cases restantes sont désactivées. */
export function pickedIds(root) {
  const boxes = [...root.querySelectorAll('[data-version]')], on = boxes.filter((b) => b.checked);
  for (const b of boxes) b.disabled = !b.checked && on.length >= MAX_VERSIONS;
  return on.map((b) => b.dataset.version);
}

/** Pastilles d'une version : métal le plus présent, et pierre la plus présente en médaillon. */
function swatches(app, assign) {
  const top = (kind) => {
    const n = new Map();
    for (const p of app.pieces) {
      if (p.kind !== kind || !assign[p.id]) continue;
      const c = swatchOf(kind, assign[p.id]);
      n.set(c, (n.get(c) || 0) + 1);
    }
    return [...n].sort((a, b) => b[1] - a[1])[0]?.[0];
  };
  const safe = (c) => (/^#[0-9a-f]{3,8}$/i.test(c || '') ? c : '#ccc');
  const gem = top('gem');
  return `<span class="vsw" style="--m:${safe(top('metal'))}">${gem ? `<i style="--g:${safe(gem)}"></i>` : ''}</span>`;
}

/** Carrousel en bas de la page client : un bouton par version, flèches du clavier, sans rechargement. */
export function versionBar(ui, versions) {
  const panel = ui.root.querySelector('.panel');
  if (!panel) return;
  panel.querySelector('.versions')?.remove();
  const nav = document.createElement('nav');
  nav.className = 'versions';
  nav.setAttribute('aria-label', t('versionsAria'));
  nav.innerHTML = `<ul>${versions.map((v, i) => `<li><button type="button" data-i="${i}" aria-pressed="${i === 0}" tabindex="${i === 0 ? 0 : -1}" title="${esc(v.name)}">${swatches(ui.app, v.assign)}<span class="vn">${esc(v.name)}</span></button></li>`).join('')}</ul><p class="sr-only" aria-live="polite" style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)"></p>`;
  const buttons = [...nav.querySelectorAll('button')];
  let cur = 0;
  const show = (i) => {
    cur = (i + versions.length) % versions.length;
    buttons.forEach((b, k) => { b.setAttribute('aria-pressed', String(k === cur)); b.tabIndex = k === cur ? 0 : -1; });
    ui.app.showVersion(versions[cur]);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    buttons[cur].scrollIntoView?.({ block: 'nearest', inline: 'center', behavior: calm ? 'auto' : 'smooth' });
    nav.querySelector('[aria-live]').textContent = t('versionAnnounce').replace('{i}', cur + 1).replace('{n}', versions.length).replace('{name}', versions[cur].name);
  };
  nav.addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('button'); if (b) show(Number(b.dataset.i)); });
  nav.addEventListener('keydown', (e) => {
    const to = { ArrowLeft: cur - 1, ArrowRight: cur + 1, Home: 0, End: versions.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); e.stopPropagation(); show(to); buttons[cur].focus();
  });
  panel.insertBefore(nav, panel.querySelector('.actions'));
  // photos de la bague : appelé une fois l'écrin retiré (appMain), la bague doit être en place
  return () => fillImages(ui.app, versions, buttons.map((b) => b.querySelector('.vsw')));
}
