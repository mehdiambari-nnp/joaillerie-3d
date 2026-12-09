import { describe, it, expect } from 'vitest';
import { projectFields, readProject } from '../../src/cloud/projectDoc.js';

const meta = {
  id: 'p1', name: 'Solitaire', modelName: 'bague.fbx', modelId: 'bague.fbx', thumb: 'data:image/jpeg;base64,AA',
  options: { scale: 10, up: 'z' }, config: { v: 1, assign: { a: { m: 'rose' } }, hidden: ['b'], variants: [{ id: 'v1', name: 'Rose' }], light: { n: 1.4, x: 1 } },
  env: 'studio', envRot: 30,
};

describe('document Firestore d’un projet', () => {
  it('enregistre la configuration et les options (régression du 25/11 : elles étaient perdues)', () => {
    const f = projectFields(meta, 'h123');
    expect(typeof f.config).toBe('string');
    expect(typeof f.options).toBe('string');
    expect(f.modelHash).toBe('h123');
    expect(f.id).toBeUndefined();
  });
  it('aller-retour : la bague rouverte retrouve sa configuration', () => {
    const back = readProject('p1', projectFields(meta, 'h123'));
    expect(back.config).toEqual(meta.config);
    expect(back.options).toEqual(meta.options);
    expect(back.env).toBe('studio');
    expect(back.id).toBe('p1');
  });
  it('sans nouvelle vignette, l’ancienne est conservée', () => {
    expect(projectFields({ ...meta, thumb: null }, 'h', { thumb: 'ancienne' }).thumb).toBe('ancienne');
  });
  it('document ancien sans configuration : objets vides, pas d’erreur', () => {
    expect(readProject('x', { name: 'n' })).toMatchObject({ config: {}, options: {} });
  });
});
