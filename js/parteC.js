'use strict';

const DEFAULT_DATA = [
  { x: 1,  y: 8  },
  { x: 5,  y: 10 },
  { x: 10, y: 13 },
  { x: 15, y: 16 },
  { x: 20, y: 19 },
  { x: 30, y: 22 }
];

/* ══ LEER PUNTOS DEL FORMULARIO ══ */
function getPoints() {
  const rows = document.querySelectorAll('#pC-data-table tbody tr');
  const pts = [];
  rows.forEach(tr => {
    const x = parseFloat(tr.querySelector('.pC-x').value);
    const y = parseFloat(tr.querySelector('.pC-y').value);
    if (!isNaN(x) && !isNaN(y)) pts.push({ x, y });
  });
  pts.sort((a, b) => a.x - b.x);
  return pts;
}

/* ══ RENDER TABLE ROWS ══ */
function renderDataTable(data) {
  const tbody = document.querySelector('#pC-data-table tbody');
  tbody.innerHTML = '';
  data.forEach((pt, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="padding:0.3rem 0.5rem;font-size:0.78rem;color:var(--muted);">${i + 1}</td>
      <td style="padding:0.3rem 0.4rem;">
        <input type="number" class="pC-x" value="${pt.x}" step="0.5"
          style="width:70px;height:30px;padding:0 0.5rem;border:1px solid var(--border2);border-radius:5px;font-family:var(--mono);font-size:0.8rem;"/>
      </td>
      <td style="padding:0.3rem 0.4rem;">
        <input type="number" class="pC-y" value="${pt.y}" step="0.01"
          style="width:80px;height:30px;padding:0 0.5rem;border:1px solid var(--border2);border-radius:5px;font-family:var(--mono);font-size:0.8rem;"/>
      </td>
      <td style="padding:0.3rem 0.4rem;">
        <button onclick="removeRow(this)" style="height:28px;width:28px;border:1px solid #fecaca;border-radius:5px;background:#fef2f2;color:#dc2626;cursor:pointer;font-size:0.85rem;">×</button>
      </td>`;
    tbody.appendChild(tr);
  });
}

function addRow() {
  const pts = getPoints();
  const lastX = pts.length > 0 ? pts[pts.length - 1].x + 5 : 35;
  renderDataTable([...pts, { x: lastX, y: 0 }]);
}

function removeRow(btn) {
  btn.closest('tr').remove();
}

function loadDefaultData() {
  renderDataTable(DEFAULT_DATA);
}

/* ══════════════════════════════════════
   MÉTODO 1 — LAGRANGE
══════════════════════════════════════ */
function lagrange(pts, x) {
  const n = pts.length;
  let P = 0;
  const Lvals = [];
  for (let i = 0; i < n; i++) {
    let num = 1, den = 1;
    for (let j = 0; j < n; j++) {
      if (j !== i) {
        num *= (x - pts[j].x);
        den *= (pts[i].x - pts[j].x);
      }
    }
    const Li = num / den;
    Lvals.push({ i, Li: +Li.toFixed(6) });
    P += pts[i].y * Li;
  }
  return { P, Lvals };
}

/* Tabla de Li para mostrar en el DOM */
function lagrangeBasisTable(pts, xEval) {
  const n = pts.length;
  const rows = [];
  for (let i = 0; i < n; i++) {
    let num = 1, den = 1;
    const numFactors = [], denFactors = [];
    for (let j = 0; j < n; j++) {
      if (j !== i) {
        numFactors.push(`(${xEval} − ${pts[j].x})`);
        denFactors.push(`(${pts[i].x} − ${pts[j].x})`);
        num *= (xEval - pts[j].x);
        den *= (pts[i].x - pts[j].x);
      }
    }
    const Li = num / den;
    rows.push({
      i, xi: pts[i].x, yi: pts[i].y,
      numStr: numFactors.join('·'),
      denStr: denFactors.join('·'),
      Li: +Li.toFixed(6),
      yiLi: +(pts[i].y * Li).toFixed(6)
    });
  }
  return rows;
}

/* ══════════════════════════════════════
   MÉTODO 2 — NEWTON DIFERENCIAS DIVIDIDAS
══════════════════════════════════════ */
function dividedDifferences(pts) {
  const n = pts.length;
  const table = pts.map(p => [p.y]);   // tabla[i][0] = yi
  for (let j = 1; j < n; j++) {
    for (let i = 0; i < n - j; i++) {
      const val = (table[i + 1][j - 1] - table[i][j - 1]) /
                  (pts[i + j].x - pts[i].x);
      if (table[i].length <= j) table[i].push(val);
      else table[i][j] = val;
    }
  }
  return table;
}

function newton(pts, x) {
  const n = pts.length;
  const dd = dividedDifferences(pts);
  // coeficientes: dd[0][0], dd[0][1], dd[0][2], ...
  let P = 0;
  let product = 1;
  const terms = [];
  for (let i = 0; i < n; i++) {
    const coef = dd[0][i];
    const contrib = coef * product;
    terms.push({
      i,
      coef: +coef.toFixed(8),
      product: +product.toFixed(8),
      contrib: +contrib.toFixed(8)
    });
    P += contrib;
    product *= (x - pts[i].x);
  }
  return { P, terms, dd };
}

/* ══════════════════════════════════════
   MÉTODO 3 — SPLINES CÚBICOS NATURALES
══════════════════════════════════════ */
function cubicSplines(pts) {
  const n = pts.length;
  const m = n - 1;   // número de intervalos

  // Distancias h
  const h = [];
  for (let i = 0; i < m; i++) h.push(pts[i + 1].x - pts[i].x);

  // Sistema tridiagonal para c (condición natural c0 = cn = 0)
  // Dimensión interna: (n-2) × (n-2)
  const size = n - 2;
  if (size <= 0) return null;   // necesita al menos 3 puntos

  // Armar sistema Ac = b'
  const A = Array.from({ length: size }, () => Array(size).fill(0));
  const bv = Array(size).fill(0);

  for (let i = 0; i < size; i++) {
    const ii = i + 1;   // índice global (1..n-2)
    A[i][i] = 2 * (h[ii - 1] + h[ii]);
    if (i > 0)       A[i][i - 1] = h[ii - 1];
    if (i < size - 1) A[i][i + 1] = h[ii];
    bv[i] = 3 * ((pts[ii + 1].y - pts[ii].y) / h[ii] -
                  (pts[ii].y - pts[ii - 1].y) / h[ii - 1]);
  }

  // Resolver sistema tridiagonal (Thomas algorithm)
  const c_inner = thomasAlgorithm(A, bv, size);

  // Coeficientes completos c0..cn (con c0=cn=0 por spline natural)
  const c = [0, ...c_inner, 0];

  // Calcular d y b
  const d = [], b = [];
  for (let i = 0; i < m; i++) {
    d.push((c[i + 1] - c[i]) / (3 * h[i]));
    b.push((pts[i + 1].y - pts[i].y) / h[i] -
           h[i] * (2 * c[i] + c[i + 1]) / 3);
  }

  // Coeficientes a = yi
  const a = pts.slice(0, m).map(p => p.y);

  return { a, b, c: c.slice(0, m), d, h };
}

/* Thomas (eliminación hacia adelante + sustitución hacia atrás) */
function thomasAlgorithm(A, bv, n) {
  const a_ = Array(n).fill(0), b_ = Array(n).fill(0),
        c_ = Array(n).fill(0), d_ = [...bv];
  for (let i = 0; i < n; i++) {
    b_[i] = A[i][i];
    if (i > 0)     a_[i] = A[i][i - 1];
    if (i < n - 1) c_[i] = A[i][i + 1];
  }
  // Forward sweep
  const w = [...b_], g = [...d_];
  for (let i = 1; i < n; i++) {
    const m_ = a_[i] / w[i - 1];
    w[i] = b_[i] - m_ * c_[i - 1];
    g[i] = d_[i] - m_ * g[i - 1];
  }
  // Back substitution
  const x = Array(n).fill(0);
  x[n - 1] = g[n - 1] / w[n - 1];
  for (let i = n - 2; i >= 0; i--) {
    x[i] = (g[i] - c_[i] * x[i + 1]) / w[i];
  }
  return x;
}

/* Evaluar spline en x */
function evalSpline(pts, spline, x) {
  const m = pts.length - 1;
  let seg = m - 1;
  for (let i = 0; i < m; i++) {
    if (x <= pts[i + 1].x) { seg = i; break; }
  }
  const dx = x - pts[seg].x;
  const { a, b, c, d } = spline;
  return a[seg] + b[seg]*dx + c[seg]*dx*dx + d[seg]*dx*dx*dx;
}

/* ══ GENERAR CURVA DENSA PARA GRÁFICO ══ */
function denseCurve(pts, method, spline, numPts = 200) {
  const xMin = pts[0].x, xMax = pts[pts.length - 1].x;
  const step = (xMax - xMin) / numPts;
  const curve = [];
  for (let i = 0; i <= numPts; i++) {
    const x = xMin + i * step;
    let y;
    if (method === 'lagrange') {
      y = lagrange(pts, x).P;
    } else if (method === 'newton') {
      y = newton(pts, x).P;
    } else {
      y = evalSpline(pts, spline, x);
    }
    curve.push({ x: +x.toFixed(4), y: +y.toFixed(6) });
  }
  return curve;
}

/* ══ CHARTS ══ */
let chartMain = null, chartError = null, chartSpline = null;

function renderMainChart(pts, lagCurve, newtonCurve, splineCurve, xEval, results) {
  const ctx = document.getElementById('pC-chart-main').getContext('2d');
  if (chartMain) { chartMain.destroy(); chartMain = null; }

  const toData = curve => curve.map(p => ({ x: p.x, y: p.y }));

  chartMain = new Chart(ctx, {
    type: 'scatter',
    data: {
      datasets: [
        {
          label: 'Lagrange',
          data: toData(lagCurve),
          type: 'line',
          borderColor: '#2563eb',
          backgroundColor: 'transparent',
          borderWidth: 2, pointRadius: 0, tension: 0.3, showLine: true
        },
        {
          label: 'Newton',
          data: toData(newtonCurve),
          type: 'line',
          borderColor: '#16a34a',
          backgroundColor: 'transparent',
          borderWidth: 2, pointRadius: 0, tension: 0.3, showLine: true,
          borderDash: [6, 3]
        },
        {
          label: 'Splines cúbicos',
          data: toData(splineCurve),
          type: 'line',
          borderColor: '#dc2626',
          backgroundColor: 'rgba(220,38,38,0.05)',
          borderWidth: 2.5, pointRadius: 0, tension: 0.1, showLine: true, fill: true
        },
        {
          label: 'Datos reales',
          data: pts.map(p => ({ x: p.x, y: p.y })),
          type: 'scatter',
          backgroundColor: '#111827',
          borderColor: '#111827',
          pointRadius: 6, pointStyle: 'circle'
        },
        ...(xEval !== null ? [{
          label: `Día evaluado (x = ${xEval})`,
          data: [
            { x: xEval, y: results.lagrange },
            { x: xEval, y: results.newton },
            { x: xEval, y: results.spline }
          ],
          type: 'scatter',
          backgroundColor: ['#2563eb', '#16a34a', '#dc2626'],
          pointRadius: 9, pointStyle: 'crossRot',
          borderColor: '#111827', borderWidth: 1
        }] : [])
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        x: {
          type: 'linear',
          grid: { color: '#f3f4f6' },
          ticks: { color: '#6b7280', font: { size: 10 } },
          title: { display: true, text: 'Día del mes', color: '#6b7280', font: { size: 11 } }
        },
        y: {
          grid: { color: '#f3f4f6' },
          ticks: { color: '#6b7280', font: { size: 10 } },
          title: { display: true, text: 'Precio (Bs)', color: '#6b7280', font: { size: 11 } }
        }
      },
      plugins: {
        legend: { labels: { color: '#374151', font: { size: 11 }, boxWidth: 20 } },
        title: { display: true, text: 'Curva interpolada de precios — Comparación de métodos', color: '#374151', font: { size: 12 } },
        tooltip: {
          callbacks: {
            label: ctx => `${ctx.dataset.label}: ${Number(ctx.parsed.y).toFixed(4)} Bs`
          }
        }
      }
    }
  });
}

function renderSplineChart(pts, spline) {
  const ctx = document.getElementById('pC-chart-spline').getContext('2d');
  if (chartSpline) { chartSpline.destroy(); chartSpline = null; }

  const m = pts.length - 1;
  const colors = ['#dc2626','#f97316','#eab308','#16a34a','#2563eb','#9333ea','#ec4899'];
  const datasets = [];

  for (let seg = 0; seg < m; seg++) {
    const xS = pts[seg].x, xE = pts[seg + 1].x;
    const npts = 40;
    const segData = [];
    for (let k = 0; k <= npts; k++) {
      const x = xS + (xE - xS) * k / npts;
      const dx = x - pts[seg].x;
      const y = spline.a[seg] + spline.b[seg]*dx +
                spline.c[seg]*dx*dx + spline.d[seg]*dx*dx*dx;
      segData.push({ x: +x.toFixed(4), y: +y.toFixed(4) });
    }
    datasets.push({
      label: `S${seg}(x) — [${pts[seg].x}, ${pts[seg+1].x}]`,
      data: segData,
      type: 'line',
      borderColor: colors[seg % colors.length],
      backgroundColor: 'transparent',
      borderWidth: 2.5, pointRadius: 0, showLine: true, tension: 0.1
    });
  }

  // Nodos
  datasets.push({
    label: 'Nodos',
    data: pts.map(p => ({ x: p.x, y: p.y })),
    type: 'scatter',
    backgroundColor: '#111827', pointRadius: 6
  });

  chartSpline = new Chart(ctx, {
    type: 'scatter',
    data: { datasets },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        x: {
          type: 'linear',
          grid: { color: '#f3f4f6' },
          ticks: { color: '#6b7280', font: { size: 10 } },
          title: { display: true, text: 'Día', color: '#6b7280', font: { size: 11 } }
        },
        y: {
          grid: { color: '#f3f4f6' },
          ticks: { color: '#6b7280', font: { size: 10 } },
          title: { display: true, text: 'Precio (Bs)', color: '#6b7280', font: { size: 11 } }
        }
      },
      plugins: {
        legend: { labels: { color: '#374151', font: { size: 10 }, boxWidth: 16 } },
        title: { display: true, text: 'Splines cúbicos — Tramos individuales S₀, S₁, S₂…', color: '#374151', font: { size: 12 } }
      }
    }
  });
}

function renderErrorChart(pts, lagCurve, newtonCurve, splineCurve) {
  const ctx = document.getElementById('pC-chart-error').getContext('2d');
  if (chartError) { chartError.destroy(); chartError = null; }

  // Error relativo en los nodos (Lagrange y Newton vs Spline como referencia)
  const nNodes = pts.length;
  const labels = pts.map(p => `Día ${p.x}`);
  const lagErr = pts.map(p => {
    const yL = lagrange(pts, p.x).P;
    return Math.abs(yL - p.y);
  });
  const newErr = pts.map(p => {
    const yN = newton(pts, p.x).P;
    return Math.abs(yN - p.y);
  });

  chartError = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Error Lagrange en nodos',
          data: lagErr,
          backgroundColor: 'rgba(37,99,235,0.7)',
          borderColor: '#2563eb', borderWidth: 1
        },
        {
          label: 'Error Newton en nodos',
          data: newErr,
          backgroundColor: 'rgba(22,163,74,0.7)',
          borderColor: '#16a34a', borderWidth: 1
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        x: { ticks: { color: '#6b7280', font: { size: 10 } }, grid: { display: false } },
        y: {
          ticks: { color: '#6b7280', font: { size: 10 } },
          title: { display: true, text: 'Error absoluto en nodo (Bs)', color: '#6b7280', font: { size: 11 } },
          min: 0
        }
      },
      plugins: {
        legend: { labels: { color: '#374151', font: { size: 11 }, boxWidth: 16 } },
        title: { display: true, text: 'Error en los nodos conocidos (debe ser ≈ 0)', color: '#374151', font: { size: 12 } },
        tooltip: {
          callbacks: { label: ctx => `${ctx.dataset.label}: ${Number(ctx.raw).toExponential(4)} Bs` }
        }
      }
    }
  });
}

/* ══ TABLA DIFERENCIAS DIVIDIDAS ══ */
function buildNewtonDDTable(pts, dd) {
  const n = pts.length;
  const table = document.getElementById('pC-dd-table');
  if (!table) return;

  let html = '<thead><tr><th>i</th><th>x</th><th>f[·]</th>';
  for (let j = 1; j < n; j++) html += `<th>Orden ${j}</th>`;
  html += '</tr></thead><tbody>';

  for (let i = 0; i < n; i++) {
    html += `<tr><td>${i}</td><td>${pts[i].x}</td>`;
    for (let j = 0; j < n - i; j++) {
      const v = dd[i][j];
      html += `<td style="color:${j===0?'var(--text)':j===1?'#2563eb':'#9333ea'};">${v !== undefined ? v.toFixed(6) : '—'}</td>`;
    }
    for (let j = n - i; j < n; j++) html += '<td>—</td>';
    html += '</tr>';
  }
  html += '</tbody>';
  table.innerHTML = html;
}

/* ══ TABLA LAGRANGE BASIS ══ */
function buildLagrangeTable(basisRows) {
  const table = document.getElementById('pC-lag-table');
  if (!table) return;
  let html = `<thead><tr>
    <th>i</th><th>xᵢ</th><th>yᵢ</th>
    <th>Numerador</th><th>Denominador</th>
    <th>Lᵢ(x)</th><th>yᵢ·Lᵢ(x)</th>
  </tr></thead><tbody>`;
  let sumYL = 0;
  basisRows.forEach(r => {
    sumYL += r.yiLi;
    html += `<tr>
      <td>${r.i}</td><td>${r.xi}</td><td>${r.yi}</td>
      <td style="font-family:var(--mono);font-size:0.75rem;color:#6b7280;">${r.numStr}</td>
      <td style="font-family:var(--mono);font-size:0.75rem;color:#6b7280;">${r.denStr}</td>
      <td style="color:#2563eb;font-weight:600;">${r.Li.toFixed(6)}</td>
      <td style="color:#374151;font-weight:600;">${r.yiLi.toFixed(6)}</td>
    </tr>`;
  });
  html += `<tr style="background:#eff6ff;font-weight:700;">
    <td colspan="6" style="text-align:right;color:#1e40af;">P(x) = Σ yᵢ·Lᵢ(x) =</td>
    <td style="color:#1d4ed8;">${sumYL.toFixed(6)}</td>
  </tr>`;
  html += '</tbody>';
  table.innerHTML = html;
}

/* ══ TABLA SPLINE COEFICIENTES ══ */
function buildSplineTable(pts, sp) {
  const table = document.getElementById('pC-spline-table');
  if (!table) return;
  const m = pts.length - 1;
  let html = `<thead><tr>
    <th>Seg.</th><th>Intervalo</th>
    <th>aᵢ</th><th>bᵢ</th><th>cᵢ</th><th>dᵢ</th>
    <th>Fórmula Sᵢ(x)</th>
  </tr></thead><tbody>`;
  for (let i = 0; i < m; i++) {
    const ai = sp.a[i].toFixed(4), bi = sp.b[i].toFixed(4),
          ci = sp.c[i].toFixed(4), di = sp.d[i].toFixed(4);
    const sign = v => v >= 0 ? `+ ${Math.abs(v).toFixed(4)}` : `− ${Math.abs(v).toFixed(4)}`;
    html += `<tr>
      <td>S${i}</td>
      <td style="font-family:var(--mono);font-size:0.78rem;">[${pts[i].x}, ${pts[i+1].x}]</td>
      <td style="color:#dc2626;">${ai}</td>
      <td style="color:#f97316;">${bi}</td>
      <td style="color:#eab308;">${ci}</td>
      <td style="color:#16a34a;">${di}</td>
      <td style="font-family:var(--mono);font-size:0.72rem;color:#6b7280;">
        ${ai} ${sign(sp.b[i])}(x−${pts[i].x}) ${sign(sp.c[i])}(x−${pts[i].x})² ${sign(sp.d[i])}(x−${pts[i].x})³
      </td>
    </tr>`;
  }
  html += '</tbody>';
  table.innerHTML = html;
}
function buildInterpC(pts, results, xEval, spline, lagBasis, newtonResult) {
  const container = document.getElementById('pC-interp');
  if (!container) return;

  const n = pts.length;
  const yMin = Math.min(...pts.map(p => p.y));
  const yMax = Math.max(...pts.map(p => p.y));
  const xMin = pts[0].x, xMax = pts[pts.length - 1].x;
  const totalIncrease = yMax - yMin;
  const pctIncrease   = ((yMax - yMin) / yMin * 100).toFixed(1);

  const xBar = pts.reduce((s, p) => s + p.x, 0) / n;
  const yBar = pts.reduce((s, p) => s + p.y, 0) / n;
  const slope = pts.reduce((s, p) => s + (p.x - xBar) * (p.y - yBar), 0) /
                pts.reduce((s, p) => s + (p.x - xBar) ** 2, 0);
  const r2num = pts.reduce((s, p) => s + (p.x - xBar) * (p.y - yBar), 0) ** 2;
  const r2den = pts.reduce((s, p) => s + (p.x - xBar) ** 2, 0) *
                pts.reduce((s, p) => s + (p.y - yBar) ** 2, 0);
  const R2 = (r2num / r2den * 100).toFixed(1);

  const testX = [];
  for (let i = 0; i < n - 1; i++) testX.push((pts[i].x + pts[i+1].x) / 2);
  const diffs = testX.map(x => {
    const yL = lagrange(pts, x).P;
    const yN = newton(pts, x).P;
    const yS = evalSpline(pts, spline, x);
    return Math.max(Math.abs(yL - yS), Math.abs(yN - yS));
  });
  const maxDiff = Math.max(...diffs);

  const hVals = [];
  for (let i = 0; i < n - 1; i++) hVals.push(pts[i+1].x - pts[i].x);
  const hMean = hVals.reduce((s, v) => s + v, 0) / hVals.length;
  const hStd  = Math.sqrt(hVals.reduce((s, v) => s + (v - hMean) ** 2, 0) / hVals.length);
  const dispersed = hStd > hMean * 0.4;

  const fmtBs = v => `${v.toFixed(4)} Bs`;
  const hasEval = xEval !== null;

  // ── panel 1: precio estimado ──
  const p1 = `
    <div class="irpc-card">
      <div class="irpc-card-title">¿Cuál sería el precio en un día sin dato?</div>
      ${hasEval ? `
      <div class="irpc-mini-grid">
        <div class="irpc-mini-cell">
          <div class="irpc-mini-label">LAGRANGE</div>
          <div class="irpc-mini-val" style="color:#1d4ed8;">${fmtBs(results.lagrange)}</div>
          <div class="irpc-mini-sub">día ${xEval}</div>
        </div>
        <div class="irpc-mini-cell">
          <div class="irpc-mini-label">NEWTON</div>
          <div class="irpc-mini-val" style="color:#15803d;">${fmtBs(results.newton)}</div>
          <div class="irpc-mini-sub">día ${xEval}</div>
        </div>
        <div class="irpc-mini-cell" style="border-color:#276221;background:#eaf5e2;">
          <div class="irpc-mini-label">SPLINE ★</div>
          <div class="irpc-mini-val" style="color:#276221;">${fmtBs(results.spline)}</div>
          <div class="irpc-mini-sub">día ${xEval}</div>
        </div>
      </div>
      <div class="irpc-card-body">
        Diferencia máxima entre métodos: <strong>${Math.abs(results.lagrange - results.spline).toFixed(4)} Bs</strong>.
        ${Math.abs(results.lagrange - results.spline) < 0.5
          ? '<div class="irpc-ok">Los tres métodos coinciden — estimación confiable.</div>'
          : '<div class="irpc-alert">Diferencia notable entre métodos. Confiar en el Spline cúbico por su menor oscilación.</div>'}
      </div>` : `
      <div class="irpc-card-body" style="color:#6b7280;">
        Ingresa un día de evaluación en el formulario para ver la estimación de precio.
      </div>`}
    </div>`;

  // ── panel 2: tendencia ──
  const p2 = `
    <div class="irpc-card">
      <div class="irpc-card-title">¿Cómo se comporta la curva de precios durante el mes?</div>
      <div class="irpc-stats-grid">
        <div class="irpc-stat-cell">
          <div class="irpc-stat-label">PRECIO INICIAL</div>
          <div class="irpc-stat-val">${yMin.toFixed(2)} Bs</div>
          <div class="irpc-mini-sub">Día ${pts[0].x}</div>
        </div>
        <div class="irpc-stat-cell">
          <div class="irpc-stat-label">PRECIO FINAL</div>
          <div class="irpc-stat-val">${yMax.toFixed(2)} Bs</div>
          <div class="irpc-mini-sub">Día ${pts[n-1].x}</div>
        </div>
        <div class="irpc-stat-cell">
          <div class="irpc-stat-label">INCREMENTO</div>
          <div class="irpc-stat-val" style="color:#dc2626;">+${totalIncrease.toFixed(2)} Bs</div>
          <div class="irpc-mini-sub">+${pctIncrease}%</div>
        </div>
        <div class="irpc-stat-cell">
          <div class="irpc-stat-label">PENDIENTE</div>
          <div class="irpc-stat-val">${Math.abs(slope).toFixed(4)}</div>
          <div class="irpc-mini-sub">Bs/día</div>
        </div>
      </div>
      <div class="irpc-card-body">
        Tendencia <strong>${slope > 0 ? 'ascendente' : 'descendente'}</strong>.
        R² = <strong>${R2}%</strong> —
        ${Number(R2) > 80 ? 'la tendencia es predominantemente lineal.' : 'la curva tiene componentes no lineales relevantes.'}
        ${slope > 0.3
          ? ' La tasa de incremento es significativa y podría indicar un proceso inflacionario sostenido.'
          : ' La variación es moderada y consistente con fluctuaciones normales de mercado.'}
      </div>
    </div>`;

  // ── panel 3: confiabilidad ──
  const p3 = `
    <div class="irpc-method-box">
      <div class="irpc-method-title">Lagrange</div>
      Exacto en los ${n} nodos. Error O(h^${n}) entre nodos.
      ${n > 6 ? 'Con más de 6 puntos puede oscilar significativamente (fenómeno de Runge).' : 'Confiable para este número de puntos.'}
    </div>
    <div class="irpc-method-box">
      <div class="irpc-method-title">Newton</div>
      Matemáticamente equivalente a Lagrange — mismo polinomio, diferente representación.
      Ventaja: agregar un nuevo punto solo requiere calcular un término más. Error idéntico al de Lagrange.
    </div>
    <div class="irpc-method-box best">
      <div class="irpc-method-title">Spline Cúbico ★ Más confiable</div>
      Usa polinomios cúbicos por tramo. Garantiza continuidad de 1ª y 2ª derivada en los nodos.
      Evita el fenómeno de Runge. Error O(h⁴) por tramo.
      Es el método más confiable para datos de precios de mercado.
    </div>
    <div class="irpc-card-body" style="margin-top:0.5rem;">
      Diferencia máxima Lagrange vs Spline en puntos intermedios: <strong>${maxDiff.toFixed(4)} Bs</strong>.
      ${maxDiff < 0.5 ? '<div class="irpc-ok">Excelente coincidencia — datos con distribución regular.</div>'
        : maxDiff < 2  ? '<div class="irpc-alert">Diferencia moderada — el Spline suaviza oscilaciones del polinomio global.</div>'
        : '<div class="irpc-alert">Diferencia significativa — se recomienda usar Spline cúbico para esta distribución.</div>'}
    </div>`;

  // ── panel 4: dispersión ──
  const p4 = `
    <div class="irpc-card">
      <div class="irpc-card-title">¿Qué pasa si los datos son muy dispersos?</div>
      <div class="irpc-card-body">
        Intervalos actuales (hᵢ = xᵢ₊₁ − xᵢ):
        <div style="margin:0.5rem 0;">
          ${hVals.map((h, i) => `
            <span class="irpc-h-pill" style="
              background:${Math.abs(h - hMean) > hMean * 0.5 ? '#fef2f2' : '#f4faf0'};
              border:1px solid ${Math.abs(h - hMean) > hMean * 0.5 ? '#fca5a5' : '#b7d9a8'};
              color:${Math.abs(h - hMean) > hMean * 0.5 ? '#dc2626' : '#1a4718'};">
              h${i} = ${h}
            </span>`).join('')}
        </div>
        h̄ = <strong>${hMean.toFixed(2)}</strong> · σ = <strong>${hStd.toFixed(2)}</strong>
        ${dispersed
          ? `<div class="irpc-alert" style="margin-top:0.5rem;">
              Datos irregularmente espaciados detectados (σ/h̄ = ${(hStd/hMean*100).toFixed(0)}%).
              Lagrange y Newton pueden oscilar entre nodos. Los Splines son especialmente robustos en este escenario.
              Se recomienda agregar puntos intermedios donde los intervalos son grandes.
            </div>`
          : `<div class="irpc-ok" style="margin-top:0.5rem;">
              Distribución relativamente regular. Los tres métodos producen resultados comparables y confiables.
            </div>`}
      </div>
    </div>`;

  // ── conclusiones ──
  const conclusions = `
    <div class="irpc-conclusion">
      <h3>Conclusiones generales</h3>
      <div class="irpc-conclusion-grid">
        <div class="irpc-concl-item">
          <strong>Método más útil:</strong> Spline cúbico. Evita oscilaciones, garantiza suavidad y es el más confiable para datos económicos con variaciones no lineales.
        </div>
        <div class="irpc-limit-item">
          <strong>Limitación 1:</strong> El modelo interpola, no extrapola — las estimaciones fuera del rango día ${xMin}–${xMax} no son confiables.
        </div>
        <div class="irpc-concl-item">
          <strong>Cómo mejorar:</strong> Incorporar más puntos de datos y usar nodos de Chebyshev para minimizar el error de Runge en Lagrange y Newton.
        </div>
        <div class="irpc-limit-item">
          <strong>Limitación 2:</strong> No se modela estacionalidad ni factores externos (inflación, abastecimiento). Los precios reales dependen de variables no capturadas.
        </div>
        <div class="irpc-concl-item">
          <strong>Qué se aprendió:</strong> La interpolación permite estimar precios en días sin registro. La elección del método afecta directamente la calidad de la estimación.
        </div>
        <div class="irpc-limit-item">
          <strong>Limitación 3:</strong> Con pocos puntos (n &lt; 4), todos los métodos producen resultados similares y poco representativos de la curva real.
        </div>
      </div>
    </div>`;

  // ── render ──
  container.innerHTML = `
    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;margin-bottom:1rem;padding-bottom:0.75rem;border-bottom:1px solid var(--border);">
      <span style="font-size:0.82rem;font-weight:700;color:var(--text);">${n} puntos · Rango: día ${xMin}–${xMax}</span>
      <span class="badge" style="background:#eaf5e2;color:#1a4718;border:1px solid #b7d9a8;">Mín: ${yMin} Bs</span>
      <span class="badge" style="background:#fdecea;color:#922b21;border:1px solid #f5c6c6;">Máx: ${yMax} Bs</span>
      <span class="badge" style="background:#fef3c7;color:#92400e;border:1px solid #fde68a;">+${pctIncrease}%</span>
    </div>

    <div class="irpc-tabs" role="tablist">
      <button class="irpc-tab active" data-irpc="precio">Precio estimado</button>
      <button class="irpc-tab" data-irpc="tendencia">Tendencia</button>
      <button class="irpc-tab" data-irpc="confiab">Confiabilidad</button>
      <button class="irpc-tab" data-irpc="dispersion">Dispersión</button>
    </div>

    <div class="irpc-panel active" id="irpc-precio">${p1}</div>
    <div class="irpc-panel" id="irpc-tendencia">${p2}</div>
    <div class="irpc-panel" id="irpc-confiab">${p3}</div>
    <div class="irpc-panel" id="irpc-dispersion">${p4}</div>

    ${conclusions}
  `;

  container.querySelectorAll('.irpc-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.irpc-tab').forEach(b => b.classList.remove('active'));
      container.querySelectorAll('.irpc-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      container.querySelector('#irpc-' + btn.dataset.irpc).classList.add('active');
    });
  });
}

/* ══ MAIN RUN ══ */
function runSimulacionC() {
  const pts = getPoints();
  if (pts.length < 3) {
    alert('Se necesitan al menos 3 puntos para la interpolación.');
    return;
  }

  const xEvalInput = document.getElementById('pC-xeval');
  const xEval = xEvalInput && xEvalInput.value !== '' ? parseFloat(xEvalInput.value) : null;

  // Calcular spline
  const spline = cubicSplines(pts);
  if (!spline) { alert('Error calculando splines. Verifica los datos.'); return; }

  // Evaluar métodos en xEval
  let results = { lagrange: null, newton: null, spline: null };
  if (xEval !== null) {
    if (xEval < pts[0].x || xEval > pts[pts.length - 1].x) {
      if (!confirm(`El día ${xEval} está fuera del rango [${pts[0].x}, ${pts[pts.length-1].x}]. La extrapolación puede ser imprecisa. ¿Continuar?`)) return;
    }
    results.lagrange = lagrange(pts, xEval).P;
    results.newton   = newton(pts, xEval).P;
    results.spline   = (xEval < pts[0].x || xEval > pts[pts.length - 1].x)
      ? lagrange(pts, xEval).P // fuera del rango usa Lagrange
      : evalSpline(pts, spline, xEval);
  }

  // Curvas densas
  const lagCurve    = denseCurve(pts, 'lagrange', null, 300);
  const newtonCurve = denseCurve(pts, 'newton',   null, 300);
  const splineCurve = denseCurve(pts, 'spline',   spline, 300);

  // Tablas auxiliares
  const lagBasis = xEval !== null ? lagrangeBasisTable(pts, xEval) : lagrangeBasisTable(pts, pts[Math.floor(pts.length/2)].x);
  const newtonResult = newton(pts, xEval !== null ? xEval : pts[0].x);

  buildLagrangeTable(lagBasis);
  buildNewtonDDTable(pts, newtonResult.dd);
  buildSplineTable(pts, spline);

  // Gráficos
  renderMainChart(pts, lagCurve, newtonCurve, splineCurve, xEval, results);
  renderSplineChart(pts, spline);
  renderErrorChart(pts, lagCurve, newtonCurve, splineCurve);

  // Cards resultado
  if (xEval !== null) {
    document.getElementById('pC-r-lag').textContent   = results.lagrange.toFixed(4) + ' Bs';
    document.getElementById('pC-r-newt').textContent  = results.newton.toFixed(4)   + ' Bs';
    document.getElementById('pC-r-spl').textContent   = results.spline.toFixed(4)   + ' Bs';
    document.getElementById('pC-r-day').textContent   = `Día ${xEval}`;
    document.getElementById('pC-r-diff').textContent  = Math.abs(results.lagrange - results.spline).toFixed(4) + ' Bs';
  } else {
    ['pC-r-lag','pC-r-newt','pC-r-spl'].forEach(id => {
      document.getElementById(id).textContent = '—';
    });
    document.getElementById('pC-r-day').textContent  = 'Sin día eval.';
    document.getElementById('pC-r-diff').textContent = '—';
  }

  // Interpretación
  buildInterpC(pts, results, xEval, spline, lagBasis, newtonResult);

  // Mostrar resultados
  const ra = document.getElementById('pC-results');
  ra.classList.add('visible');
  setTimeout(() => ra.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
}

/* ══ INIT ══ */
document.addEventListener('DOMContentLoaded', () => {
  loadDefaultData();
  document.getElementById('pC-run').addEventListener('click', runSimulacionC);
  document.getElementById('pC-add-row').addEventListener('click', addRow);
  document.getElementById('pC-reset').addEventListener('click', loadDefaultData);
});

function mostrarMetodo(id, boton){
    document.querySelectorAll('.metodo-content')
        .forEach(div => div.style.display = 'none');
    document.querySelectorAll('.method-btn')
        .forEach(btn => btn.classList.remove('active'));
    document.getElementById(id).style.display = 'block';
    boton.classList.add('active');
}

document.querySelectorAll('.pC-table-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.pC-table-tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.pC-table-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('pC-panel-' + btn.dataset.table).classList.add('active');
  });
});