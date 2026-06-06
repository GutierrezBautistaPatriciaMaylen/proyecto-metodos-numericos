'use strict';

/* ══ PRESETS ══ */
const PRESETS = {
  ideal: {
    A: [[7, 1, 1], [1, 6, 1], [1, 1, 5]],
    b: [120, 105, 80],
    label: 'Caso Ideal'
  },
  stress: {
    A: [[4, 1.8, 1.8], [1.9, 4, 1.8], [1.7, 1.9, 4]],
    b: [200, 195, 185],
    label: 'Bajo Estrés'
  },
  bad: {
    A: [[1.00, 0.99, 0.98], [0.99, 0.98, 0.97], [0.98, 0.97, 0.96]],
    b: [100, 99, 98],
    label: 'Mal Condicionado'
  }
};

/* ══ READ INPUTS ══ */
function getMatrix() {
  const A = [], b = [];
  for (let i = 1; i <= 3; i++) {
    const row = [];
    for (let j = 1; j <= 3; j++) {
      row.push(parseFloat(document.getElementById(`a${i}${j}`).value) || 0);
    }
    A.push(row);
    b.push(parseFloat(document.getElementById(`b${i}`).value) || 0);
  }
  return { A, b };
}

/* ══ LOAD PRESET ══ */
function loadPreset(name) {
  const p = PRESETS[name];
  if (!p) return;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      document.getElementById(`a${i + 1}${j + 1}`).value = p.A[i][j];
    }
    document.getElementById(`b${i + 1}`).value = p.b[i];
  }
}

/* ══ CONVERGENCE INDEX ══ */
function convergenceIndex(A) {
  let alpha = 0;
  for (let i = 0; i < 3; i++) {
    let sum = 0;
    for (let j = 0; j < 3; j++) if (j !== i) sum += Math.abs(A[i][j]);
    alpha = Math.max(alpha, sum / Math.abs(A[i][i]));
  }
  return alpha;
}

/* ══ IS DIAG DOMINANT ══ */
function isDiagDominant(A) {
  for (let i = 0; i < 3; i++) {
    let sum = 0;
    for (let j = 0; j < 3; j++) if (j !== i) sum += Math.abs(A[i][j]);
    if (Math.abs(A[i][i]) <= sum) return false;
  }
  return true;
}

/* ══ RESIDUAL NORM ══ */
function residualNorm(A, x, b) {
  let s = 0;
  for (let i = 0; i < 3; i++) {
    const r = b[i] - (A[i][0] * x[0] + A[i][1] * x[1] + A[i][2] * x[2]);
    s += r * r;
  }
  return Math.sqrt(s);
}

/* ══ JACOBI ══ */
function solveJacobi(A, b, tol, maxIt = 300) {
  let x = [0, 0, 0];
  const iters = [];
  for (let it = 0; it < maxIt; it++) {
    const xn = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      let s = b[i];
      for (let j = 0; j < 3; j++) if (j !== i) s -= A[i][j] * x[j];
      xn[i] = s / A[i][i];
    }
    const err = Math.max(...xn.map((v, i) => Math.abs(v - x[i])));
    x = [...xn];
    iters.push({ it: it + 1, x: [...x], err });
    if (err < tol) break;
  }
  return { x, iters };
}

/* ══ GAUSS-SEIDEL ══ */
function solveSeidel(A, b, tol, maxIt = 300) {
  let x = [0, 0, 0];
  const iters = [];
  for (let it = 0; it < maxIt; it++) {
    const xp = [...x];
    for (let i = 0; i < 3; i++) {
      let s = b[i];
      for (let j = 0; j < 3; j++) if (j !== i) s -= A[i][j] * x[j];
      x[i] = s / A[i][i];
    }
    const err = Math.max(...x.map((v, i) => Math.abs(v - xp[i])));
    iters.push({ it: it + 1, x: [...x], err });
    if (err < tol) break;
  }
  return { x, iters };
}

/* ══ SOR ══ */
function solveSOR(A, b, tol, maxIt = 300, omega = 1.0) {
  let x = [0, 0, 0];
  const iters = [];
  for (let it = 0; it < maxIt; it++) {
    const xp = [...x];
    for (let i = 0; i < 3; i++) {
      let s = b[i];
      for (let j = 0; j < 3; j++) if (j !== i) s -= A[i][j] * x[j];
      x[i] = (1 - omega) * xp[i] + omega * s / A[i][i];
    }
    const err = Math.max(...x.map((v, i) => Math.abs(v - xp[i])));
    iters.push({ it: it + 1, x: [...x], err });
    if (err < tol) break;
  }
  return { x, iters, omega };
}

