// Mouvement de l'ouverture de l'écrin, en fonctions pures du temps : la caméra suit un arc autour de l'axe vertical et la bague
// tourne sur la MÊME progression qu'elle, pour que la rotation vue à l'écran aille toujours dans le même sens, sans cassure.

/** Départ et arrivée en douceur, vitesse ET accélération continues (pas de « coin » au milieu). */
export const smoother = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * k * (k * (6 * k - 15) + 10); };

export const SPIN = 1.6; // rotation de la bague vue à l'écran (radians)

/**
 * @param {number} k progression 0 → 1
 * @param {{theta:number, phi:number, radius:number}} from vue de départ (coordonnées sphériques autour de la cible)
 * @param {{theta:number, phi:number, radius:number}} to vue d'arrivée
 * @returns {{theta:number, phi:number, radius:number, ringY:number}} caméra et rotation de la bague
 */
export function orbitAt(k, from, to) {
  const turn = Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta)); // plus court chemin
  const mix = (a, b) => a + (b - a) * k;
  return { theta: from.theta + turn * k, phi: mix(from.phi, to.phi), radius: mix(from.radius, to.radius), ringY: -(1 - k) * (SPIN + turn) };
}
