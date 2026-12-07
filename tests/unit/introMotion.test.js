import { describe, it, expect } from 'vitest';
import { smoother, orbitAt, SPIN } from '../../src/intro/motion.js';

const from = { theta: 0, phi: 1.28, radius: 100 }, to = { theta: 0.77, phi: 1.1, radius: 60 };
const frames = Array.from({ length: 151 }, (_, i) => orbitAt(smoother(i / 150), from, to));
const seen = frames.map((f) => f.ringY - f.theta); // rotation de la bague telle qu'on la voit
const steps = seen.slice(1).map((v, i) => v - seen[i]);

describe('mouvement de l’ouverture de l’écrin', () => {
  it('la bague tourne toujours dans le même sens', () => { expect(Math.min(...steps)).toBeGreaterThanOrEqual(-1e-12); });
  it('sans à-coup : la vitesse varie très peu d’une image à l’autre', () => {
    const jerk = steps.slice(1).map((v, i) => Math.abs(v - steps[i]));
    expect(Math.max(...jerk)).toBeLessThan(0.0005);
    expect(steps[0]).toBeLessThan(0.0001);
    expect(steps.at(-1)).toBeLessThan(0.0001);
  });
  it('rotation totale prévue, arrivée exacte sur la vue d’accueil', () => {
    expect(seen.at(-1) - seen[0]).toBeCloseTo(SPIN, 10);
    const end = frames.at(-1);
    expect(end.theta).toBeCloseTo(to.theta, 10);
    expect([end.phi, end.radius, Math.abs(end.ringY)]).toEqual([to.phi, to.radius, 0]);
  });
  it('tourne par le plus court chemin', () => {
    expect(orbitAt(0.5, { ...from, theta: 3 }, { ...to, theta: -3 }).theta).toBeCloseTo(Math.PI, 5);
  });
});