/* ══ LU DOOLITTLE ══ */
function solveLU(A, b) {
  const n = 3;
  // Copy A
  const U = A.map(r => [...r]);
  const L = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

  for (let k = 0; k < n; k++) {
    for (let i = k + 1; i < n; i++) {
      if (Math.abs(U[k][k]) < 1e-14) continue;
      L[i][k] = U[i][k] / U[k][k];
      for (let j = k; j < n; j++) U[i][j] -= L[i][k] * U[k][j];
    }
  }

  // Forward: L*y = b
  const y = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    let s = b[i];
    for (let j = 0; j < i; j++) s -= L[i][j] * y[j];
    y[i] = s;
  }

  // Back: U*x = y
  const x = [0, 0, 0];
  for (let i = n - 1; i >= 0; i--) {
    let s = y[i];
    for (let j = i + 1; j < n; j++) s -= U[i][j] * x[j];
    x[i] = Math.abs(U[i][i]) < 1e-14 ? 0 : s / U[i][i];
  }

  return {
    x,
    iters: [{ it: 1, x: [...x], err: 0 }],
    L, U, y
  };
}

/* utilidades vectoriales (n=3) */
function vecDot(a, b)    { return a[0]*b[0] + a[1]*b[1] + a[2]*b[2]; }
function vecNorm(a)      { return Math.sqrt(vecDot(a, a)); }
function vecAdd(a, b)    { return [a[0]+b[0], a[1]+b[1], a[2]+b[2]]; }
function vecSub(a, b)    { return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]; }
function vecScale(s, a)  { return [s*a[0], s*a[1], s*a[2]]; }
function matVec(M, v)    {
  return [
    M[0][0]*v[0] + M[0][1]*v[1] + M[0][2]*v[2],
    M[1][0]*v[0] + M[1][1]*v[1] + M[1][2]*v[2],
    M[2][0]*v[0] + M[2][1]*v[1] + M[2][2]*v[2]
  ];
}
function matTranspose(M) {
  return [
    [M[0][0], M[1][0], M[2][0]],
    [M[0][1], M[1][1], M[2][1]],
    [M[0][2], M[1][2], M[2][2]]
  ];
}
function matMul(A, B) {
  const C = [[0,0,0],[0,0,0],[0,0,0]];
  for (let i=0;i<3;i++) for (let j=0;j<3;j++)
    for (let k=0;k<3;k++) C[i][j] += A[i][k]*B[k][j];
  return C;
}

/* Verificar si A es simétrica */
function isSymmetric(A, eps=1e-8) {
  for (let i=0;i<3;i++) for (let j=0;j<3;j++)
    if (Math.abs(A[i][j]-A[j][i]) > eps) return false;
  return true;
}

function solveCG(A, b, tol, maxIt = 300) {
  const n = 3;
  let Asym, bsym, usedNormal = false;

  /* Si A no es simétrica → usar sistema normal A^T A · x = A^T b */
  if (!isSymmetric(A)) {
    const At = matTranspose(A);
    Asym = matMul(At, A);
    bsym = matVec(At, b);
    usedNormal = true;
  } else {
    Asym = A;
    bsym = b;
  }

  let x = [0, 0, 0];
  let r = vecSub(bsym, matVec(Asym, x));   // r₀ = b - A·x₀
  let p = [...r];                            // p₀ = r₀
  let rDotR = vecDot(r, r);

  const iters = [];

  for (let it = 0; it < maxIt; it++) {
    const Ap      = matVec(Asym, p);        // A·p
    const pAp     = vecDot(p, Ap);          // p^T · A · p

    if (Math.abs(pAp) < 1e-14) break;      // denominador nulo → parar

    const alpha   = rDotR / pAp;           // α = (r·r)/(p·Ap)
    x             = vecAdd(x, vecScale(alpha, p));   // x = x + α·p
    const rNew    = vecSub(r, vecScale(alpha, Ap));  // r_new = r - α·Ap

    const rNewDotRNew = vecDot(rNew, rNew);
    const err     = vecNorm(rNew);          // ‖r_new‖

    iters.push({ it: it+1, x: [...x], err,
      alpha: alpha.toExponential(4),
      beta: it === 0 ? '—' : (rNewDotRNew / rDotR).toExponential(4) });

    if (err < tol) { r = rNew; break; }

    const beta = rNewDotRNew / rDotR;      // β = (r_new·r_new)/(r·r)
    p          = vecAdd(rNew, vecScale(beta, p));  // p = r_new + β·p
    r          = rNew;
    rDotR      = rNewDotRNew;
  }

  return { x, iters, usedNormal };
}
/* ══ CHART ══ */
let chartInstance = null;

