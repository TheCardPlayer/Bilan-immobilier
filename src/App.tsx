import { useEffect, useMemo, useRef, useState } from 'react';
import {
  computeSensibilite,
  defaultInputs,
  lotCA,
  simulate,
  type BilanInputs,
  type CostLine,
  type Lot,
  type Timing,
} from './model';
import { fmtEuro, fmtNombre, fmtPct } from './format';
import { Card, NumberField, SelectField, TextField } from './components/Fields';
import { CashflowChart, PieChart, type Slice } from './components/Charts';

const STORAGE_KEY = 'bilan-promo-v1';

function loadInputs(): BilanInputs {
  const base = defaultInputs();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw) as Partial<BilanInputs>;
    return { ...base, ...saved };
  } catch {
    return base;
  }
}

function uid(): string {
  return `id-${Math.random().toString(36).slice(2, 9)}`;
}

const TIMING_OPTIONS: { value: Timing; label: string }[] = [
  { value: 'acquisition', label: "À l'acquisition" },
  { value: 'travaux', label: 'Pendant les travaux' },
  { value: 'fin', label: 'Fin des travaux' },
];

export default function App() {
  const [inputs, setInputs] = useState<BilanInputs>(loadInputs);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(inputs));
  }, [inputs]);

  const res = useMemo(() => simulate(inputs), [inputs]);
  const sensibilite = useMemo(() => computeSensibilite(inputs), [inputs]);

  const set = <K extends keyof BilanInputs>(key: K, value: BilanInputs[K]) =>
    setInputs((prev) => ({ ...prev, [key]: value }));

  const updateLot = (id: string, patch: Partial<Lot>) =>
    setInputs((prev) => ({
      ...prev,
      lots: prev.lots.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));

  const addLot = () =>
    setInputs((prev) => ({
      ...prev,
      lots: [...prev.lots, { id: uid(), label: 'Nouveau lot', surface: 0, prixParM2: 0, forfait: 0 }],
    }));

  const removeLot = (id: string) =>
    setInputs((prev) => ({ ...prev, lots: prev.lots.filter((l) => l.id !== id) }));

  const updateCout = (id: string, patch: Partial<CostLine>) =>
    setInputs((prev) => ({
      ...prev,
      coutsLibres: prev.coutsLibres.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));

  const addCout = () =>
    setInputs((prev) => ({
      ...prev,
      coutsLibres: [
        ...prev.coutsLibres,
        { id: uid(), label: 'Coût complémentaire', amount: 0, timing: 'travaux' as Timing },
      ],
    }));

  const removeCout = (id: string) =>
    setInputs((prev) => ({ ...prev, coutsLibres: prev.coutsLibres.filter((c) => c.id !== id) }));

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(inputs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bilan-${inputs.nom.replace(/[^\w-]+/g, '-').toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result)) as Partial<BilanInputs>;
        setInputs((prev) => ({ ...defaultInputs(), ...prev, ...data }));
      } catch {
        alert('Fichier JSON invalide.');
      }
    };
    reader.readAsText(file);
  };

  const surfaceTotale = inputs.lots.reduce((s, l) => s + l.surface, 0);

  const pieData: Slice[] = [
    { label: 'Foncier & acquisition', value: res.couts.foncier, color: '#0e7490' },
    { label: 'Travaux, aléas & honoraires', value: res.couts.travaux, color: '#2563eb' },
    { label: 'Taxes', value: res.couts.taxes, color: '#7c3aed' },
    { label: 'Commercialisation & frais généraux', value: res.couts.commercialisation, color: '#d97706' },
    { label: 'Frais financiers', value: res.couts.fraisFinanciers, color: '#dc2626' },
  ].filter((s) => s.value > 0);

  const margeClass = (v: number) => (v < 0 ? 'neg' : v < 10 ? 'warn' : 'pos');

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>Bilan de promotion immobilière</h1>
          <p className="header-sub">{inputs.nom}</p>
        </div>
        <div className="toolbar no-print">
          <button onClick={exportJson}>Exporter JSON</button>
          <button onClick={() => fileRef.current?.click()}>Importer JSON</button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])}
          />
          <button onClick={() => window.print()}>Imprimer</button>
          <button
            className="danger"
            onClick={() => confirm('Réinitialiser toutes les hypothèses ?') && setInputs(defaultInputs())}
          >
            Réinitialiser
          </button>
        </div>
      </header>

      <div className="kpis">
        <div className="kpi">
          <span className="kpi-label">Chiffre d'affaires</span>
          <span className="kpi-value">{fmtEuro(res.caTotal)}</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Coûts totaux</span>
          <span className="kpi-value">{fmtEuro(res.coutTotal)}</span>
        </div>
        <div className={`kpi ${margeClass(res.margePctCA)}`}>
          <span className="kpi-label">Marge promoteur</span>
          <span className="kpi-value">{fmtEuro(res.marge)}</span>
          <span className="kpi-sub">{fmtPct(res.margePctCA)} du CA</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Apport investi</span>
          <span className="kpi-value">{fmtEuro(res.apportInvesti)}</span>
          {res.rentabiliteApport !== null && (
            <span className="kpi-sub">{fmtPct(res.rentabiliteApport)} de l'apport</span>
          )}
        </div>
        <div className="kpi">
          <span className="kpi-label">TRI investisseur</span>
          <span className={`kpi-value ${res.triAnnuel === null ? 'muted' : res.triAnnuel < 0 ? 'neg' : 'pos'}`}>
            {res.triAnnuel === null ? '—' : fmtPct(res.triAnnuel * 100)}
          </span>
          <span className="kpi-sub">annualisé, sur capitaux propres</span>
        </div>
      </div>

      <main className="grid">
        <div className="col-inputs no-print">
          <Card title="Opération & calendrier">
            <TextField label="Nom de l'opération" value={inputs.nom} onChange={(v) => set('nom', v)} />
            <div className="field-row">
              <NumberField label="Horizon de l'opération" value={inputs.horizonMois} onChange={(v) => set('horizonMois', v)} suffix="mois" step={3} />
              <NumberField label="Surface habitable (indicatif)" value={inputs.surfaceHabitable} onChange={(v) => set('surfaceHabitable', v)} suffix="m²" />
            </div>
            <div className="field-row">
              <NumberField label="Début des travaux" value={inputs.travauxDebut} onChange={(v) => set('travauxDebut', v)} suffix="mois" hint="0 = acquisition du foncier" />
              <NumberField label="Durée des travaux" value={inputs.travauxDuree} onChange={(v) => set('travauxDuree', v)} suffix="mois" />
            </div>
            <div className="field-row">
              <NumberField label="Début des ventes" value={inputs.ventesDebut} onChange={(v) => set('ventesDebut', v)} suffix="mois" />
              <NumberField label="Fin des ventes" value={inputs.ventesFin} onChange={(v) => set('ventesFin', v)} suffix="mois" />
            </div>
          </Card>

          <Card title="Foncier & acquisition">
            <div className="field-row">
              <NumberField label="Prix du terrain" value={inputs.prixTerrain} onChange={(v) => set('prixTerrain', v)} suffix="€" step={10000} />
              <NumberField label="Droits de mutation & frais" value={inputs.droitsMutationPct} onChange={(v) => set('droitsMutationPct', v)} suffix="%" step={0.1} />
            </div>
            <NumberField label="Démolition / dépollution" value={inputs.demolition} onChange={(v) => set('demolition', v)} suffix="€" step={10000} />
          </Card>

          <Card title="Travaux & frais">
            <div className="field-row">
              <NumberField
                label="Coût des travaux"
                value={inputs.coutTravaux}
                onChange={(v) => set('coutTravaux', v)}
                suffix="€"
                step={50000}
                hint={inputs.surfaceHabitable > 0 ? `${fmtNombre(inputs.coutTravaux / inputs.surfaceHabitable, 0)} €/m²` : undefined}
              />
              <NumberField label="Aléas" value={inputs.aleasPct} onChange={(v) => set('aleasPct', v)} suffix="% travaux" step={0.5} />
            </div>
            <div className="field-row">
              <NumberField label="Honoraires techniques" value={inputs.honorairesPct} onChange={(v) => set('honorairesPct', v)} suffix="% travaux" hint="Architecte, BET, SPS, géomètre" />
              <NumberField label="Taxe d'aménagement" value={inputs.taxeAmenagement} onChange={(v) => set('taxeAmenagement', v)} suffix="€" step={10000} />
            </div>
            <div className="field-row">
              <NumberField label="Frais commerciaux & marketing" value={inputs.fraisComPct} onChange={(v) => set('fraisComPct', v)} suffix="% du CA" step={0.5} />
              <NumberField label="Frais généraux" value={inputs.fraisGenerauxPct} onChange={(v) => set('fraisGenerauxPct', v)} suffix="% du CA" step={0.5} />
            </div>
          </Card>

          <Card title="Ventes (programme)">
            {inputs.lots.map((lot) => (
              <div className="line-editor" key={lot.id}>
                <div className="line-head">
                  <input
                    className="line-label"
                    type="text"
                    value={lot.label}
                    onChange={(e) => updateLot(lot.id, { label: e.target.value })}
                  />
                  <span className="line-total">{fmtEuro(lotCA(lot))}</span>
                  <button className="line-remove" onClick={() => removeLot(lot.id)} title="Supprimer">
                    ✕
                  </button>
                </div>
                <div className="field-row">
                  <NumberField label="Surface" value={lot.surface} onChange={(v) => updateLot(lot.id, { surface: v })} suffix="m²" />
                  <NumberField label="Prix de vente" value={lot.prixParM2} onChange={(v) => updateLot(lot.id, { prixParM2: v })} suffix="€/m²" step={100} />
                  <NumberField label="Forfait" value={lot.forfait} onChange={(v) => updateLot(lot.id, { forfait: v })} suffix="€" step={10000} hint="ex. parkings" />
                </div>
              </div>
            ))}
            <button className="add-btn" onClick={addLot}>
              + Ajouter un lot
            </button>
            <p className="card-note">
              Surface totale : {fmtNombre(surfaceTotale, 0)} m² — CA : {fmtEuro(res.caTotal)}
            </p>
          </Card>

          <Card title="Financement">
            <div className="field-row">
              <NumberField label="Apport en capitaux propres" value={inputs.apport} onChange={(v) => set('apport', v)} suffix="€" step={50000} />
              <NumberField label="Emprunt maximum" value={inputs.empruntMax} onChange={(v) => set('empruntMax', v)} suffix="€" step={50000} />
            </div>
            <NumberField label="Taux d'intérêt annuel" value={inputs.tauxAnnuel} onChange={(v) => set('tauxAnnuel', v)} suffix="%" step={0.1} />
            <p className="card-note">
              Le tirage d'emprunt est simulé trimestre par trimestre : les besoins non couverts par l'apport
              sont empruntés (dans la limite du maximum), puis remboursés par les recettes des ventes. Si
              l'emprunt maximum est dépassé, un appel de capitaux propres complémentaire est enregistré.
            </p>
          </Card>

          <Card title="Coûts complémentaires">
            {inputs.coutsLibres.length === 0 && <p className="card-note">Aucun coût complémentaire.</p>}
            {inputs.coutsLibres.map((c) => (
              <div className="line-editor" key={c.id}>
                <div className="line-head">
                  <input
                    className="line-label"
                    type="text"
                    value={c.label}
                    onChange={(e) => updateCout(c.id, { label: e.target.value })}
                  />
                  <span className="line-total">{fmtEuro(c.amount)}</span>
                  <button className="line-remove" onClick={() => removeCout(c.id)} title="Supprimer">
                    ✕
                  </button>
                </div>
                <div className="field-row">
                  <NumberField label="Montant" value={c.amount} onChange={(v) => updateCout(c.id, { amount: v })} suffix="€" step={1000} />
                  <SelectField label="Moment" value={c.timing} options={TIMING_OPTIONS} onChange={(v) => updateCout(c.id, { timing: v as Timing })} />
                </div>
              </div>
            ))}
            <button className="add-btn" onClick={addCout}>
              + Ajouter un coût
            </button>
          </Card>
        </div>

        <div className="col-results">
          <Card title="Bilan prévisionnel">
            <table className="table">
              <tbody>
                <tr className="table-section">
                  <td colSpan={2}>Recettes</td>
                </tr>
                {inputs.lots.map((lot, i) => (
                  <tr key={lot.id}>
                    <td>{lot.label}</td>
                    <td className="num">{fmtEuro(res.lotsCA[i])}</td>
                  </tr>
                ))}
                <tr className="table-total">
                  <td>Chiffre d'affaires</td>
                  <td className="num">{fmtEuro(res.caTotal)}</td>
                </tr>
                <tr className="table-section">
                  <td colSpan={2}>Coûts</td>
                </tr>
                <tr>
                  <td>Foncier, droits de mutation & démolition</td>
                  <td className="num">{fmtEuro(res.couts.foncier)}</td>
                </tr>
                <tr>
                  <td>
                    Travaux (aléas {fmtPct(inputs.aleasPct, 0)} et honoraires {fmtPct(inputs.honorairesPct, 0)} inclus)
                  </td>
                  <td className="num">{fmtEuro(res.couts.travaux)}</td>
                </tr>
                <tr>
                  <td>Taxe d'aménagement & coûts de fin</td>
                  <td className="num">{fmtEuro(res.couts.taxes)}</td>
                </tr>
                <tr>
                  <td>Commercialisation & frais généraux</td>
                  <td className="num">{fmtEuro(res.couts.commercialisation)}</td>
                </tr>
                <tr>
                  <td>Frais financiers</td>
                  <td className="num">{fmtEuro(res.couts.fraisFinanciers)}</td>
                </tr>
                <tr className="table-total">
                  <td>Total des coûts</td>
                  <td className="num">{fmtEuro(res.coutTotal)}</td>
                </tr>
                <tr className={`table-result ${margeClass(res.margePctCA)}`}>
                  <td>Marge promoteur</td>
                  <td className="num">{fmtEuro(res.marge)} ({fmtPct(res.margePctCA)} du CA)</td>
                </tr>
                <tr>
                  <td>Rentabilité des capitaux investis</td>
                  <td className="num">{res.rentabiliteApport === null ? '—' : fmtPct(res.rentabiliteApport)}</td>
                </tr>
                <tr>
                  <td>TRI investisseur (annualisé)</td>
                  <td className="num">{res.triAnnuel === null ? '—' : fmtPct(res.triAnnuel * 100)}</td>
                </tr>
              </tbody>
            </table>
          </Card>

          <Card title="Structure des coûts">
            <PieChart data={pieData} />
          </Card>

          <Card title="Échéancier trimestriel">
            <CashflowChart trimestres={res.trimestres} />
            <table className="table table-compact">
              <thead>
                <tr>
                  <th></th>
                  {res.trimestres.map((_, i) => (
                    <th key={i}>T{i + 1}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Recettes</td>
                  {res.trimestres.map((t, i) => (
                    <td key={i} className="num">{t.recettes > 0 ? fmtEuro(t.recettes) : '—'}</td>
                  ))}
                </tr>
                <tr>
                  <td>Coûts</td>
                  {res.trimestres.map((t, i) => (
                    <td key={i} className="num">{t.couts > 0 ? fmtEuro(t.couts) : '—'}</td>
                  ))}
                </tr>
                <tr>
                  <td>Emprunt en cours</td>
                  {res.trimestres.map((t, i) => (
                    <td key={i} className="num">{t.emprunt > 0 ? fmtEuro(t.emprunt) : '—'}</td>
                  ))}
                </tr>
                <tr>
                  <td>Appels de capital</td>
                  {res.trimestres.map((t, i) => (
                    <td key={i} className="num">{t.appelCapital > 0 ? fmtEuro(t.appelCapital) : '—'}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </Card>

          <Card title="Sensibilité de la marge (en % du CA)">
            <table className="table table-sens">
              <thead>
                <tr>
                  <th>Prix ↓ / Coûts →</th>
                  {sensibilite[0]?.map((c) => (
                    <th key={c.cout}>
                      {c.cout > 0 ? '+' : ''}
                      {c.cout} %
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sensibilite.map((row) => (
                  <tr key={row[0].prix}>
                    <th>
                      {row[0].prix > 0 ? '+' : ''}
                      {row[0].prix} %
                    </th>
                    {row.map((cell) => (
                      <td key={cell.cout} className={`num sens ${margeClass(cell.margePctCA)}`}>
                        {fmtPct(cell.margePctCA)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="card-note">
              En lignes : variation du prix de vente. En colonnes : variation du coût de construction.
            </p>
          </Card>
        </div>
      </main>

      <footer className="footer">
        Montants en euros hors taxes. Le TRI est calculé sur les flux de capitaux propres (appels de fonds
        puis valeur finale nette de dette). Modèle simplifié : échéanciers linéaires, intérêts calculés sur le
        solde d'emprunt en début de trimestre.
      </footer>
    </div>
  );
}
