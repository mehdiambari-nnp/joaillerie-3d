// Document Firestore d'un projet : la configuration et les options d'import y sont enregistrées en JSON (chaînes), relues à l'ouverture.
// Isolé pour être testé : une ligne mal commentée avait empêché leur enregistrement (voir tests/unit/projectDoc.test.js).

/** Champs enregistrés pour un projet (hors dates, auteur et droits, ajoutés par `save`). `old` : document déjà présent, s'il existe. */
export function projectFields(meta, modelHash, old = null) {
  const { id, config, options, ...rest } = meta; // eslint-disable-line no-unused-vars
  return {
    ...rest,
    thumb: rest.thumb || old?.thumb || null, // capture impossible : l'ancienne vignette est conservée
    modelHash,
    options: JSON.stringify(options || {}),
    config: JSON.stringify(config || {}),
  };
}

/** Projet relu depuis son document : configuration et options redeviennent des objets. */
export function readProject(id, data) {
  const { config, options, ...rest } = data;
  return { id, ...rest, config: JSON.parse(config || '{}'), options: JSON.parse(options || '{}') };
}
