export type Timing = 'acquisition' | 'travaux' | 'fin';

export interface Lot {
  id: string;
  label: string;
  surface: number;
  prixParM2: number;
  forfait: number;
}

export interface CostLine {
  id: string;
  label: string;
  amount: number;
  timing: Timing;
}

export interface BilanInputs {
  nom: string;
  horizonMois: number;
  travauxDebut: number;
  travauxDuree: number;
  ventesDebut: number;
  ventesFin: number;
  prixTerrain: number;
  droitsMutationPct: number;
  demolition: number;
  surfaceHabitable: number;
  coutTravaux: number;
  aleasPct: number;
  honorairesPct: number;
  taxeAmenagement: number;
  fraisComPct: number;
  fraisGenerauxPct: number;
  apport: number;
  empruntMax: number;
  tauxAnnuel: number;
  lots: Lot[];
  coutsLibres: CostLine[];
}

export interface CostBreakdown {
  foncier: number;
  travaux: number;
  taxes: number;
  commercialisation: number;
  fraisFinanciers: number;
}

export interface Trimestre {
  recettes: number;
  couts: number;
  interets: number;
  tirageEmprunt: number;
  emprunt: number;
  appelCapital: number;
  cash: number;
}

export interface SimResult {
  nTrimestres: number;
  trimestres: Trimestre[];
  caTotal: number;
  lotsCA: number[];
  couts: CostBreakdown;
  coutTotal: number;
  marge: number;
  margePctCA: number;
  apportInvesti: number;
  rentabiliteApport: number | null;
  triAnnuel: number | null;
}

export function lotCA(lot: Lot): number {
  return lot.surface * lot.prixParM2 + lot.forfait;
}

export function defaultInputs(): BilanInputs {
  return {
    nom: 'Opération exemple — 20 logements',
    horizonMois: 36,
    travauxDebut: 3,
    travauxDuree: 18,
    ventesDebut: 6,
    ventesFin: 30,
    prixTerrain: 1_200_000,
    droitsMutationPct: 7.5,
    demolition: 0,
    surfaceHabitable: 1500,
    coutTravaux: 3_600_000,
    aleasPct: 3,
    honorairesPct: 12,
    taxeAmenagement: 150_000,
    fraisComPct: 4.5,
    fraisGenerauxPct: 2,
    apport: 1_500_000,
    empruntMax: 5_000_000,
    tauxAnnuel: 4.5,
    lots: [
      { id: 'lot-1', label: 'Logements T2', surface: 620, prixParM2: 4800, forfait: 0 },
      { id: 'lot-2', label: 'Logements T3', surface: 880, prixParM2: 4500, forfait: 0 },
      { id: 'lot-3', label: 'Parkings (20 places)', surface: 0, prixParM2: 0, forfait: 500_000 },
    ],
    coutsLibres: [],
  };
}

function zeroArray(n: number): number[] {
  return Array.from({ length: n }, () => 0);
}

function spreadMensuel(total: number, debut: number, fin: number, horizon: number): number[] {
  const arr = zeroArray(horizon);
  const duree = Math.max(1, fin - debut);
  const parMois = total / duree;
  for (let m = Math.max(0, debut); m < Math.min(horizon, fin); m++) {
    arr[m] += parMois;
  }
  return arr;
}

function versTrimestres(mensuel: number[]): number[] {
  const n = Math.ceil(mensuel.length / 3);
  const tri = zeroArray(n);
  mensuel.forEach((v, m) => {
    tri[Math.floor(m / 3)] += v;
  });
  return tri;
}

function irr(cashflows: number[]): number | null {
  const npv = (r: number) =>
    cashflows.reduce((s, cf, i) => s + cf / Math.pow(1 + r, i), 0);
  let lo = -0.9999;
  let hi = 10;
  let flo = npv(lo);
  const fhi = npv(hi);
  if (!isFinite(flo) || !isFinite(fhi) || flo * fhi > 0) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const fm = npv(mid);
    if (flo * fm <= 0) hi = mid;
    else {
      lo = mid;
      flo = fm;
    }
  }
  return (lo + hi) / 2;
}

export interface SimOptions {
  prixCoef?: number;
  travauxCoef?: number;
}

