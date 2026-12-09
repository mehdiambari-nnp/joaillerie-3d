// Mouvement de l'ouverture de l'écrin, en fonctions pures du temps : la bague est de FACE quand l'écrin s'ouvre ; la caméra
// suit un arc autour de l'axe vertical, sans cassure, jusqu'à la vue d'accueil (3/4). La bague, elle, ne tourne pas sur elle-même :
// vue de face au départ, elle finit exactement dans sa pose d'origine.

/** Départ et arrivée en douceur, vitesse ET accélération continues (pas de « coin » au milieu). */
export const smoother = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * k * (k * (6 * k - 15) + 10); };

/**
 * @param {number} k progression 0 → 1
 * @param {{theta:number, phi:number, radius:number}} from vue de départ (coordonnées sphériques autour de la cible)
 * @param {{theta:number, phi:number, radius:number}} to vue d'arrivée
 * @returns {{theta:number, phi:number, radius:number, ringY:number}} caméra et rotation de la bague (toujours 0 : de face au départ)
 */
export function orbitAt(k, from, to) {
  const turn = Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta)); // plus court chemin
  const mix = (a, b) => a + (b - a) * k;
  return { theta: from.theta + turn * k, phi: mix(from.phi, to.phi), radius: mix(from.radius, to.radius), ringY: 0 };
}
