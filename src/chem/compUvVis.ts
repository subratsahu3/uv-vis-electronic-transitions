import { clamp, cyclicJacobiEigen, gaussian, linspace } from './mathUtils';

export type ChromophoreId =
  | 'butadiene'
  | 'hexatriene'
  | 'benzene'
  | 'naphthalene'
  | 'anthracene'
  | 'acrolein'
  | 'pyridine'
  | 'beta_carotene';

export type SolventId = 'gas' | 'hexane' | 'ethanol' | 'acetonitrile' | 'water';

export interface SolventSpec {
  id: SolventId;
  name: string;
  dielectric: number;
  refractiveIndex: number;
  piStarShiftNm: number; // bathochromic shift for pi->pi*
  nPiStarShiftNm: number; // hypsochromic (blue) shift for n->pi* in polar protic solvents
}

export const SOLVENTS: Record<SolventId, SolventSpec> = {
  gas: { id: 'gas', name: 'Gas Phase (Vacuum)', dielectric: 1.0, refractiveIndex: 1.0, piStarShiftNm: 0, nPiStarShiftNm: 0 },
  hexane: { id: 'hexane', name: 'n-Hexane (Non-polar)', dielectric: 1.89, refractiveIndex: 1.375, piStarShiftNm: 4, nPiStarShiftNm: -2 },
  ethanol: { id: 'ethanol', name: 'Ethanol (Polar Protic)', dielectric: 24.5, refractiveIndex: 1.361, piStarShiftNm: 9, nPiStarShiftNm: -16 },
  acetonitrile: { id: 'acetonitrile', name: 'Acetonitrile (Polar Aprotic)', dielectric: 37.5, refractiveIndex: 1.344, piStarShiftNm: 11, nPiStarShiftNm: -10 },
  water: { id: 'water', name: 'Water (H-bonding)', dielectric: 78.4, refractiveIndex: 1.333, piStarShiftNm: 13, nPiStarShiftNm: -24 },
};

export interface ChromophoreSpec {
  id: ChromophoreId;
  name: string;
  formula: string;
  piElectrons: number;
  betaEv: number; // calibrated effective resonance integral
  hasNonbondingNOrO: boolean;
  nOrbitalOffsetBeta?: number; // energy of n orbital in units of |beta|
  expLambdaMaxNm: number;
  expTransitions: { lambdaNm: number; relAbs: number; label: string }[];
  buildHuckelMatrix: () => { matrix: number[][]; coords: [number, number][] };
}

function buildLinearPolyene(nAtoms: number): { matrix: number[][]; coords: [number, number][] } {
  const M = Array.from({ length: nAtoms }, () => new Array(nAtoms).fill(0));
  const coords: [number, number][] = [];
  for (let i = 0; i < nAtoms; i++) {
    coords.push([i * 1.35, (i % 2) * 0.65]);
    if (i < nAtoms - 1) {
      // Alternating bond strength (bond-length alternation) gives realistic polyene gap!
      const betaScale = i % 2 === 0 ? 1.12 : 0.88;
      M[i][i + 1] = -betaScale;
      M[i + 1][i] = -betaScale;
    }
  }
  return { matrix: M, coords };
}

function buildBenzeneRing(): { matrix: number[][]; coords: [number, number][] } {
  const M = Array.from({ length: 6 }, () => new Array(6).fill(0));
  const coords: [number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    coords.push([1.4 * Math.cos(a), 1.4 * Math.sin(a)]);
    const j = (i + 1) % 6;
    M[i][j] = -1;
    M[j][i] = -1;
  }
  return { matrix: M, coords };
}

