import { useMemo, useState } from 'react';
import { Download, Zap } from 'lucide-react';
import {
  CHROMOPHORES,
  computeElectronicTransitions,
  SOLVENTS,
  type ChromophoreId,
  type SolventId,
} from '../chem/compUvVis';
import { downloadTextFile } from '../utils/ioUtils';
import { ScientificPlot } from './ScientificPlot';

export function CompUvVisPanel() {
  const [chromId, setChromId] = useState<ChromophoreId>('anthracene');
  const [solventId, setSolventId] = useState<SolventId>('ethanol');
  const [fwhmNm, setFwhmNm] = useState(28);

  const chrom = CHROMOPHORES[chromId];
  const solvent = SOLVENTS[solventId];
  const res = useMemo(
    () => computeElectronicTransitions(chromId, solventId, fwhmNm),
    [chromId, solventId, fwhmNm]
  );

  return (
    <div className="module-grid">
      <aside className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              <Zap size={17} />
              8. Electronic Transitions (UV-Vis)
            </h2>
            <p className="panel-subtitle">π-MO eigensolver, HOMO–LUMO gap &amp; solvatochromism</p>
          </div>
        </div>

        <div className="control-group">
          <div className="control-label"><span>Conjugated System / Chromophore</span></div>
          <select value={chromId} onChange={(e) => setChromId(e.target.value as ChromophoreId)}>
            {(Object.keys(CHROMOPHORES) as ChromophoreId[]).map((id) => (
              <option key={id} value={id}>
                {CHROMOPHORES[id].name} ({CHROMOPHORES[id].formula})
              </option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <div className="control-label"><span>Solvent Environment</span></div>
          <select value={solventId} onChange={(e) => setSolventId(e.target.value as SolventId)}>
            {(Object.keys(SOLVENTS) as SolventId[]).map((id) => (
              <option key={id} value={id}>
                {SOLVENTS[id].name} (εr = {SOLVENTS[id].dielectric})
              </option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Vibronic Band Broadening (FWHM)</span>
            <span className="control-value">{fwhmNm} nm</span>
          </div>
          <input
            type="range"
            min={12}
            max={60}
            step={2}
            value={fwhmNm}
            onChange={(e) => setFwhmNm(Number(e.target.value))}
          />
        </div>

        <hr className="divider" />
        <p className="panel-subtitle" style={{ marginBottom: '0.75rem' }}>
          Solvent shift: π→π* bathochromic +{solvent.piStarShiftNm} nm · n→π* hypsochromic {solvent.nPiStarShiftNm} nm (H-bond stabilization of lone pair).
        </p>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            const rows = [
              'transition,type,deltaE_eV,lambda_gas_nm,lambda_solvated_nm,oscillator_strength',
              ...res.transitions.map(
                (t) =>
                  `"${t.fromLabel} -> ${t.toLabel}",${t.type},${t.deltaEEv.toFixed(3)},${t.lambdaGasNm.toFixed(1)},${t.lambdaSolvatedNm.toFixed(1)},${t.oscillatorStrength.toFixed(4)}`
              ),
            ];
            downloadTextFile(`uvvis_transitions_${chromId}.csv`, rows.join('\n'));
          }}
        >
          <Download size={14} />
          Export Transitions CSV
        </button>
      </aside>

      <div className="canvas-stack">
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">HOMO–LUMO Gap (ΔE)</div>
            <div className="kpi-value">{res.homoLumoGapEv.toFixed(2)} eV</div>
            <div className="kpi-sub">{chrom.piElectrons} π electrons</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Predicted λmax</div>
            <div className="kpi-value" style={{ color: 'var(--accent-cyan)' }}>
              {res.lambdaMaxPredNm.toFixed(1)} nm
            </div>
            <div className="kpi-sub">In {solvent.name.split(' ')[0]}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Experimental λmax</div>
            <div className="kpi-value" style={{ color: 'var(--accent-emerald)' }}>
              {chrom.expLambdaMaxNm} nm
            </div>
            <div className="kpi-sub">
              Error: {(res.lambdaMaxPredNm - chrom.expLambdaMaxNm).toFixed(1)} nm
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Dominant f_osc</div>
            <div className="kpi-value">{(res.transitions[0]?.oscillatorStrength ?? 0).toFixed(3)}</div>
            <div className="kpi-sub">{res.transitions[0]?.type ?? 'pi -> pi*'}</div>
          </div>
        </div>

        <ScientificPlot
          title={`Predicted vs Experimental UV-Vis Electronic Spectrum (${chrom.name})`}
          subtitle="Solid cyan: Hückel/MO-CI predicted oscillator spectrum · Dashed amber: Experimental absorption envelope"
          xLabel="Wavelength (nm)"
          yLabel="Normalized Intensity"
          series={[
            {
              label: `Predicted (${solvent.name.split(' ')[0]})`,
              x: res.wavelengthsNm,
              y: res.predictedAbsorbance,
              color: '#38bdf8',
              mode: 'area',
            },
            {
              label: 'Experimental Reference',
              x: res.wavelengthsNm,
              y: res.experimentalAbsorbance,
              color: '#fbbf24',
              dashed: true,
            },
          ]}
          regions={[{ xStart: 380, xEnd: 620, color: 'rgba(167, 139, 250, 0.05)', label: 'Visible (400–620 nm)' }]}
          xMin={180}
          xMax={620}
          exportFilename={`comp_uvvis_${chromId}.png`}
        />

        <div className="two-col">
          <div className="panel">
            <div className="panel-header">
              <h3 className="panel-title">Electronic Transitions (TD-MO)</h3>
            </div>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Transition</th>
                    <th>Type</th>
                    <th>ΔE (eV)</th>
                    <th>λ_solv (nm)</th>
                    <th>f_osc</th>
                  </tr>
                </thead>
                <tbody>
                  {res.transitions.map((t, i) => (
                    <tr key={i}>
                      <td>{t.fromLabel} → {t.toLabel}</td>
                      <td>
                        <span className={`badge ${t.type === 'pi -> pi*' ? 'badge-info' : 'badge-warn'}`}>
                          {t.type}
                        </span>
                      </td>
                      <td>{t.deltaEEv.toFixed(2)}</td>
                      <td style={{ color: 'var(--accent-cyan)', fontWeight: 600 }}>{t.lambdaSolvatedNm.toFixed(1)}</td>
                      <td>{t.oscillatorStrength.toFixed(3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <h3 className="panel-title">Molecular Orbital Energy Ladder</h3>
            </div>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Orbital</th>
                    <th>E (eV, rel. α)</th>
                    <th>Coeff (β)</th>
                    <th>Occupancy</th>
                  </tr>
                </thead>
                <tbody>
                  {[...res.orbitals].reverse().map((mo) => (
                    <tr
                      key={mo.index}
                      className={mo.label === 'HOMO' || mo.label === 'LUMO' ? 'selected-row' : ''}
                    >
                      <td><strong>{mo.label}</strong></td>
                      <td>{mo.energyEv.toFixed(2)}</td>
                      <td>{mo.betaUnits.toFixed(3)}</td>
                      <td>
                        <span className={`badge ${mo.occupation === 2 ? 'badge-ok' : 'badge-info'}`}>
                          {mo.occupation === 2 ? '↑↓ (2e⁻)' : 'Virtual (0e⁻)'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
