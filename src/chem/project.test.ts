import { describe, expect, it } from 'vitest';
import { computeElectronicTransitions } from './compUvVis';

describe('Computational UV-Vis Transitions', () => {
  it('reproduces conjugated polyene HOMO-LUMO gap reduction', () => {
    const butadiene = computeElectronicTransitions('butadiene', 'gas');
    const hexatriene = computeElectronicTransitions('hexatriene', 'gas');
    expect(hexatriene.homoLumoGapEv).toBeLessThan(butadiene.homoLumoGapEv);
  });
});
