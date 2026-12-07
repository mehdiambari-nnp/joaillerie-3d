import { describe, it, expect } from 'vitest';
import { sharePayload, parseShareJson, parseShareHash, buildShareUrl, cleanVariants, MAX_VERSIONS } from '../../src/state/store.js';

const opts = { modelId: 'm', assign: { p1: { m: 'yellow', f: 'polish' } }, env: 'studio', envRot: 0, hidden: [], client: true };
const v = (name, m, extra = {}) => ({ name, assign: { p1: { m, f: 'polish' } }, hidden: [], light: null, ...extra });
const read = (o) => parseShareJson(JSON.stringify(sharePayload(o)));

describe('lien à plusieurs versions', () => {
  it('aller-retour : noms, matières, pièces masquées, éclairage', () => {
    const r = read({ ...opts, versions: [v('Or jaune', 'yellow'), v('Platine', 'platinum', { hidden: ['p2'], light: { n: 1.5, x: 1 } })] });
    expect(r.versions.map((x) => x.name)).toEqual(['Or jaune', 'Platine']);
    expect(r.versions[1].assign.p1.m).toBe('platinum');
    expect(r.versions[1].hidden).toEqual(['p2']);
    expect(r.versions[1].light).toEqual({ n: 1.5, x: 1 });
  });
  it('lien long (#c=) : les versions suivent', () => {
    const url = buildShareUrl('https://x/', { ...opts, versions: [v('A', 'yellow'), v('B', 'rose')] });
    expect(parseShareHash(new URL(url).hash).versions).toHaveLength(2);
  });
  it('lien sans versions (déjà envoyé) ou à une seule : pas de carrousel', () => {
    expect(read(opts).versions).toBeNull();
    expect(read({ ...opts, versions: [v('A', 'yellow')] }).versions).toBeNull();
  });
  it('contenu non fiable : borné et filtré', () => {
    const p = sharePayload(opts);
    p.vs = [...Array.from({ length: 20 }, (_, i) => ({ n: 'x'.repeat(200) + i, a: [], h: [1, 'p1'] })), null, { n: 'sans a' }];
    const r = parseShareJson(JSON.stringify(p));
    expect(r.versions).toHaveLength(MAX_VERSIONS);
    expect(r.versions[0].name).toHaveLength(40);
    expect(r.versions[0].hidden).toEqual(['p1']);
  });
});

describe('variantes montrées au client', () => {
  it('le réglage est conservé avec le projet, uniquement s’il est activé', () => {
    const r = cleanVariants([{ id: 'a', name: 'A', snap: {}, shown: true }, { id: 'b', name: 'B', snap: {}, shown: 'oui' }]);
    expect(r.map((v) => v.shown)).toEqual([true, undefined]);
  });
});
