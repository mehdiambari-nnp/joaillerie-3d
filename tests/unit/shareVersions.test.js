import { describe, it, expect } from 'vitest';
import { sharePayload, parseShareJson, parseShareHash, buildShareUrl, cleanVariants, setVersionOff, MAX_VERSIONS } from '../../src/state/store.js';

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

// Liens générés par la version en production AVANT les versions multiples (0.10.2) et figés tels quels : un lien déjà envoyé à un
// client doit toujours s'ouvrir à l'identique. NE PAS régénérer ces chaînes : si ce test échoue, c'est la lecture qui a cassé.
describe('liens déjà envoyés', () => {
  const OLD_JSON = "{\"v\":1,\"model\":\"MAQUETTE_GEMV.fbx\",\"a\":[[[\"p01\"],\"custom\",\"hammered\",\"#3355aa\"],[[\"p02\",\"p03\",\"p05\"],\"green-emerald\"],[[\"p04\",\"p06\",\"p07\",\"p08\",\"p09\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\"],\"rose\",\"hammered\"]],\"e\":\"joaillier\",\"r\":90,\"h\":[\"p04\"],\"i\":[1.3,1.1],\"k\":1}";
  const OLD_HASH = "#c=N4IgbiBcCMA0IFsD2ATApgGyiAsgQQEUBVAUQBUySB9AcRJwDUA6AMwCMAPEeAQygG1BIAA4AGaCAC68AMYBXAM4AXJAm4gAFjwQI0AJzQp1AYgDMpgKwWefaULEAmdWNPPRFqfADmBtADsAWjRdPR4MIzt+EVEAFjcANjcAdjcADjcATmdoUWyJeGFoJwLoVxK4ko8SxJKUgod8kQdiprKmiqaqppqmlOkQPSQFNHUtHX1DKX6RyBAAKyQeAEsMDCX9dT0oDNF4DQFouP6lgWgmU1gz6H6AayhoAF8gA";
  it('lien court / suivi et lien long : même configuration, sans carrousel', () => {
    for (const r of [parseShareJson(OLD_JSON), parseShareHash(OLD_HASH)]) {
      expect(r.client).toBe(true);
      expect(r.versions).toBeNull();
      expect(r.hidden).toEqual(['p04']);
      expect(r.light).toEqual({ n: 1.3, x: 1.1 });
      expect(r.envRot).toBe(90);
      expect(Object.keys(r.assign)).toHaveLength(24);
      expect(Object.values(r.assign).filter((a) => a.m === 'rose' && a.f === 'hammered').length).toBeGreaterThan(0);
      expect(Object.values(r.assign).filter((a) => a.m === 'custom' && a.c === '#3355aa')).toHaveLength(1);
      expect(Object.values(r.assign).filter((a) => a.m === 'green-emerald').length).toBeGreaterThan(0);
    }
  });
});

describe('versions d’un lien activées ou désactivées', () => {
  const json = JSON.stringify(sharePayload({ ...opts, versions: [v('A', 'yellow'), v('B', 'rose', { light: { n: 1.5, x: 1 } }), v('C', 'platinum')] }));
  it('désactiver la première : la suivante devient la configuration de base', () => {
    const r = parseShareJson(setVersionOff(json, 0, true));
    expect(r.versions.map((x) => x.name)).toEqual(['B', 'C']);
    expect(r.assign.p1.m).toBe('rose');
    expect(r.light).toEqual({ n: 1.5, x: 1 });
  });
  it('une seule active : pas de carrousel ; on peut tout réactiver', () => {
    const one = setVersionOff(setVersionOff(json, 0, true), 1, true);
    expect(parseShareJson(one).versions).toBeNull();
    expect(parseShareJson(one).assign.p1.m).toBe('platinum');
    expect(parseShareJson(setVersionOff(setVersionOff(one, 0, false), 1, false)).versions).toHaveLength(3);
  });
  it('impossible de tout désactiver', () => {
    const one = setVersionOff(setVersionOff(json, 0, true), 1, true);
    expect(() => setVersionOff(one, 2, true)).toThrow();
  });
});