function renderChart(iters, tol) {
  const ctx = document.getElementById('pA-chart').getContext('2d');
  if (chartInstance) { chartInstance.destroy(); chartInstance = null; }

  const labels = iters.map(d => d.it);
  const errs   = iters.map(d => d.err);

  chartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Error máximo por iteración',
        data: errs,
        borderColor: '#84cc16',
        backgroundColor: 'rgba(132,204,22,0.08)',
        borderWidth: 2.5,
        pointRadius: errs.length > 40 ? 0 : 4,
        pointBackgroundColor: '#65a30d',
        pointBorderColor: '#fff',
        pointBorderWidth: 1.5,
        tension: 0.35,
        fill: true
      }, {
        label: `Tolerancia (${tol})`,
        data: labels.map(() => tol),
        borderColor: '#bef264',
        borderWidth: 1.5,
        borderDash: [6, 4],
        pointRadius: 0,
        fill: false
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: {
          grid: { color: 'rgba(132,204,22,0.1)' },
          ticks: { color: '#a3a3a3', font: { size: 10 } },
          title: {
            display: true,
            text: 'Iteración',
            color: '#84cc16',
            font: { size: 11, weight: '600' }
          }
        },
        y: {
          type: 'logarithmic',
          grid: { color: 'rgba(132,204,22,0.08)' },
          ticks: { color: '#a3a3a3', font: { size: 10 } },
          title: {
            display: true,
            text: 'Error (escala logarítmica)',
            color: '#84cc16',
            font: { size: 11, weight: '600' }
          }
        }
      },
      plugins: {
        legend: {
          labels: {
            color: '#d4d4d4',
            font: { size: 11 },
            boxWidth: 14,
            padding: 16
          }
        },
        tooltip: {
          backgroundColor: '#1a1a1a',
          titleColor: '#84cc16',
          bodyColor: '#d4d4d4',
          borderColor: 'rgba(132,204,22,0.3)',
          borderWidth: 1,
          padding: 10,
          callbacks: {
            label: ctx => ` ${ctx.dataset.label}: ${ctx.parsed.y.toExponential(4)}`
          }
        }
      }
    }
  });
}