function buildAcene(rings: 2 | 3): { matrix: number[][]; coords: [number, number][] } {
  // Naphthalene (10 atoms) or Anthracene (14 atoms)
  const n = rings === 2 ? 10 : 14;
  const M = Array.from({ length: n }, () => new Array(n).fill(0));
  const coords: [number, number][] = Array.from({ length: n }, (_, i) => [
    (i % (rings * 2 + 2)) * 1.2,
    Math.floor(i / (rings * 2 + 2)) * 1.4,
  ]);
  const edges: [number, number][] =
    rings === 2
      ? [
          [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0],
          [4, 6], [6, 7], [7, 8], [8, 9], [9, 5],
        ]
      : [
          [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0],
          [4, 6], [6, 7], [7, 8], [8, 9], [9, 5],
          [7, 10], [10, 11], [11, 12], [12, 13], [13, 8],
        ];
  for (const [u, v] of edges) {
    M[u][v] = -1;
    M[v][u] = -1;
  }
  return { matrix: M, coords };
}

export const CHROMOPHORES: Record<ChromophoreId, ChromophoreSpec> = {
  butadiene: {
    id: 'butadiene',
    name: '1,3-Butadiene',
    formula: 'C4H6',
    piElectrons: 4,
    betaEv: 4.15,
    hasNonbondingNOrO: false,
    expLambdaMaxNm: 217,
    expTransitions: [{ lambdaNm: 217, relAbs: 1.0, label: 'pi -> pi* (HOMO->LUMO)' }],
    buildHuckelMatrix: () => buildLinearPolyene(4),
  },
  hexatriene: {
    id: 'hexatriene',
    name: '1,3,5-Hexatriene',
    formula: 'C6H8',
    piElectrons: 6,
    betaEv: 4.1,
    hasNonbondingNOrO: false,
    expLambdaMaxNm: 258,
    expTransitions: [{ lambdaNm: 258, relAbs: 1.0, label: 'pi -> pi* (HOMO->LUMO)' }],
    buildHuckelMatrix: () => buildLinearPolyene(6),
  },
  benzene: {
    id: 'benzene',
    name: 'Benzene',
    formula: 'C6H6',
    piElectrons: 6,
    betaEv: 2.95,
    hasNonbondingNOrO: false,
    expLambdaMaxNm: 204,
    expTransitions: [
      { lambdaNm: 204, relAbs: 0.85, label: '1A1g -> 1B1u (allowed-like)' },
      { lambdaNm: 256, relAbs: 0.18, label: '1A1g -> 1B2u (vibronically allowed)' },
    ],
    buildHuckelMatrix: buildBenzeneRing,
  },
  naphthalene: {
    id: 'naphthalene',
    name: 'Naphthalene',
    formula: 'C10H8',
    piElectrons: 10,
    betaEv: 3.65,
    hasNonbondingNOrO: false,
    expLambdaMaxNm: 275,
    expTransitions: [
      { lambdaNm: 221, relAbs: 1.0, label: '1Bb (strong)' },
      { lambdaNm: 275, relAbs: 0.45, label: '1La (HOMO->LUMO)' },
      { lambdaNm: 311, relAbs: 0.1, label: '1Lb (weak)' },
    ],
    buildHuckelMatrix: () => buildAcene(2),
  },
  anthracene: {
    id: 'anthracene',
    name: 'Anthracene',
    formula: 'C14H10',
    piElectrons: 14,
    betaEv: 3.95,
    hasNonbondingNOrO: false,
    expLambdaMaxNm: 375,
    expTransitions: [
      { lambdaNm: 252, relAbs: 1.0, label: '1Bb (S0->S3)' },
      { lambdaNm: 356, relAbs: 0.42, label: '1La vibronic' },
      { lambdaNm: 375, relAbs: 0.48, label: '1La (HOMO->LUMO)' },
    ],
    buildHuckelMatrix: () => buildAcene(3),
  },
  acrolein: {
    id: 'acrolein',
    name: 'Acrolein (alpha,beta-Unsaturated Aldehyde)',
    formula: 'CH2=CH-CH=O',
    piElectrons: 4,
    betaEv: 3.9,
    hasNonbondingNOrO: true,
    nOrbitalOffsetBeta: -0.15,
    expLambdaMaxNm: 210,
    expTransitions: [
      { lambdaNm: 210, relAbs: 1.0, label: 'pi -> pi* (strong)' },
      { lambdaNm: 315, relAbs: 0.14, label: 'n -> pi* (weak, symmetry forbidden)' },
    ],
    buildHuckelMatrix: () => {
      const M = Array.from({ length: 4 }, () => new Array(4).fill(0));
      M[0][1] = -1.1; M[1][0] = -1.1;
      M[1][2] = -0.85; M[2][1] = -0.85;
      M[2][3] = -1.06; M[3][2] = -1.06;
      M[3][3] = -0.85; // Oxygen electronegativity alpha_O = alpha + 0.85 beta (lower energy)
      return { matrix: M, coords: [[0, 0], [1.34, 0.5], [2.7, 0], [3.95, 0.5]] };
    },
  },
  pyridine: {
    id: 'pyridine',
    name: 'Pyridine',
    formula: 'C5H5N',
    piElectrons: 6,
    betaEv: 2.95,
    hasNonbondingNOrO: true,
    nOrbitalOffsetBeta: -0.35,
    expLambdaMaxNm: 251,
    expTransitions: [
      { lambdaNm: 251, relAbs: 0.85, label: 'pi -> pi*' },
      { lambdaNm: 270, relAbs: 0.25, label: 'n -> pi* (blue-shifts in water)' },
    ],
    buildHuckelMatrix: () => {
      const { matrix, coords } = buildBenzeneRing();
      matrix[0][0] = -0.5; // Nitrogen heteroatom parameter h_N = 0.5
      return { matrix, coords };
    },
  },
  beta_carotene: {
    id: 'beta_carotene',
    name: 'beta-Carotene (Conjugated Polyene)',
    formula: 'C40H56 (22-pi chain)',
    piElectrons: 22,
    betaEv: 4.05,
    hasNonbondingNOrO: false,
    expLambdaMaxNm: 452,
    expTransitions: [
      { lambdaNm: 425, relAbs: 0.72, label: '0-1 vibronic shoulder' },
      { lambdaNm: 452, relAbs: 1.0, label: 'pi -> pi* (HOMO->LUMO, blue-absorbing!)' },
      { lambdaNm: 480, relAbs: 0.82, label: '0-0 electronic origin' },
    ],
    buildHuckelMatrix: () => buildLinearPolyene(22),
  },
};