export function simulate(inputs: BilanInputs, opts: SimOptions = {}): SimResult {
  const prixCoef = opts.prixCoef ?? 1;
  const travauxCoef = opts.travauxCoef ?? 1;
  const horizon = Math.max(3, Math.round(inputs.horizonMois));
  const n = Math.ceil(horizon / 3);

  const lotsCAList = inputs.lots.map((l) => lotCA(l) * prixCoef);
  const caTotal = lotsCAList.reduce((a, b) => a + b, 0);

  const foncier = inputs.prixTerrain * (1 + inputs.droitsMutationPct / 100) + inputs.demolition;
  const travauxBase = inputs.coutTravaux * travauxCoef * (1 + inputs.aleasPct / 100 + inputs.honorairesPct / 100);
  const taxes = inputs.taxeAmenagement;
  const fraisCom = caTotal * (inputs.fraisComPct / 100);
  const fraisGen = caTotal * (inputs.fraisGenerauxPct / 100);

  const mTravaux = spreadMensuel(travauxBase, inputs.travauxDebut, inputs.travauxDebut + inputs.travauxDuree, horizon);
  const mRecettes = spreadMensuel(caTotal, inputs.ventesDebut, Math.max(inputs.ventesDebut + 1, inputs.ventesFin), horizon);
  const mFraisCom = spreadMensuel(fraisCom, inputs.ventesDebut, Math.max(inputs.ventesDebut + 1, inputs.ventesFin), horizon);
  const mFraisGen = zeroArray(horizon).map(() => fraisGen / horizon);

  const mFoncier = zeroArray(horizon);
  mFoncier[0] += foncier;
  const mTaxes = zeroArray(horizon);
  const mTaxe = Math.min(horizon - 1, inputs.travauxDebut + inputs.travauxDuree);
  mTaxes[mTaxe] += taxes;

  for (const l of inputs.coutsLibres) {
    const montant = l.amount;
    if (l.timing === 'acquisition') mFoncier[0] += montant;
    else if (l.timing === 'fin') mTaxes[mTaxe] += montant;
    else for (let m = Math.max(0, inputs.travauxDebut); m < Math.min(horizon, inputs.travauxDebut + inputs.travauxDuree); m++) mTravaux[m] += montant / inputs.travauxDuree;
  }

  const qTravaux = versTrimestres(mTravaux);
  const qFoncier = versTrimestres(mFoncier);
  const qTaxes = versTrimestres(mTaxes);
  const qFraisCom = versTrimestres(mFraisCom);
  const qFraisGen = versTrimestres(mFraisGen);
  const qRecettes = versTrimestres(mRecettes);

  const tauxTrim = inputs.tauxAnnuel / 100 / 4;
  const trimestres: Trimestre[] = [];
  let cash = 0;
  let emprunt = 0;
  let apportInvesti = 0;

  for (let q = 0; q < n; q++) {
    const interets = emprunt * tauxTrim;
    const couts = qFoncier[q] + qTravaux[q] + qTaxes[q] + qFraisCom[q] + qFraisGen[q];
    const recettes = qRecettes[q];
    cash += recettes - couts - interets;

    let tirage = 0;
    let appel = 0;
    if (cash < 0) {
      const besoin = -cash;
      const apportDispo = Math.max(0, inputs.apport - apportInvesti);
      const apportUtilise = Math.min(besoin, apportDispo);
      apportInvesti += apportUtilise;
      appel += apportUtilise;
      cash += apportUtilise;
    }
    if (cash < 0) {
      const besoin = -cash;
      tirage = Math.min(besoin, inputs.empruntMax - emprunt);
      tirage = Math.max(0, tirage);
      emprunt += tirage;
      cash += tirage;
    }
    if (cash < 0) {
      appel += -cash;
      apportInvesti += -cash;
      cash = 0;
    }
    if (cash > 0 && emprunt > 0) {
      const remb = Math.min(cash, emprunt);
      emprunt -= remb;
      cash -= remb;
    }

    trimestres.push({
      recettes,
      couts: couts + interets,
      interets,
      tirageEmprunt: tirage,
      emprunt,
      appelCapital: appel,
      cash,
    });
  }

  const dernier = trimestres[n - 1];
  let finalEquity = dernier ? dernier.cash - dernier.emprunt : 0;
  if (finalEquity < 0) {
    dernier.appelCapital += -finalEquity;
    apportInvesti += -finalEquity;
    finalEquity = 0;
  }

  const equityCF: number[] = trimestres.map((t) => -t.appelCapital);
  equityCF[n - 1] += finalEquity;
  const triTrim = irr(equityCF);
  const triAnnuel = triTrim !== null ? Math.pow(1 + triTrim, 4) - 1 : null;

  const coutsBreakdown: CostBreakdown = {
    foncier: qFoncier.reduce((a, b) => a + b, 0),
    travaux: qTravaux.reduce((a, b) => a + b, 0),
    taxes: qTaxes.reduce((a, b) => a + b, 0),
    commercialisation: qFraisCom.reduce((a, b) => a + b, 0) + qFraisGen.reduce((a, b) => a + b, 0),
    fraisFinanciers: trimestres.reduce((a, t) => a + t.interets, 0),
  };
  const coutTotal = Object.values(coutsBreakdown).reduce((a, b) => a + b, 0);
  const marge = caTotal - coutTotal;

  return {
    nTrimestres: n,
    trimestres,
    caTotal,
    lotsCA: lotsCAList,
    couts: coutsBreakdown,
    coutTotal,
    marge,
    margePctCA: caTotal > 0 ? (marge / caTotal) * 100 : 0,
    apportInvesti,
    rentabiliteApport: apportInvesti > 0 ? (marge / apportInvesti) * 100 : null,
    triAnnuel,
  };
}

export const DELTAS_PRIX = [-10, -5, 0, 5, 10];
export const DELTAS_COUTS = [-5, 0, 5, 10];

export function computeSensibilite(
  inputs: BilanInputs,
): { prix: number; cout: number; margePctCA: number }[][] {
  return DELTAS_PRIX.map((dp) =>
    DELTAS_COUTS.map((dc) => {
      const res = simulate(inputs, {
        prixCoef: 1 + dp / 100,
        travauxCoef: 1 + dc / 100,
      });
      return { prix: dp, cout: dc, margePctCA: res.margePctCA };
    }),
  );
}
