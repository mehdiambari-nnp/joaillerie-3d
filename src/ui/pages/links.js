// Backoffice « Liens clients » : le joaillier suit les liens qu'il a envoyés (consultations, temps passé, essayages, appareil),
// les désactive / réactive, les modifie (nom, note, expiration, configuration) ou les supprime.
// Panneau plein écran au-dessus de l'outil ; reçoit l'instance `ui` (dialogues, notifications) et le service cloud.
import { t } from '../i18n.js';
import { summarize, perDay, linkStatus, fmtDuration } from '../../cloud/linkStats.js';
import { linkUrl } from '../../cloud/links.js';
import { setVersionOff } from '../../state/store.js';
import { qrDataUrl } from '../../ar/ar.js';
import { esc, fill, fmtDate, fmtDateTime, ago, DEVICE as DEVICE_FN } from './util.js';

const DEVICE = DEVICE_FN;
const dayInput = (ms) => (ms ? new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 10) : '');

export async function mount(ctx) {
  const { ui, cloud, el } = ctx;
  if (!cloud.links) return;
  const S = { links: [], views: {}, filter: 'all', open: ctx.params?.id || null, loading: true, error: false };

  const stat = (l) => summarize(S.views[l.id] || []);
  const statusChip = (l) => { const s = linkStatus(l); return `<span class="chip ${s}">${t('link_' + s)}</span>`; };
  const interestChip = (sm) => (sm.interest === 'none' ? '' : `<span class="chip int-${sm.interest}">${t('interest_' + sm.interest)}</span>`);
  const name = (l) => l.label || l.modelName || t('linkUnnamed');

  async function load() {
    S.loading = true; S.error = false; render();
    try { const [links, views] = await Promise.all([cloud.links.list(), cloud.links.views()]); S.links = links; S.views = views; }
    catch (e) { console.warn('Liens indisponibles', e); S.error = true; }
    S.loading = false; render();
  }

  // photos des versions d'un lien (fiche privée) ; seules des images intégrées sont affichées
  const shot = (v, cls) => (/^data:image\//.test(v.thumb || '') ? `<img class="${cls}" src="${esc(v.thumb)}" alt="">` : `<span class="${cls} ph"></span>`);
  const multi = (l) => (Array.isArray(l.versions) && l.versions.length > 1 ? l.versions : null);

  // ---------------- liste ----------------
  function renderList() {
    const all = S.links, now = Date.now(), d30 = now - 30 * 86400000;
    const act = all.filter((l) => linkStatus(l) === 'active'), off = all.filter((l) => linkStatus(l) !== 'active');
    const v30 = Object.values(S.views).flat().filter((v) => v.at >= d30);
    const sec = v30.reduce((a, v) => a + (v.seconds || 0), 0), tryon = v30.reduce((a, v) => a + (v.tryon || 0), 0);
    const shown = S.filter === 'active' ? act : S.filter === 'off' ? off : all;
    const tiles = [[act.length, t('tileActive')], [v30.length, t('tileViews30')], [v30.length ? fmtDuration(sec / v30.length) : '—', t('tileAvgTime')], [tryon, t('tileTryon30')]];
    const card = (l) => {
      const sm = stat(l);
      return `<li class="card" data-id="${esc(l.id)}"><button type="button" data-a="open">
        ${l.thumb ? `<img src="${l.thumb}" alt="" width="64" height="64">` : '<span class="ph"></span>'}
        <span class="txt"><b>${esc(name(l))}</b>
          <small>${esc(fill(t('createdOn'), { date: fmtDate(l.created) }))}</small>
          ${multi(l) ? `<span class="vstrip">${multi(l).map((v) => shot(v, v.off ? 'vmini off' : 'vmini')).join('')}</span>` : ''}
          <small class="line">${sm.views ? `${esc(fill(t('nViews'), { n: sm.views }))} · ${esc(fmtDuration(sm.seconds))} · ${esc(fill(t('lastSeen'), { when: ago(sm.last) }))}` : esc(t('neverOpened'))}</small></span>
        <span class="chips">${statusChip(l)}${interestChip(sm)}</span></button></li>`;
    };
    return `<div class="bo-body">
        ${ctx.rights.viewLinks ? `<div class="bo-tiles">${tiles.map(([n, l]) => `<div class="tile"><b>${n}</b><span>${esc(l)}</span></div>`).join('')}</div>` : `<p class="bo-banner">${esc(t('linksOwnOnly'))}</p>`}
        <div class="bo-tabs" role="tablist">${[['all', t('tabAll'), all.length], ['active', t('tabActive'), act.length], ['off', t('tabOff'), off.length]].map(([k, l, n]) => `<button type="button" role="tab" data-a="filter" data-k="${k}" aria-selected="${S.filter === k}">${esc(l)} <i>${n}</i></button>`).join('')}</div>
        ${S.error ? `<p class="proj-empty">${t('linksError')}</p>` : shown.length ? `<ul class="bo-list">${shown.map(card).join('')}</ul>` : `<p class="proj-empty">${all.length ? t('linksNoneHere') : t('linksEmpty')}</p>`}
        <p class="bo-note">${t('linksPrivacy')}</p>
      </div>`;
  }

  // ---------------- détail ----------------
  function renderDetail(l) {
    const views = S.views[l.id] || [], sm = summarize(views), st = linkStatus(l), url = linkUrl(l.id);
    const days = perDay(views, 14), max = Math.max(1, ...days.map((d) => d.n));
    const kv = [
      [sm.views, t('kViews')], [sm.visitors, t('kVisitors')], [fmtDuration(sm.seconds), t('kTotalTime')], [sm.views ? fmtDuration(sm.avgSeconds) : '—', t('kAvgTime')],
      [sm.views ? `${sm.opened}/${sm.views}` : '—', t('kOpened')], [sm.tryon, t('kTryon')], [sm.photo, t('kPhoto')], [sm.views ? (DEVICE()[sm.device] || '—') : '—', t('kDevice') + (sm.views && sm.browser ? ' · ' + sm.browser : '')],
    ];
    const rows = views.slice(0, 100).map((v) => `<tr><td>${esc(fmtDateTime(v.at))}</td><td>${esc(fmtDuration(v.seconds))}</td><td>${esc(DEVICE()[v.device] || '')} · ${esc(v.browser || '')}${v.os ? ' · ' + esc(v.os) : ''}</td>
      <td>${[v.opened ? t('actOpened') : '', v.tryon ? fill(t('actTryon'), { n: v.tryon }) : '', v.photo ? fill(t('actPhoto'), { n: v.photo }) : ''].filter(Boolean).map(esc).join(' · ') || '—'}</td></tr>`).join('');
    return `<div class="bo-body" data-id="${esc(l.id)}">
        <div class="bo-backrow"><button class="btn small" data-a="back">← ${esc(t('pgLinks'))}</button>${statusChip(l)}</div>
        <h3 class="bo-name">${esc(name(l))}</h3>
        <section class="bo-sec bo-top">
          ${l.thumb ? `<img src="${l.thumb}" alt="" width="88" height="88">` : ''}
          <div><p class="muted">${esc(fill(t('createdOn'), { date: fmtDate(l.created) }))}${l.expires ? ` · ${esc(fill(t('expiresOn'), { date: fmtDate(l.expires) }))}` : ''}</p>
            ${interestChip(sm) ? `<p>${interestChip(sm)}</p>` : ''}
            ${l.note ? `<p class="bo-notetxt">${esc(l.note)}</p>` : ''}</div>
        </section>
        ${multi(l) ? `<section class="bo-sec"><h3 class="dr-t">${esc(t('linkVersions'))}<span class="dr-n">${multi(l).filter((v) => !v.off).length}/${multi(l).length}</span></h3>
          <p class="muted tiny">${esc(t('linkVersionsHint'))}</p>
          <ul class="vlist">${multi(l).map((v, i) => `<li>${shot(v, 'vimg')}<div class="vmain"><strong>${esc(v.name)}</strong>
            <label><input type="checkbox" data-vi="${i}"${v.off ? '' : ' checked'}><span>${esc(t('linkVersionVisible'))}</span></label></div></li>`).join('')}</ul></section>` : ''}
        <section class="bo-sec"><h3 class="dr-t">${t('linkUrl')}</h3>
          <input type="url" readonly value="${esc(url)}" data-r="url" aria-label="${esc(t('linkUrl'))}">
          <div class="row"><button class="btn primary" data-a="copy">${t('copyLink')}</button><a class="btn" href="${esc(url)}" target="_blank" rel="noopener">${t('openLink')}</a><button class="btn" data-a="qr">QR</button></div>
          <img class="qr" alt="QR" width="160" height="160" hidden></section>
        <section class="bo-sec"><h3 class="dr-t">${t('statsTitle')}</h3>
          <div class="bo-kv">${kv.map(([v, k]) => `<div class="tile"><b>${esc(v)}</b><span>${esc(k)}</span></div>`).join('')}</div>
          ${sm.first ? `<p class="muted tiny">${esc(fill(t('firstLast'), { first: fmtDateTime(sm.first), last: fmtDateTime(sm.last) }))}</p>` : ''}
          <div class="bo-chart" aria-label="${esc(t('chart14'))}">${days.map((d) => `<i style="height:${Math.round((d.n / max) * 100)}%" title="${esc(fmtDate(d.t))} : ${d.n}"></i>`).join('')}</div>
          <p class="muted tiny">${t('chart14')}</p></section>
        <section class="bo-sec"><h3 class="dr-t">${t('actionsTitle')}</h3>
          <div class="col">
            <button class="btn wide" data-a="toggle">${st === 'active' ? t('linkDisable') : t('linkEnable')}</button>
            <button class="btn wide" data-a="refresh">${t('linkRefresh')}</button>
            <button class="btn wide danger" data-a="delete">${t('linkDelete')}</button></div>
          <p class="muted tiny">${t('linkRefreshNote')}</p></section>
        <section class="bo-sec"><h3 class="dr-t">${t('editTitle')}</h3>
          <form class="auth bo-edit" novalidate>
            <label class="fld"><span>${t('linkLabel')}</span><input type="text" name="label" maxlength="120" value="${esc(l.label || '')}"></label>
            <label class="fld"><span>${t('linkNote')}</span><textarea name="note" maxlength="1000" rows="3">${esc(l.note || '')}</textarea></label>
            <label class="fld"><span>${t('linkExpiry')}</span><input type="date" name="expires" value="${esc(dayInput(l.expires))}"></label>
            <button class="btn primary wide" type="submit">${t('boSave')}</button></form></section>
        <section class="bo-sec"><h3 class="dr-t">${t('historyTitle')}<span class="dr-n">${views.length}</span></h3>
          ${views.length ? `<div class="bo-table"><table><thead><tr><th>${t('hDate')}</th><th>${t('hDuration')}</th><th>${t('hDevice')}</th><th>${t('hActions')}</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="proj-empty">${t('neverOpened')}</p>`}</section>
      </div>`;
  }

  function render() {
    const cur = S.open && S.links.find((l) => l.id === S.open);
    if (S.open && !cur && !S.loading) S.open = null;
    el.innerHTML = S.loading && !S.links.length ? `<div class="bo-body"><p class="muted">${t('loading')}</p></div>` : (cur ? renderDetail(cur) : renderList());
    ctx.setBack(S.open ? () => { S.open = null; render(); } : null); // Échap : retour à la liste
    el.querySelector('.bo-body')?.scrollTo?.(0, 0); el.scrollTop = 0;
  }

  // ---------------- actions ----------------
  const idOf = (n) => n.closest('[data-id]')?.dataset.id;
  async function act(fn, ok) { try { await fn(); if (ok) ui.toast(ok); await load(); } catch (e) { console.warn(e); ui.toast(t('errorGeneric')); } }
  const onClick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, id = S.open || idOf(b), l = S.links.find((x) => x.id === id);
    if (a === 'back') { S.open = null; render(); }
    else if (a === 'open') { S.open = idOf(b); render(); }
    else if (a === 'filter') { S.filter = b.dataset.k; render(); }
    else if (a === 'copy') { try { await navigator.clipboard.writeText(linkUrl(id)); ui.toast(t('linkCopied')); } catch { el.querySelector('[data-r=url]')?.select(); } }
    else if (a === 'qr') { const img = el.querySelector('img.qr'); if (img.hidden) { img.hidden = false; qrDataUrl(linkUrl(id)).then((u) => { img.src = u; }).catch(() => {}); } else img.hidden = true; }
    else if (a === 'toggle' && l) act(() => cloud.links.update(id, { enabled: linkStatus(l) !== 'active' ? true : false }), linkStatus(l) === 'active' ? t('linkDisabledOk') : t('linkEnabledOk'));
    else if (a === 'delete' && l) { S.open = null; S.links = S.links.filter((x) => x.id !== id); render(); ui.undoToast(t('linkDeletedOk'), async () => { try { await cloud.links.remove(id); } catch (err) { console.warn(err); ui.toast(t('errorGeneric')); } load(); }, load); }
    else if (a === 'refresh' && l) {
      // lien à versions : on reprend les MÊMES variantes ; si l'une manque (autre bague ouverte), on ne touche à rien
      const ids = (l.versions || []).map((v) => v.id), found = ui.selectVersions(ids);
      if (found.length !== ids.length) ui.toast(t('versionsMissing'), 6000);
      else if (confirm(t('linkRefreshAsk'))) act(async () => {
        const versions = found.map((v, i) => ({ ...v, off: !!l.versions[i].off })); // les versions désactivées le restent
        const json = await ui.clientPayloadJson(undefined, versions);
        await cloud.links.update(id, { json, ...(versions.length ? { versions: await ui.versionRecords(versions) } : {}) });
      }, t('linkRefreshedOk'));
    }
  };
  const onChange = async (e) => {
    const box = e.target.closest('[data-vi]'); if (!box) return;
    const id = S.open, l = S.links.find((x) => x.id === id), i = Number(box.dataset.vi);
    if (!l) return;
    const versions = l.versions.map((v, k) => { const { off, ...rest } = v; return (k === i ? !box.checked : off) ? { ...rest, off: true } : rest; });
    if (versions.every((v) => v.off)) { box.checked = true; ui.toast(t('linkVersionLast'), 5000); return; }
    box.disabled = true;
    try {
      const cur = await cloud.links.open(id);
      await cloud.links.update(id, { json: setVersionOff(cur.p, i, !box.checked), versions });
      l.versions = versions; ui.toast(t('linkRefreshedOk'));
    } catch (err) { console.warn(err); ui.toast(t('errorGeneric')); }
    const y = el.scrollTop; render(); el.scrollTop = y;
  };
  const onSubmit = (e) => {
    e.preventDefault();
    const f = e.target, id = S.open, d = f.expires.value ? new Date(f.expires.value + 'T23:59:59').getTime() : null;
    act(() => cloud.links.update(id, { label: f.label.value, note: f.note.value, expires: d }), t('boSaved'));
  };
  el.addEventListener('change', onChange); el.addEventListener('click', onClick); el.addEventListener('submit', onSubmit);

  render();
  await load();
  return { destroy() { el.removeEventListener('change', onChange); el.removeEventListener('click', onClick); el.removeEventListener('submit', onSubmit); } };
}