export interface MolecularOrbitalLevel {
  index: number; // 1-based
  energyEv: number; // relative to alpha = 0
  betaUnits: number;
  occupation: 0 | 2;
  label: string;
}

export interface ElectronicTransition {
  fromLabel: string;
  toLabel: string;
  type: 'pi -> pi*' | 'n -> pi*';
  deltaEEv: number;
  lambdaGasNm: number;
  lambdaSolvatedNm: number;
  oscillatorStrength: number;
}

export interface CompUvVisResult {
  orbitals: MolecularOrbitalLevel[];
  homoIndex: number;
  lumoIndex: number;
  homoLumoGapEv: number;
  transitions: ElectronicTransition[];
  wavelengthsNm: number[];
  predictedAbsorbance: number[];
  experimentalAbsorbance: number[];
  lambdaMaxPredNm: number;
}

export function computeElectronicTransitions(
  chromophoreId: ChromophoreId,
  solventId: SolventId,
  fwhmNm = 28
): CompUvVisResult {
  const chrom = CHROMOPHORES[chromophoreId];
  const solvent = SOLVENTS[solventId];
  const { matrix, coords } = chrom.buildHuckelMatrix();

  const { eigenvalues, eigenvectors } = cyclicJacobiEigen(matrix, 60, 1e-10);
  // Eigenvalues are sorted ascending; with beta < 0, H_ij = -betaScale => lowest energy is most negative eigenvalue
  const nOrbitals = eigenvalues.length;
  const occCount = Math.floor(chrom.piElectrons / 2);

  const orbitals: MolecularOrbitalLevel[] = eigenvalues.map((ev, i) => {
    const energyEv = ev * chrom.betaEv;
    let label = `MO ${i + 1}`;
    if (i === occCount - 1) label = 'HOMO';
    else if (i === occCount - 2) label = 'HOMO-1';
    else if (i === occCount) label = 'LUMO';
    else if (i === occCount + 1) label = 'LUMO+1';

    return {
      index: i + 1,
      energyEv,
      betaUnits: ev,
      occupation: i < occCount ? 2 : 0,
      label,
    };
  });

  const homo = orbitals[occCount - 1];
  const lumo = orbitals[occCount];
  const gapEv = Math.max(0.1, lumo.energyEv - homo.energyEv);

  // Compute pi -> pi* transitions among top 2 occupied and bottom 2 virtual orbitals
  const transitions: ElectronicTransition[] = [];
  const occStart = Math.max(0, occCount - 2);
  const virtEnd = Math.min(nOrbitals - 1, occCount + 1);

  for (let i = occCount - 1; i >= occStart; i--) {
    for (let a = occCount; a <= virtEnd; a++) {
      const dE = Math.max(0.2, orbitals[a].energyEv - orbitals[i].energyEv);
      const lambdaGas = 1239.84193 / dE;
      // Transition dipole moment sum_u c_iu * c_au * r_u
      let mx = 0;
      let my = 0;
      for (let u = 0; u < nOrbitals; u++) {
        const prod = eigenvectors[u][i] * eigenvectors[u][a];
        mx += prod * coords[u][0];
        my += prod * coords[u][1];
      }
      const mu2 = mx * mx + my * my;
      const fOsc = clamp(0.0875 * dE * mu2, 0.005, 1.8);
      const lambdaSolv = clamp(lambdaGas + solvent.piStarShiftNm, 150, 850);

      transitions.push({
        fromLabel: orbitals[i].label,
        toLabel: orbitals[a].label,
        type: 'pi -> pi*',
        deltaEEv: dE,
        lambdaGasNm: lambdaGas,
        lambdaSolvatedNm: lambdaSolv,
        oscillatorStrength: fOsc,
      });
    }
  }

  // Optional n -> pi* transition for heteroatom lone pairs
  if (chrom.hasNonbondingNOrO) {
    const nEnergyEv = (chrom.nOrbitalOffsetBeta ?? -0.25) * chrom.betaEv;
    const dE = Math.max(0.2, lumo.energyEv - nEnergyEv);
    const lambdaGas = 1239.84193 / dE;
    const lambdaSolv = clamp(lambdaGas + solvent.nPiStarShiftNm, 150, 850);
    transitions.push({
      fromLabel: 'n (Lone Pair)',
      toLabel: 'LUMO (pi*)',
      type: 'n -> pi*',
      deltaEEv: dE,
      lambdaGasNm: lambdaGas,
      lambdaSolvatedNm: lambdaSolv,
      oscillatorStrength: 0.035,
    });
  }

  transitions.sort((a, b) => b.oscillatorStrength - a.oscillatorStrength);

  const wavelengthsNm = linspace(180, 620, 441);
  const predictedAbsorbance = wavelengthsNm.map((wl) => {
    let sum = 0;
    for (const tr of transitions) {
      sum += tr.oscillatorStrength * gaussian(wl, tr.lambdaSolvatedNm, fwhmNm);
    }
    return sum;
  });

  // Normalize predicted spectrum peak to ~1.0 for direct spectral comparison
  const maxPred = Math.max(1e-6, ...predictedAbsorbance);
  const normPred = predictedAbsorbance.map((v) => v / maxPred);

  const experimentalAbsorbance = wavelengthsNm.map((wl) => {
    let sum = 0;
    for (const ex of chrom.expTransitions) {
      sum += ex.relAbs * gaussian(wl, ex.lambdaNm, fwhmNm);
    }
    return sum;
  });

  let maxIdx = 0;
  for (let i = 1; i < normPred.length; i++) {
    if (normPred[i] > normPred[maxIdx]) maxIdx = i;
  }

  return {
    orbitals,
    homoIndex: occCount - 1,
    lumoIndex: occCount,
    homoLumoGapEv: gapEv,
    transitions,
    wavelengthsNm,
    predictedAbsorbance: normPred,
    experimentalAbsorbance,
    lambdaMaxPredNm: wavelengthsNm[maxIdx],
  };
}