/* ══ BUILD TABLE ══ */
function buildTable(iters, tol, isLU, isCG) {
  const tbody = document.getElementById('pA-tbody');
  tbody.innerHTML = '';

  const cgNote = document.getElementById('pA-cg-note');
  if (cgNote) cgNote.style.display = isCG ? 'inline' : 'none';

  const thead = tbody.closest('table').querySelector('thead tr');
  if (isCG) {
    thead.innerHTML = `
      <th>Iter.</th><th>x₁</th><th>x₂</th><th>x₃</th>
      <th>‖r‖</th><th>α (paso)</th><th>β (dir.)</th>
    `;
  } else {
    thead.innerHTML = `
      <th>Iter.</th><th>x₁</th><th>x₂</th><th>x₃</th><th>Error máx.</th>
    `;
  }

  const rows = isLU ? iters : iters.slice(0, 50);

  rows.forEach((d, idx) => {
    const tr = document.createElement('tr');
    const converged = !isLU && !isCG && d.err < tol;

    tr.style.cssText = `
      background: ${idx % 2 === 0 ? 'transparent' : 'rgba(132,204,22,0.03)'};
      ${converged ? 'background: rgba(132,204,22,0.12); font-weight: 600;' : ''}
      transition: background 0.15s;
    `;
    tr.onmouseenter = () => tr.style.background = 'rgba(132,204,22,0.08)';
    tr.onmouseleave = () => tr.style.background = idx % 2 === 0
      ? (converged ? 'rgba(132,204,22,0.12)' : 'transparent')
      : (converged ? 'rgba(132,204,22,0.12)' : 'rgba(132,204,22,0.03)');

    const errColor = !isLU && !isCG
      ? (d.err < tol ? '#84cc16' : d.err < tol * 100 ? '#facc15' : '#f87171')
      : '#a3a3a3';

    if (isCG) {
      tr.innerHTML = `
        <td style="color:#84cc16;font-weight:700;">${d.it}</td>
        <td>${d.x[0].toFixed(6)}</td>
        <td>${d.x[1].toFixed(6)}</td>
        <td>${d.x[2].toFixed(6)}</td>
        <td style="font-family:monospace;color:${errColor};">${d.err.toExponential(4)}</td>
        <td style="font-family:monospace;color:#84cc16;">${d.alpha ?? '—'}</td>
        <td style="font-family:monospace;color:#bef264;">${d.beta ?? '—'}</td>
      `;
    } else {
      tr.innerHTML = `
        <td style="color:#84cc16;font-weight:700;">${d.it}</td>
        <td style="font-family:monospace;">${d.x[0].toFixed(6)}</td>
        <td style="font-family:monospace;">${d.x[1].toFixed(6)}</td>
        <td style="font-family:monospace;">${d.x[2].toFixed(6)}</td>
        <td style="font-family:monospace;color:${errColor};">
          ${isLU ? '—' : d.err.toExponential(4)}
          ${converged ? ' <span style="font-size:0.65rem;background:rgba(132,204,22,0.2);color:#84cc16;padding:0.1rem 0.4rem;border-radius:3px;">✓</span>' : ''}
        </td>
      `;
    }
    tbody.appendChild(tr);
  });

  if (!isLU && iters.length > 50) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td colspan="${isCG ? 7 : 5}" style="text-align:center;color:#84cc16;font-size:0.75rem;
        padding:0.7rem;background:rgba(132,204,22,0.05);letter-spacing:0.03em;">
        — mostrando 50 de ${iters.length} iteraciones —
      </td>`;
    tbody.appendChild(tr);
  }
}
/* ══ BUILD INTERPRETATION ══ */
function buildInterp(x, iters, method, tol, A, b, result = {}) {

  const PLANTS = ['Planta 1 (LP)', 'Planta 2 (CBBA)', 'Planta 3 (SCZ)'];
  const ZONES  = ['Zona Norte', 'Zona Centro', 'Zona Sur'];
  const names  = { jacobi:'Jacobi', seidel:'Gauss-Seidel', sor:'SOR', lu:'Factorización LU', cg:'Gradiente Conjugado' };

  const isLU      = method === 'lu';
  const isCG      = method === 'cg';
  const lastErr   = iters[iters.length - 1].err;
  const converged = isLU || (isCG ? lastErr < tol : (!isLU && lastErr < tol));
  const resNorm   = residualNorm(A, x, b);
  const total     = x.reduce((s, v) => s + v, 0);

  /* ── Q1: Distribución por planta ── */
  const maxPlant = x.indexOf(Math.max(...x));
  const minPlant = x.indexOf(Math.min(...x));

  /* ── Q2: Bloqueo de ruta principal ── */
  const A_blocked = A.map(r => [...r]);
  A_blocked[maxPlant][maxPlant] = 0;
  let xBlocked = null, blockDelta = null, blockConverged = false;
  try {
    const resB = solveLU(A_blocked, b);
    xBlocked = resB.x;
    blockConverged = residualNorm(A_blocked, xBlocked, b) < 1;
    blockDelta = x.map((v, i) => xBlocked[i] - v);
  } catch(e) {}
  const maxBlockImpact = blockDelta
    ? blockDelta.indexOf(Math.max(...blockDelta.map(Math.abs))) : maxPlant;

  /* ── Q3: Zona más vulnerable ── */
  const margins = [0,1,2].map(i => {
    const off = [0,1,2].filter(j=>j!==i).reduce((s,j)=>s+Math.abs(A[i][j]),0);
    return Math.abs(A[i][i]) - off;
  });
  const mostVulnZone = margins.indexOf(Math.min(...margins));

  /* ── Q4: Estabilidad ── */
  const alpha   = convergenceIndex(A);
  const diagDom = isDiagDominant(A);
  let stability, stabilityColor;
  if      (alpha < 0.5)  { stability = 'Altamente estable';                              stabilityColor = '#10b981'; }
  else if (alpha < 0.85) { stability = 'Estable con margen aceptable';                   stabilityColor = '#10b981'; }
  else if (alpha < 1.0)  { stability = 'Marginalmente estable — sensible a perturbaciones'; stabilityColor = '#f59e0b'; }
  else                   { stability = 'Inestable — iterativos no garantizan convergencia';  stabilityColor = '#ef4444'; }

  const A_pert = A.map((r,i)=>r.map((v,j)=>i===j?v*0.95:v));
  let xPert = null, pertChange = null;
  try {
    xPert = solveLU(A_pert, b).x;
    pertChange = Math.max(...xPert.map((v,i)=>Math.abs(v-x[i])/(Math.abs(x[i])+1e-10)*100));
  } catch(e) {}

  /* ── Q5: Aumento de demanda 10% ── */
  const b10 = b.map(v => v * 1.10);
  let x10 = null, demandDelta = null, demandPct = null;
  try {
    x10 = solveLU(A, b10).x;
    demandDelta = x.map((v,i) => x10[i] - v);
    demandPct   = x.map((v,i) => (x10[i]-v)/(Math.abs(v)+1e-10)*100);
  } catch(e) {}

  /* ── Etiqueta del método ── */
  const omegaVal   = method==='sor' ? (parseFloat(document.getElementById('pA-omega')?.value)||1.0).toFixed(2) : null;
  const methodLabel = method==='sor' ? `SOR (ω = ${omegaVal})` : names[method];

  const statusBadge = converged
    ? `<span class="badge badge-green">✓ Convergió — ${iters.length} iteración${iters.length!==1?'es':''}</span>`
    : `<span class="badge badge-red">✗ No convergió (${iters.length} iter.)</span>`;

   const usedNormal = isCG && result?.usedNormal; 
  // ── helpers ──
  const diagDomText = diagDom
    ? '<span class="irp-badge irp-badge-green">Sistema estable</span>'
    : '<span class="irp-badge irp-badge-red">No diagonal dominante</span>';

  const methodRec = diagDom
    ? (method === 'lu' ? 'Factorización LU (exacto)' : methodLabel + ' (convergió)')
    : 'Factorización LU — única opción confiable';
   
  // ── panel 1: despacho ──
  const p1 = `
    <div class="irp-card">
      <div class="irp-card-title">Resultado: despacho diario por planta</div>
      <div class="irp-mini-grid">
        ${PLANTS.map((p,i) => `
          <div class="irp-mini-cell" style="${i===maxPlant?'border-color:#8aab3a;':i===minPlant?'border-color:#d1d5db;':''}">
            <div class="irp-mini-label">${p}</div>
            <div class="irp-mini-val">${x[i].toFixed(2)}</div>
            <div class="irp-mini-sub">${((x[i]/total)*100).toFixed(1)}% del total</div>
            ${i===maxPlant?'<span class="irp-badge irp-badge-green">Mayor carga</span>':''}
            ${i===minPlant?'<span class="irp-badge" style="background:#f3f4f6;color:#6b7280;">Menor carga</span>':''}
          </div>
        `).join('')}
      </div>
      <div class="irp-card-body">
        Total despachado: <strong>${total.toFixed(2)} miles L/día</strong>.
        <strong>${PLANTS[maxPlant]}</strong> asume la mayor carga (${((x[maxPlant]/total)*100).toFixed(1)}%),
        lo que refleja que sus coeficientes diagonales son los más altos — mayor capacidad de distribución.
      </div>
    </div>`;

  // ── panel 2: bloqueo ──
  const p2 = xBlocked && blockConverged ? `
    <div class="irp-card">
      <div class="irp-card-title">¿Qué pasa si se bloquea la ruta principal?</div>
      <div class="irp-mini-grid">
        ${PLANTS.map((p,i) => `
          <div class="irp-mini-cell" style="${Math.abs(blockDelta[i])>1?'border-color:#fca5a5;background:#fef2f2;':''}">
            <div class="irp-mini-label">${p}</div>
            <div class="irp-mini-val">${xBlocked[i].toFixed(2)}</div>
            <div class="irp-mini-sub" style="color:${blockDelta[i]>0.01?'#dc2626':blockDelta[i]<-0.01?'#16a34a':'#9ca3af'};">
              ${blockDelta[i]>0.01?'▲ +':'▼ '}${blockDelta[i].toFixed(2)}
            </div>
          </div>
        `).join('')}
      </div>
      <div class="irp-card-body">
        Al bloquear la ruta de <strong>${PLANTS[maxPlant]}</strong>, el sistema redistribuye la carga.
        ${diagDom
          ? `La diagonal dominante permite absorber el bloqueo sin colapsar la red.
             <strong>${PLANTS[maxBlockImpact]}</strong> sufre el mayor reajuste (${Math.abs(blockDelta[maxBlockImpact]).toFixed(2)} miles L/día).`
          : `<strong>El mal condicionamiento amplifica el impacto</strong> — la redistribución puede producir valores no físicos. Se recomienda revisar el modelo.`}
      </div>
    </div>` : `
    <div class="irp-card">
      <div class="irp-card-title">¿Qué pasa si se bloquea la ruta principal?</div>
      <div class="irp-card-body" style="color:#dc2626;">
        El sistema resultante del bloqueo es singular. No existe redistribución viable — la red colapsaría.
      </div>
    </div>`;

  // ── panel 3: vulnerabilidad ──
  const p3 = `
    <div class="irp-card">
      <div class="irp-card-title">¿Qué zona es más vulnerable ante perturbaciones?</div>
      <div class="irp-mini-grid">
        ${ZONES.map((z,i) => `
          <div class="irp-mini-cell" style="${i===mostVulnZone?'border-color:#fbbf24;background:#fffbeb;':''}">
            <div class="irp-mini-label">${z}</div>
            <div class="irp-mini-val" style="color:${margins[i]<0?'#dc2626':margins[i]<1.5?'#d97706':'#16a34a'};">${margins[i].toFixed(2)}</div>
            <div class="irp-mini-sub">margen diagonal</div>
            ${i===mostVulnZone?'<span class="irp-badge irp-badge-amber">Más vulnerable</span>':''}
            ${margins[i]<0?'<span class="irp-badge irp-badge-red">No dominante</span>':''}
          </div>
        `).join('')}
      </div>
      <div class="irp-card-body">
        <strong>${ZONES[mostVulnZone]}</strong> es la zona más vulnerable (margen = ${margins[mostVulnZone].toFixed(2)}).
        ${margins[mostVulnZone] < 0
          ? 'Margen negativo: ante cualquier bloqueo esta zona es la primera en quedar desabastecida.'
          : margins[mostVulnZone] < 1.5
            ? 'Margen positivo pero estrecho: perturbaciones moderadas pueden comprometer su abastecimiento.'
            : 'Todas las zonas tienen margen suficiente para absorber perturbaciones menores.'}
      </div>
    </div>`;

  // ── panel 4: estabilidad ──
  const p4 = `
    <div class="irp-card">
      <div class="irp-card-title">¿El sistema es estable ante pequeños cambios?</div>
      <div class="irp-card-body">
        Índice de convergencia α = <strong style="color:${stabilityColor};">${alpha.toFixed(4)}</strong>
        — <em>${stability}</em>. ${diagDomText}
        <br><br>
        ${diagDom
          ? 'La diagonal dominante garantiza que pequeñas variaciones en los datos no alteran significativamente la solución. Los métodos iterativos convergen de forma confiable.'
          : 'La diagonal no es dominante: cambios pequeños en los datos pueden producir resultados muy distintos. Se recomienda usar Factorización LU en lugar de métodos iterativos.'}
        ${pertChange !== null ? `<br><br>
        Prueba con perturbación del 5% en diagonales: la solución varía hasta
        <strong style="color:${pertChange>15?'#dc2626':pertChange>5?'#d97706':'#16a34a'};">${pertChange.toFixed(1)}%</strong>
        en la planta más sensible.
        ${pertChange > 15 ? ' — Sistema numéricamente inestable.'
          : pertChange > 5 ? ' — Sensibilidad moderada, verificar datos de entrada.'
          : ' — Variación mínima, sistema sólido.'}` : ''}
      </div>
    </div>`;

  // ── panel 5: demanda ──
  const p5 = x10 && demandDelta ? `
    <div class="irp-card">
      <div class="irp-card-title">¿Cómo responde el sistema si la demanda sube 10%?</div>
      <div class="irp-mini-grid">
        ${PLANTS.map((p,i) => `
          <div class="irp-mini-cell">
            <div class="irp-mini-label">${p}</div>
            <div class="irp-mini-val">${x10[i].toFixed(2)}</div>
            <div class="irp-mini-sub" style="color:#0ea5e9;">▲ +${demandPct[i].toFixed(1)}%</div>
          </div>
        `).join('')}
      </div>
      <div class="irp-card-body">
        ${Math.max(...demandPct.map(Math.abs)) < 12.5
          ? 'El despacho escala proporcionalmente (~10% por planta). El sistema es lineal y predecible: se puede planificar crecimiento de demanda con confianza.'
          : 'El incremento no es proporcional entre plantas. Esto indica rutas desbalanceadas o mal condicionamiento — revisar la red antes de asumir crecimiento de demanda.'}
      </div>
    </div>` : `
    <div class="irp-card">
      <div class="irp-card-title">¿Cómo responde el sistema si la demanda sube 10%?</div>
      <div class="irp-card-body" style="color:#dc2626;">No fue posible calcular este escenario — el sistema podría ser singular.</div>
    </div>`;

  // ── panel 6: método ──
  const p6 = `
    <div class="irp-card">
      <div class="irp-card-title">Análisis del método: ${methodLabel}</div>
      <div class="irp-card-body">${methodNote(method, converged, iters.length, tol, usedNormal)}</div>
    </div>`;

  // ── conclusiones ──
  const conclusions = `
    <div class="irp-conclusion">
      <h3>Conclusiones generales</h3>
      <div class="irp-conclusion-grid">
        <div class="irp-concl-item">
          <strong>Método más útil:</strong> ${methodRec}.
          ${diagDom
            ? 'Para este sistema, los métodos iterativos son válidos; LU es la opción más exacta si se necesita precisión máxima.'
            : 'Cuando el sistema no es diagonalmente dominante, solo LU garantiza una solución confiable.'}
        </div>
        <div class="irp-limit-item">
          <strong>Limitación 1:</strong> El modelo solo contempla 3 plantas y 3 zonas. Redes reales tienen decenas de nodos y requieren técnicas de matrices dispersas.
        </div>
        <div class="irp-concl-item">
          <strong>Qué se aprendió:</strong> La estructura de la matriz A determina todo — la convergencia, la estabilidad y cómo responde la red ante bloqueos o aumentos de demanda.
        </div>
        
        <div class="irp-limit-item">
          <strong>Limitación 2:</strong> Los coeficientes de A se asumen constantes. En la práctica, capacidades y rutas cambian dinámicamente.
        </div>
        <div class="irp-concl-item">
          <strong>Cómo mejorar:</strong> Incorporar costos de transporte como pesos en los coeficientes y agregar restricciones de capacidad máxima por ruta.
        </div>
        <div class="irp-limit-item">
          <strong>Limitación 3:</strong> No se modela incertidumbre en la demanda. Un análisis de sensibilidad estocástico daría resultados más robustos para decisiones operativas reales.
        </div>
      </div>
    </div>`;

  // ── render ──
  const container = document.getElementById('pA-interp');
  container.innerHTML = `
    <div style="display:flex;gap:0.5rem;align-items:center;margin-bottom:1rem;flex-wrap:wrap;padding-bottom:0.75rem;border-bottom:1px solid var(--border);">
      <span style="font-size:0.82rem;font-weight:700;color:var(--text);">Método: ${methodLabel}</span>
      ${statusBadge}
      <span class="badge badge-blue">‖r‖ = ${resNorm.toExponential(2)}</span>
      ${isCG && usedNormal ? '<span class="badge badge-amber">Sistema normal Aᵀ·A·x = Aᵀ·b</span>' : ''}
    </div>

    <div class="irp-tabs" role="tablist">
      <button class="irp-tab active" data-irp="despacho">Despacho</button>
      <button class="irp-tab" data-irp="bloqueo">Bloqueo de ruta</button>
      <button class="irp-tab" data-irp="vulnerab">Vulnerabilidad</button>
      <button class="irp-tab" data-irp="estab">Estabilidad</button>
      <button class="irp-tab" data-irp="demanda">+10% demanda</button>
      <button class="irp-tab" data-irp="metodo">Método</button>
    </div>

    <div class="irp-panel active" id="irp-despacho">${p1}</div>
    <div class="irp-panel" id="irp-bloqueo">${p2}</div>
    <div class="irp-panel" id="irp-vulnerab">${p3}</div>
    <div class="irp-panel" id="irp-estab">${p4}</div>
    <div class="irp-panel" id="irp-demanda">${p5}</div>
    <div class="irp-panel" id="irp-metodo">${p6}</div>

    ${conclusions}
  `;

  // tabs interactivos
  container.querySelectorAll('.irp-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.irp-tab').forEach(b => b.classList.remove('active'));
      container.querySelectorAll('.irp-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      container.querySelector('#irp-' + btn.dataset.irp).classList.add('active');
    });
  });
}

function methodNote(method, converged, iters, tol,usedNormal) {
  const notes = {
    jacobi: `Actualiza todas las variables a la vez usando solo valores de la iteración anterior. Es el más simple pero el más lento.
      ${converged ? `Convergió en <strong>${iters}</strong> iteraciones.` : `No convergió — la diagonal podría no ser suficientemente dominante para este sistema.`}`,
    seidel: `Mejora a Jacobi usando los valores recién calculados en el mismo ciclo. Converge aproximadamente el doble de rápido.
      ${converged ? `Convergió en <strong>${iters}</strong> iteraciones.` : `No convergió con tolerancia ${tol}.`}`,
    sor: `Acelera Gauss-Seidel con factor ω = <strong>${(parseFloat(document.getElementById('pA-omega')?.value)||1.0).toFixed(2)}</strong>.
      ω = 1 equivale a Gauss-Seidel; un ω óptimo puede reducir iteraciones a la mitad.
      ${converged ? `Convergió en <strong>${iters}</strong> iteración${iters!==1?'es':''}.` : `No convergió — probar ω más cercano a 1.0.`}`,
    lu: `Método directo: factoriza A = L·U una sola vez y resuelve por sustitución. Exacto hasta precisión de máquina, sin iteraciones.
      Solución obtenida en <strong>1 paso</strong>. Recomendado cuando la diagonal no es dominante.`,
    cg: `Minimiza el error siguiendo direcciones conjugadas. Requiere A simétrica definida positiva (SPD).
      ${usedNormal ? 'A no era SPD — se resolvió el sistema normal Aᵀ·A·x = Aᵀ·b (siempre SPD).' : ''}
      Para n=3, converge en máximo 3 iteraciones exactas.
      ${converged ? `Convergió en <strong>${iters}</strong> iteración${iters!==1?'es':''}.` : `No convergió — revisar simetría o condicionamiento.`}`
  };
  return notes[method] || '';
}



/* ══ LU DISPLAY ══ */
function showLUMatrices(L, U) {
  const luSec = document.getElementById('pA-lu-section');
  if (!L || !U) { luSec.classList.add('hidden'); return; }
  luSec.classList.remove('hidden');

  const fmt = v => v.toFixed(4);
  const matHTML = (M, name) => {
    const rows = M.map(r =>
      `<div class="mx-row">${r.map(v => `<div class="mx-cell">${fmt(v)}</div>`).join('')}</div>`
    ).join('');
    return `<div class="mx-block"><div class="mx-label">${name}</div>${rows}</div>`;
  };

  document.getElementById('pA-lu-display').innerHTML = `
    <div class="mx-wrap">
      ${matHTML(L, 'Matriz L (triangular inferior)')}
      ${matHTML(U, 'Matriz U (triangular superior)')}
    </div>
    <p style="font-size:0.78rem;color:#6b7280;margin-top:0.5rem;">
      Verificación: <strong>A = L · U</strong>. La solución se obtiene resolviendo primero L·y = b y luego U·x = y.
    </p>
  `;
}

/* ══ MAIN ══ */
function runSimulacion() {
  const { A, b } = getMatrix();
  const method = document.getElementById('pA-method').value;
  const tol    = parseFloat(document.getElementById('pA-tol').value);

  // Validate
  for (let i = 0; i < 3; i++) {
    if (Math.abs(A[i][i]) < 1e-12) {
      alert(`Error: el elemento diagonal A[${i+1}][${i+1}] es cero o casi cero. El sistema no puede resolverse con este método.`);
      return;
    }
  }

  let result;
  switch (method) {
    case 'jacobi':  result = solveJacobi(A, b, tol); break;
    case 'seidel':  result = solveSeidel(A, b, tol); break;
    case 'sor': {
      const omegaVal = parseFloat(document.getElementById('pA-omega')?.value) || 1.0;
      const omegaClamped = Math.min(Math.max(omegaVal, 0.01), 1.99);
      result = solveSOR(A, b, tol, 300, omegaClamped);
      break;
    }
    case 'lu':      result = solveLU(A, b);           break;
    case 'cg':      result = solveCG(A, b, tol);      break;
    default: return;
  }

  const { x, iters } = result;
  const isLU = method === 'lu';
  const isCG = method === 'cg';
  const lastErr = iters[iters.length - 1].err;
  const converged = isLU || isCG && lastErr < tol || (!isLU && !isCG && lastErr < tol);

  // ─ Result cards
  document.getElementById('pA-rx1').textContent = x[0].toFixed(5);
  document.getElementById('pA-rx2').textContent = x[1].toFixed(5);
  document.getElementById('pA-rx3').textContent = x[2].toFixed(5);

  // ─ Status cards
  const statusEl = document.getElementById('pA-status');
  statusEl.textContent = converged ? '✓ Convergió' : '✗ No convergió';
  statusEl.style.color = converged ? '#10b981' : '#ef4444';

  document.getElementById('pA-iters').textContent = `${iters.length} iteración${iters.length !== 1 ? 'es' : ''}`;
  document.getElementById('pA-resnorm').textContent = residualNorm(A, x, b).toExponential(4);
  document.getElementById('pA-alpha').textContent = convergenceIndex(A).toFixed(4);

  // ─ Table
  buildTable(iters, tol, isLU, isCG);

  // ─ Chart
  if (!isLU) {
    document.getElementById('pA-chart-section').classList.remove('hidden');
    renderChart(iters, tol);
  } else {
    document.getElementById('pA-chart-section').classList.add('hidden');
  }

  // ─ LU matrices
  showLUMatrices(result.L, result.U);

  // ─ Interpretation
  buildInterp(x, iters, method, tol, A, b, result);

  // ─ Show results
  const ra = document.getElementById('pA-results');
  ra.classList.add('visible');
  setTimeout(() => ra.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
}

/* ══ INIT ══ */
document.addEventListener('DOMContentLoaded', () => {
  loadPreset('ideal');

  document.getElementById('pA-run').addEventListener('click', runSimulacion);

  document.getElementById('pA-preset-ideal').addEventListener('click', () => loadPreset('ideal'));
  document.getElementById('pA-preset-stress').addEventListener('click', () => loadPreset('stress'));
  document.getElementById('pA-preset-bad').addEventListener('click', () => loadPreset('bad'));
});

/* ══ OMEGA CONTROLS ══ */
function toggleOmega() {
  const method = document.getElementById('pA-method').value;
  const group  = document.getElementById('pA-omega-group');
  group.style.display = method === 'sor' ? 'block' : 'none';
}

function updateOmegaLabel() {
  const input  = document.getElementById('pA-omega');
  const slider = document.getElementById('pA-omega-slider');
  const label  = document.getElementById('pA-omega-label');
  let val = parseFloat(input.value) || 1.0;
  val = Math.min(Math.max(val, 0.01), 1.99);
  slider.value = val;
  label.textContent = val.toFixed(2);
}

function syncOmegaFromSlider() {
  const slider = document.getElementById('pA-omega-slider');
  const input  = document.getElementById('pA-omega');
  const label  = document.getElementById('pA-omega-label');
  const val = parseFloat(slider.value);
  input.value = val.toFixed(2);
  label.textContent = val.toFixed(2);
}

function setOmega(val) {
  const input  = document.getElementById('pA-omega');
  const slider = document.getElementById('pA-omega-slider');
  const label  = document.getElementById('pA-omega-label');
  input.value  = val.toFixed(2);
  slider.value = val;
  label.textContent = val.toFixed(2);
}

function switchCase(caseName){

    document.querySelectorAll('.tab-panel').forEach(panel=>{
        panel.classList.remove('active');
    });

    document.querySelectorAll('.tab-btn').forEach(btn=>{
        btn.classList.remove('active');
    });

    document.getElementById(`case-${caseName}`)
        .classList.add('active');

    event.currentTarget.classList.add('active');
}
const tabButtons = document.querySelectorAll('.tab-btn');

tabButtons.forEach(btn=>{

    btn.addEventListener('click',()=>{

        const target = btn.dataset.case;

        document.querySelectorAll('.tab-btn')
            .forEach(b=>b.classList.remove('active'));

        document.querySelectorAll('.tab-panel')
            .forEach(p=>p.classList.remove('active'));

        btn.classList.add('active');

        document.getElementById(`case-${target}`)
            .classList.add('active');
    });

});
document.querySelectorAll('.method-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.method-tab').forEach(t => {
      t.classList.remove('active');
      t.setAttribute('aria-selected', 'false');
    });
    document.querySelectorAll('.method-panel').forEach(p => p.classList.remove('active'));

    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    document.getElementById(tab.dataset.target).classList.add('active');
  });
});
