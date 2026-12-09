import { describe, it, expect } from 'vitest';
import { smoother, orbitAt } from '../../src/intro/motion.js';

// départ : de face (azimut 0) ; arrivée : vue d'accueil en 3/4
const from = { theta: 0, phi: 1.28, radius: 100 }, to = { theta: 0.77, phi: 1.1, radius: 60 };
const frames = Array.from({ length: 151 }, (_, i) => orbitAt(smoother(i / 150), from, to));
const seen = frames.map((f) => f.ringY - f.theta); // orientation de la bague par rapport à la caméra
const steps = seen.slice(1).map((v, i) => v - seen[i]);

describe('mouvement de l’ouverture de l’écrin', () => {
  it('la bague est de face à l’ouverture', () => { expect(seen[0]).toBe(0); expect(frames[0].ringY).toBe(0); });
  it('elle ne tourne jamais à l’envers : un seul mouvement vers le 3/4', () => { expect(Math.max(...steps)).toBeLessThanOrEqual(1e-12); });
  it('sans à-coup : la vitesse varie très peu d’une image à l’autre', () => {
    const jerk = steps.slice(1).map((v, i) => Math.abs(v - steps[i]));
    expect(Math.max(...jerk)).toBeLessThan(0.0005);
    expect(Math.abs(steps[0])).toBeLessThan(0.0001);
    expect(Math.abs(steps.at(-1))).toBeLessThan(0.0001);
  });
  it('arrive exactement sur la vue d’accueil (3/4), bague dans sa pose d’origine', () => {
    const end = frames.at(-1);
    expect(end.theta).toBeCloseTo(to.theta, 10);
    expect([end.phi, end.radius, end.ringY]).toEqual([to.phi, to.radius, 0]);
    expect(seen.at(-1)).toBeCloseTo(-to.theta, 10);
  });
  it('tourne par le plus court chemin', () => {
    expect(orbitAt(0.5, { ...from, theta: 3 }, { ...to, theta: -3 }).theta).toBeCloseTo(Math.PI, 5);
  });
});
