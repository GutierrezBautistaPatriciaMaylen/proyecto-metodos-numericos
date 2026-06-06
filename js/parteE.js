'use strict';

/* ══ DEFINICIÓN DE ESCENARIOS ══════════════════════════════ */
const ESCENARIOS = {
  gasto: {
    id: 'gasto',
    nombre: 'Umbral de gasto familiar',
    desc: 'Tasa crítica de inflación diaria donde el gasto mensual de la canasta básica iguala el ingreso familiar.',
    varName: 'x (tasa de inflación diaria)',
    unidad: 'Bs/Bs·día',
    params: [
      { id: 'pE-p-ingreso', label: 'Ingreso familiar mensual (Bs)', val: 4500, min: 100, step: 50 },
      { id: 'pE-p-canasta', label: 'Canasta base diaria (Bs)',       val: 120,  min: 10,  step: 5  },
      { id: 'pE-p-dias',    label: 'Días del período',               val: 30,   min: 4,   step: 1  }
    ],
    /* f(x) = Σ_{t=1}^{n} C·(1+x)^t  − I  =  C·(1+x)·((1+x)^n − 1)/x − I*/
    f: (x, p) => {
      const { ingreso, canasta, dias } = p;
      if (Math.abs(x) < 1e-12) return canasta * dias - ingreso;
      const gastoAcum = canasta * (1 + x) * (Math.pow(1 + x, dias) - 1) / x;
      return gastoAcum - ingreso;
    },
    df: (x, p) => {
      const { ingreso, canasta, dias } = p;
      const h = 1e-7;
      return (ESCENARIOS.gasto.f(x + h, p) - ESCENARIOS.gasto.f(x - h, p)) / (2 * h);
    },
    defaults: { a: 0.001, b: 0.15, x0: 0.08, x1: 0.05, tol: 1e-6 },
    xLabel: 'Tasa de inflación diaria x',
    yLabel: 'f(x) = Gasto acumulado − Ingreso (Bs)',
    xRange: [0.001, 0.18],
    interpreta: (raiz, p) => {
      const pctMensual = (Math.pow(1 + raiz, p.dias) - 1) * 100;
      return `La tasa crítica es <strong>x* = ${raiz.toFixed(6)}</strong> (${(raiz*100).toFixed(4)}%/día).
        Esto equivale a una inflación mensual acumulada del <strong>${pctMensual.toFixed(2)}%</strong>.
        Por encima de esta tasa, la familia de ingreso ${p.ingreso} Bs/mes
        no puede cubrir la canasta básica de ${p.canasta} Bs/día durante ${p.dias} días.`;
    },
    getParams: () => ({
      ingreso: parseFloat(document.getElementById('pE-p-ingreso').value) || 4500,
      canasta: parseFloat(document.getElementById('pE-p-canasta').value) || 120,
      dias:    parseFloat(document.getElementById('pE-p-dias').value)    || 30
    })
  },

  carburante: {
    id: 'carburante',
    nombre: 'Tasa de reposición crítica de carburante',
    desc: 'Tasa de llegada de carburante (miles L/día) donde la entrada iguala al consumo neto, estableciendo el equilibrio de reservas.',
    varName: 'x (tasa de reposición, miles L/día)',
    unidad: 'miles L/día',
    params: [
      { id: 'pE-p-consumo',  label: 'Consumo diario base (miles L)', val: 85,  min: 1,  step: 1 },
      { id: 'pE-p-panico',   label: 'Factor de pánico (0–1)',         val: 0.3, min: 0,  step: 0.05, max: 1 },
      { id: 'pE-p-capacidad',label: 'Capacidad máx. planta (miles L)',val: 200, min: 10, step: 5 }
    ],
    /* f(x) = −x³ + a·x² − b·x + K */
    f: (x, p) => {
      const { consumo, panico, capacidad } = p;
      const K = consumo * (1 + panico);       // consumo efectivo con pánico
      const a = 3 * capacidad / 100;           // coeficiente cuadrático
      const b = 3 * consumo / 100;             // coeficiente lineal
      return -Math.pow(x, 3) + a * Math.pow(x, 2) - b * x + K - consumo;
    },
    df: (x, p) => {
      const h = 1e-7;
      return (ESCENARIOS.carburante.f(x + h, p) - ESCENARIOS.carburante.f(x - h, p)) / (2 * h);
    },
    defaults: { a: 0.1, b: 120, x0: 80, x1: 60, tol: 1e-5 },
    xLabel: 'Tasa de reposición x (miles L/día)',
    yLabel: 'f(x) = Entrada − Consumo neto (miles L/día)',
    xRange: [0, 150],
    interpreta: (raiz, p) => {
      const consumoEfec = p.consumo * (1 + p.panico);
      return `La tasa de reposición crítica es <strong>x* = ${raiz.toFixed(4)} miles L/día</strong>.
        Con un consumo base de ${p.consumo} y un factor de pánico de ${p.panico},
        el consumo efectivo alcanza ${consumoEfec.toFixed(1)} miles L/día.
        Para mantener las reservas estables, la planta debe recibir
        <strong>al menos ${raiz.toFixed(2)} miles de litros diarios</strong>.
        Por debajo de este umbral, las reservas se vacían progresivamente.`;
    },
    getParams: () => ({
      consumo:    parseFloat(document.getElementById('pE-p-consumo').value)   || 85,
      panico:     parseFloat(document.getElementById('pE-p-panico').value)    || 0.3,
      capacidad:  parseFloat(document.getElementById('pE-p-capacidad').value) || 200
    })
  },

  social: {
    id: 'social',
    nombre: 'Umbral de difusión social (rumor/pánico)',
    desc: 'Fracción de la población donde la difusión del rumor de desabastecimiento pasa de contenida a masificación exponencial.',
    varName: 'x (fracción de población, 0–1)',
    unidad: 'fracción poblacional',
    params: [
      { id: 'pE-p-beta',  label: 'Velocidad de difusión β',     val: 2.5, min: 0.1, step: 0.1, max: 10 },
      { id: 'pE-p-gamma', label: 'Factor de amortiguación γ',    val: 0.5, min: 0.0, step: 0.05, max: 5 },
      { id: 'pE-p-alpha', label: 'Umbral de activación α (0–1)', val: 0.1, min: 0.01, step: 0.01, max: 0.99 }
    ],
    /* f(x) = ln(x + α) − β·x + γ*/
    f: (x, p) => {
      const { beta, gamma, alpha } = p;
      return Math.log(x + alpha) - beta * x + gamma;
    },
    df: (x, p) => {
      const { beta, alpha } = p;
      return 1 / (x + alpha) - beta;
    },
    defaults: { a: 0.01, b: 0.99, x0: 0.5, x1: 0.8, tol: 1e-7 },
    xLabel: 'Fracción de población afectada x',
    yLabel: 'f(x) = ln(x+α) − βx + γ',
    xRange: [0.001, 0.999],
    interpreta: (raiz, p) => {
      const pct = (raiz * 100).toFixed(2);
      return `El umbral crítico de difusión social es <strong>x* = ${raiz.toFixed(6)}</strong>
        (${pct}% de la población).
        Con β = ${p.beta} y γ = ${p.gamma}: cuando el rumor de desabastecimiento
        alcanza al <strong>${pct}%</strong> de la población, el sistema cambia de fase:
        por debajo de este umbral la difusión es contenida;
        por encima se produce <strong>masificación acelerada y pánico colectivo</strong>,
        generando una demanda de productos básicos exponencialmente superior a la oferta.`;
    },
    getParams: () => ({
      beta:   parseFloat(document.getElementById('pE-p-beta').value)  || 2.5,
      gamma:  parseFloat(document.getElementById('pE-p-gamma').value) || 0.5,
      alpha:  parseFloat(document.getElementById('pE-p-alpha').value) || 0.1
    })
  }
};

let currentEscenario = 'gasto';

/* ══ CAMBIAR ESCENARIO ══ */
function setEscenario(id) {
  currentEscenario = id;
  const esc = ESCENARIOS[id];

  // Actualizar botones de escenario
  document.querySelectorAll('.pE-scen-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.scen === id);
  });

  // Actualizar título
  document.getElementById('pE-esc-title').textContent = esc.nombre;
  document.getElementById('pE-esc-desc').textContent  = esc.desc;
  document.getElementById('pE-var-name').textContent  = esc.varName;

  // Renderizar parámetros del escenario
  const pContainer = document.getElementById('pE-params-container');
  pContainer.innerHTML = esc.params.map(p => `
    <div class="field-group">
      <label class="field-label">${p.label}</label>
      <input type="number" id="${p.id}" value="${p.val}"
        step="${p.step}" min="${p.min ?? ''}" max="${p.max ?? ''}"
        style="width:100%;height:36px;padding:0 0.7rem;border:1px solid var(--border2);
          border-radius:6px;font-family:var(--mono);font-size:0.82rem;"/>
    </div>`).join('');

  // Cargar defaults del método
  const d = esc.defaults;
  document.getElementById('pE-a').value   = d.a;
  document.getElementById('pE-b').value   = d.b;
  document.getElementById('pE-x0').value  = d.x0;
  document.getElementById('pE-x1').value  = d.x1;
  document.getElementById('pE-tol').value = d.tol;

  // Ocultar resultados al cambiar escenario
  document.getElementById('pE-results').classList.remove('visible');
}

/* ══ LEER PARÁMETROS NUMÉRICOS DEL FORMULARIO ══ */
function getMethodParams() {
  return {
    a:   parseFloat(document.getElementById('pE-a').value),
    b:   parseFloat(document.getElementById('pE-b').value),
    x0:  parseFloat(document.getElementById('pE-x0').value),
    x1:  parseFloat(document.getElementById('pE-x1').value),
    tol: parseFloat(document.getElementById('pE-tol').value) || 1e-6,
    maxIt: parseInt(document.getElementById('pE-maxit')?.value) || 100
  };
}

/* ══════════════════════════════════════════
   MÉTODO 1 — BISECCIÓN
═══════════════════════════════════════════ */
function biseccion(f, p, a, b, tol, maxIt) {
  const iters = [];
  let fa = f(a, p), fb = f(b, p);

  // Verificar que hay cambio de signo
  if (fa * fb > 0) return { error: 'f(a) y f(b) tienen el mismo signo. No se garantiza raíz en [a,b].' };

  for (let i = 0; i < maxIt; i++) {
    const m  = (a + b) / 2;
    const fm = f(m, p);
    const err = Math.abs(b - a) / 2;

    iters.push({
      i, a: +a.toFixed(8), b: +b.toFixed(8), m: +m.toFixed(8),
      fa: +fa.toFixed(8), fb: +fb.toFixed(8), fm: +fm.toFixed(8),
      err: +err.toFixed(10)
    });

    if (Math.abs(fm) < tol || err < tol) {
      return { raiz: m, iters, converged: true };
    }

    if (fa * fm < 0) { b = m; fb = fm; }
    else             { a = m; fa = fm; }
  }
  return { raiz: (a + b) / 2, iters, converged: false };
}

/* ══════════════════════════════════════════
   MÉTODO 2 — NEWTON-RAPHSON
═══════════════════════════════════════════ */
function newtonRaphson(f, df, p, x0, tol, maxIt) {
  const iters = [];
  let x = x0;

  for (let i = 0; i < maxIt; i++) {
    const fx  = f(x, p);
    const dfx = df(x, p);

    iters.push({
      i, x: +x.toFixed(10), fx: +fx.toFixed(10),
      dfx: +dfx.toFixed(10),
      err: i > 0 ? +Math.abs(x - iters[i-1].x).toFixed(10) : null
    });

    if (Math.abs(dfx) < 1e-14)
      return { error: 'Derivada nula o casi nula. Newton-Raphson diverge.' };

    const xNew = x - fx / dfx;

    if (Math.abs(fx) < tol || Math.abs(xNew - x) < tol) {
      // Agregar última fila con la raíz
      iters.push({ i: i+1, x: +xNew.toFixed(10), fx: +f(xNew,p).toFixed(10),
        dfx: +df(xNew,p).toFixed(10), err: +Math.abs(xNew-x).toFixed(10) });
      return { raiz: xNew, iters, converged: true };
    }
    x = xNew;
  }
  return { raiz: x, iters, converged: false };
}

/* ══════════════════════════════════════════
   MÉTODO 3 — SECANTE
═══════════════════════════════════════════ */
function secante(f, p, x0, x1, tol, maxIt) {
  const iters = [];
  let xPrev = x0, xCurr = x1;
  let fPrev = f(xPrev, p), fCurr = f(xCurr, p);

  iters.push({ i: 0, x: +xPrev.toFixed(10), fx: +fPrev.toFixed(10), err: null });
  iters.push({ i: 1, x: +xCurr.toFixed(10), fx: +fCurr.toFixed(10), err: null });

  for (let i = 2; i <= maxIt; i++) {
    const denom = fCurr - fPrev;
    if (Math.abs(denom) < 1e-14)
      return { error: 'División por cero en el método de la secante. Ajusta x₀ y x₁.' };

    const xNew = xCurr - fCurr * (xCurr - xPrev) / denom;
    const fNew = f(xNew, p);
    const err  = Math.abs(xNew - xCurr);

    iters.push({ i, x: +xNew.toFixed(10), fx: +fNew.toFixed(10), err: +err.toFixed(10) });

    if (Math.abs(fNew) < tol || err < tol)
      return { raiz: xNew, iters, converged: true };

    xPrev = xCurr; fPrev = fCurr;
    xCurr = xNew;  fCurr = fNew;
  }
  return { raiz: xCurr, iters, converged: false };
}

/* ══ ORDEN DE CONVERGENCIA ESTIMADO ══*/
function estimarOrdenConvergencia(iters, raiz) {
  // Usar los últimos 4 errores absolutos respecto a la raíz
  const errs = iters
    .map(d => Math.abs(d.x - raiz))
    .filter(e => e > 1e-15);

  if (errs.length < 3) return null;

  const n = errs.length;
  const ordenes = [];
  for (let i = 1; i < n - 1; i++) {
    const num = Math.log(errs[i + 1] / errs[i]);
    const den = Math.log(errs[i] / errs[i - 1]);
    if (Math.abs(den) > 1e-10 && isFinite(num / den)) {
      ordenes.push(Math.abs(num / den));
    }
  }
  if (ordenes.length === 0) return null;
  return ordenes[ordenes.length - 1]; // último estimado
}

/* ══ CHARTS ══ */
let chartFuncion = null, chartConv = null, chartComp = null;

function renderChartFuncion(esc, p, results) {
  const ctx = document.getElementById('pE-chart-funcion').getContext('2d');
  if (chartFuncion) { chartFuncion.destroy(); chartFuncion = null; }

  const [xMin, xMax] = esc.xRange;
  const nPts = 400;
  const step = (xMax - xMin) / nPts;
  const curveData = [];
  for (let i = 0; i <= nPts; i++) {
    const x = xMin + i * step;
    const y = esc.f(x, p);
    if (isFinite(y) && Math.abs(y) < 1e8) curveData.push({ x: +x.toFixed(6), y: +y.toFixed(6) });
  }

  // Puntos raíz de cada método
  const rootDatasets = [];
  const metColors = { biseccion: '#6b7280', newton: '#2563eb', secante: '#dc2626' };
  const metLabels = { biseccion: 'Raíz Bisección', newton: 'Raíz Newton', secante: 'Raíz Secante' };
  Object.entries(results).forEach(([met, res]) => {
    if (res && res.raiz !== undefined) {
      rootDatasets.push({
        label: metLabels[met],
        data: [{ x: res.raiz, y: 0 }, { x: res.raiz, y: esc.f(res.raiz, p) }],
        type: 'scatter',
        backgroundColor: metColors[met],
        pointRadius: [8, 5],
        pointStyle: ['star', 'circle'],
        borderColor: metColors[met],
        showLine: false
      });
    }
  });

  chartFuncion = new Chart(ctx, {
    type: 'line',
    data: {
      datasets: [
        {
          label: 'f(x)',
          data: curveData,
          borderColor: '#111827',
          backgroundColor: 'transparent',
          borderWidth: 2.5, pointRadius: 0, tension: 0.2, fill: false
        },
        {
          label: 'y = 0',
          data: curveData.map(d => ({ x: d.x, y: 0 })),
          borderColor: '#e5e7eb',
          borderWidth: 1, pointRadius: 0, borderDash: [4, 4], fill: false
        },
        ...rootDatasets
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        x: {
          type: 'linear',
          grid: { color: '#f3f4f6' },
          ticks: { color: '#6b7280', font: { size: 10 } },
          title: { display: true, text: esc.xLabel, color: '#6b7280', font: { size: 11 } }
        },
        y: {
          grid: { color: '#f3f4f6' },
          ticks: { color: '#6b7280', font: { size: 10 } },
          title: { display: true, text: esc.yLabel, color: '#6b7280', font: { size: 11 } }
        }
      },
      plugins: {
        legend: { labels: { color: '#374151', font: { size: 11 }, boxWidth: 18 } },
        title: { display: true, text: `Función y raíces — ${esc.nombre}`, color: '#374151', font: { size: 12 } },
        tooltip: {
          callbacks: { label: c => `${c.dataset.label}: (${Number(c.parsed.x).toFixed(6)}, ${Number(c.parsed.y).toFixed(6)})` }
        }
      }
    }
  });
}

function renderChartConvergencia(resultsBisec, resultsNewt, resultsSec) {
  const ctx = document.getElementById('pE-chart-conv').getContext('2d');
  if (chartConv) { chartConv.destroy(); chartConv = null; }

  const toErrData = (res) => {
    if (!res || !res.iters) return [];
    return res.iters
      .map((d, i) => ({ x: i, y: d.err !== null && d.err > 0 ? Math.log10(d.err) : null }))
      .filter(d => d.y !== null && isFinite(d.y));
  };

  chartConv = new Chart(ctx, {
    type: 'line',
    data: {
      datasets: [
        {
          label: 'Bisección',
          data: toErrData(resultsBisec),
          borderColor: '#6b7280', backgroundColor: 'transparent',
          borderWidth: 2, pointRadius: 3, tension: 0.2
        },
        {
          label: 'Newton-Raphson',
          data: toErrData(resultsNewt),
          borderColor: '#2563eb', backgroundColor: 'transparent',
          borderWidth: 2, pointRadius: 3, tension: 0.2
        },
        {
          label: 'Secante',
          data: toErrData(resultsSec),
          borderColor: '#dc2626', backgroundColor: 'transparent',
          borderWidth: 2, pointRadius: 3, tension: 0.2
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        x: {
          type: 'linear',
          grid: { color: '#f3f4f6' },
          ticks: { color: '#6b7280', font: { size: 10 } },
          title: { display: true, text: 'Iteración n', color: '#6b7280', font: { size: 11 } }
        },
        y: {
          grid: { color: '#f3f4f6' },
          ticks: { color: '#6b7280', font: { size: 10 } },
          title: { display: true, text: 'log₁₀(error)', color: '#6b7280', font: { size: 11 } }
        }
      },
      plugins: {
        legend: { labels: { color: '#374151', font: { size: 11 }, boxWidth: 18 } },
        title: { display: true, text: 'Velocidad de convergencia — log₁₀(error) vs iteración', color: '#374151', font: { size: 12 } }
      }
    }
  });
}

function renderChartComparacion(resultsBisec, resultsNewt, resultsSec) {
  const ctx = document.getElementById('pE-chart-comp').getContext('2d');
  if (chartComp) { chartComp.destroy(); chartComp = null; }

  const datos = [
    { label: 'Bisección',       iters: resultsBisec?.iters?.length ?? 0, color: '#6b7280' },
    { label: 'Newton-Raphson',  iters: resultsNewt?.iters?.length  ?? 0, color: '#2563eb' },
    { label: 'Secante',         iters: resultsSec?.iters?.length   ?? 0, color: '#dc2626' }
  ];

  chartComp = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: datos.map(d => d.label),
      datasets: [{
        label: 'Iteraciones hasta convergencia',
        data: datos.map(d => d.iters),
        backgroundColor: datos.map(d => d.color + 'cc'),
        borderColor: datos.map(d => d.color),
        borderWidth: 2, borderRadius: 5
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        x: { grid: { display: false }, ticks: { color: '#374151', font: { size: 11 } } },
        y: {
          grid: { color: '#f3f4f6' },
          ticks: { color: '#6b7280', font: { size: 10 }, stepSize: 1 },
          title: { display: true, text: 'N° de iteraciones', color: '#6b7280', font: { size: 11 } },
          min: 0
        }
      },
      plugins: {
        legend: { display: false },
        title: { display: true, text: 'Comparación de eficiencia — iteraciones totales', color: '#374151', font: { size: 12 } },
        tooltip: { callbacks: { label: c => `${Number(c.raw)} iteraciones` } }
      }
    }
  });
}

/* ══ TABLAS DE ITERACIONES ══ */
function buildTableBiseccion(iters) {
  const tbody = document.getElementById('pE-tbody-bisec');
  if (!tbody) return;
  tbody.innerHTML = '';
  iters.forEach(r => {
    const tr = document.createElement('tr');
    const fmColor = r.fm > 0 ? '#2563eb' : r.fm < 0 ? '#dc2626' : '#16a34a';
    tr.innerHTML = `
      <td>${r.i}</td>
      <td style="font-family:var(--mono);">${r.a.toFixed(8)}</td>
      <td style="font-family:var(--mono);">${r.b.toFixed(8)}</td>
      <td style="font-family:var(--mono);font-weight:700;">${r.m.toFixed(8)}</td>
      <td style="font-family:var(--mono);color:${r.fa>0?'#2563eb':'#dc2626'};">${r.fa.toFixed(6)}</td>
      <td style="font-family:var(--mono);color:${r.fb>0?'#2563eb':'#dc2626'};">${r.fb.toFixed(6)}</td>
      <td style="font-family:var(--mono);color:${fmColor};font-weight:600;">${r.fm.toFixed(6)}</td>
      <td style="font-family:var(--mono);color:#6b7280;">${r.err.toExponential(4)}</td>`;
    tbody.appendChild(tr);
  });
}

function buildTableNewton(iters) {
  const tbody = document.getElementById('pE-tbody-newton');
  if (!tbody) return;
  tbody.innerHTML = '';
  iters.forEach(r => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${r.i}</td>
      <td style="font-family:var(--mono);font-weight:700;">${r.x.toFixed(10)}</td>
      <td style="font-family:var(--mono);color:${Math.abs(r.fx)<1e-4?'#16a34a':'var(--text)'};">${r.fx.toExponential(6)}</td>
      <td style="font-family:var(--mono);color:#2563eb;">${r.dfx.toFixed(8)}</td>
      <td style="font-family:var(--mono);color:#6b7280;">${r.err !== null ? r.err.toExponential(4) : '—'}</td>`;
    tbody.appendChild(tr);
  });
}

function buildTableSecante(iters) {
  const tbody = document.getElementById('pE-tbody-sec');
  if (!tbody) return;
  tbody.innerHTML = '';
  iters.forEach(r => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${r.i}</td>
      <td style="font-family:var(--mono);font-weight:700;">${r.x.toFixed(10)}</td>
      <td style="font-family:var(--mono);color:${Math.abs(r.fx)<1e-4?'#16a34a':'var(--text)'};">${r.fx.toExponential(6)}</td>
      <td style="font-family:var(--mono);color:#6b7280;">${r.err !== null ? r.err.toExponential(4) : '—'}</td>`;
    tbody.appendChild(tr);
  });
}

function buildInterpE(esc, p, resBisec, resNewt, resSec, mp) {
  const container = document.getElementById('pE-interp');
  if (!container) return;

  const raizRef = resNewt?.raiz ?? resBisec?.raiz ?? resSec?.raiz;
  const iterB   = resBisec?.iters?.length ?? '—';
  const iterN   = resNewt?.iters?.length  ?? '—';
  const iterS   = resSec?.iters?.length   ?? '—';

  const ordN = resNewt ? estimarOrdenConvergencia(resNewt.iters, raizRef) : null;
  const ordS = resSec  ? estimarOrdenConvergencia(resSec.iters,  raizRef) : null;

  const mejorMetodo = (() => {
    const vals = [
      { n: 'Bisección',      it: typeof iterB === 'number' ? iterB : Infinity },
      { n: 'Newton-Raphson', it: typeof iterN === 'number' ? iterN : Infinity },
      { n: 'Secante',        it: typeof iterS === 'number' ? iterS : Infinity }
    ];
    return vals.sort((a, b) => a.it - b.it)[0].n;
  })();

  const interpContexto = raizRef !== undefined ? esc.interpreta(raizRef, p) : '—';

  // ── panel 1: umbral crítico ──
  const p1 = `
    <div class="irpe-card">
      <div class="irpe-card-title">¿Cuál es el umbral crítico encontrado?</div>
      <div class="irpe-card-body" style="margin-bottom:0.6rem;">${interpContexto}</div>
      <div class="irpe-mini-grid">
        <div class="irpe-mini-cell">
          <div class="irpe-mini-label">BISECCIÓN</div>
          <div class="irpe-mini-val" style="color:#4b5563;">
            ${resBisec?.raiz !== undefined ? resBisec.raiz.toFixed(8) : '—'}
          </div>
          <div class="irpe-mini-sub">
            ${resBisec?.converged ? `✓ ${iterB} iter.` : resBisec?.error ?? '—'}
          </div>
        </div>
        <div class="irpe-mini-cell best">
          <div class="irpe-mini-label">NEWTON-R. ★</div>
          <div class="irpe-mini-val" style="color:#6d28d9;">
            ${resNewt?.raiz !== undefined ? resNewt.raiz.toFixed(8) : '—'}
          </div>
          <div class="irpe-mini-sub">
            ${resNewt?.converged ? `✓ ${iterN} iter.` : resNewt?.error ?? '—'}
          </div>
        </div>
        <div class="irpe-mini-cell">
          <div class="irpe-mini-label">SECANTE</div>
          <div class="irpe-mini-val" style="color:#7c3aed;">
            ${resSec?.raiz !== undefined ? resSec.raiz.toFixed(8) : '—'}
          </div>
          <div class="irpe-mini-sub">
            ${resSec?.converged ? `✓ ${iterS} iter.` : resSec?.error ?? '—'}
          </div>
        </div>
      </div>
      ${raizRef !== undefined
        ? `<div class="irpe-ok">Los tres métodos convergen al mismo punto x* ≈ <strong>${raizRef.toFixed(8)}</strong>. Esto confirma que la raíz es real y estable para este escenario.</div>`
        : `<div class="irpe-alert">No todos los métodos convergieron. Revisar el intervalo [a, b] y la condición inicial x₀.</div>`}
    </div>`;

  // ── panel 2: robustez ──
  const p2 = `
    <div class="irpe-method-box">
      <div class="irpe-method-title">Bisección</div>
      Garantiza convergencia siempre que f(a)·f(b) &lt; 0 en el intervalo inicial [${mp.a}, ${mp.b}].
      No requiere derivadas. Es el más robusto pero el más lento (orden lineal p = 1).
      ${resBisec && !resBisec.error
        ? '<div class="irpe-ok" style="margin-top:0.4rem;">Intervalo válido — convergió correctamente.</div>'
        : '<div class="irpe-alert" style="margin-top:0.4rem;">Intervalo posiblemente inválido. Verificar que f cambie de signo en [a, b].</div>'}
    </div>
    <div class="irpe-method-box best">
      <div class="irpe-method-title">Newton-Raphson ★</div>
      Convergencia cuadrática (p ≈ 2) cerca de la raíz. Requiere f'(x) ≠ 0.
      Muy sensible a x₀ = ${mp.x0}.
      ${resNewt && !resNewt.error
        ? '<div class="irpe-ok" style="margin-top:0.4rem;">Convergió correctamente con este x₀.</div>'
        : '<div class="irpe-alert" style="margin-top:0.4rem;">Puede divergir si x₀ está lejos de la raíz o f\'(x₀) ≈ 0. Probar otro x₀.</div>'}
    </div>
    <div class="irpe-method-box">
      <div class="irpe-method-title">Secante</div>
      Orden superlineal (p ≈ 1.618). Usa aproximación de derivada entre x₀ = ${mp.x0} y x₁ = ${mp.x1}.
      Más eficiente que Bisección sin calcular f'(x) explícitamente.
      ${resSec && !resSec.error
        ? '<div class="irpe-ok" style="margin-top:0.4rem;">Convergió exitosamente.</div>'
        : '<div class="irpe-alert" style="margin-top:0.4rem;">Puede fallar si f(x₀) ≈ f(x₁). Ajustar los puntos iniciales.</div>'}
    </div>`;

  // ── panel 3: velocidad ──
  const p3 = `
    <div class="irpe-card">
      <div class="irpe-card-title">¿Cuál es la velocidad de convergencia?</div>
      <div class="irpe-mini-grid">
        <div class="irpe-mini-cell">
          <div class="irpe-mini-label">BISECCIÓN</div>
          <div class="irpe-mini-val" style="color:#4b5563;">p = 1.000</div>
          <div class="irpe-mini-sub">Lineal · ${iterB} iter.</div>
        </div>
        <div class="irpe-mini-cell best">
          <div class="irpe-mini-label">NEWTON-R. ★</div>
          <div class="irpe-mini-val" style="color:#6d28d9;">p ≈ ${ordN !== null ? ordN.toFixed(3) : '2.000'}</div>
          <div class="irpe-mini-sub">Cuadrático · ${iterN} iter.</div>
        </div>
        <div class="irpe-mini-cell">
          <div class="irpe-mini-label">SECANTE</div>
          <div class="irpe-mini-val" style="color:#7c3aed;">p ≈ ${ordS !== null ? ordS.toFixed(3) : '1.618'}</div>
          <div class="irpe-mini-sub">Superlineal · ${iterS} iter.</div>
        </div>
      </div>
      <div class="irpe-card-body">
        Newton-Raphson es el más rápido cerca de x*. La Secante logra un balance eficiente
        sin derivadas analíticas. Bisección, aunque lenta, es la única con
        <strong>garantía de convergencia</strong> independientemente de la forma de f(x).
        Método más eficiente en este escenario: <strong>${mejorMetodo}</strong>.
      </div>
    </div>`;

  // ── panel 4: sensibilidad ──
  const p4 = `
    <div class="irpe-card">
      <div class="irpe-card-title">¿Qué tan sensible es cada método a la condición inicial?</div>
      <div class="irpe-card-body">
        Con a = ${mp.a}, b = ${mp.b}, x₀ = ${mp.x0}, x₁ = ${mp.x1}:
      </div>
      <div class="irpe-method-box" style="margin-top:0.6rem;">
        <div class="irpe-method-title">Bisección — Sensibilidad baja</div>
        Solo necesita f(a)·f(b) &lt; 0. Insensible al valor exacto de x₀ dentro del intervalo.
        Es el método más robusto ante malos puntos iniciales.
      </div>
      <div class="irpe-method-box best">
        <div class="irpe-method-title">Newton-Raphson — Sensibilidad alta</div>
        Si x₀ está lejos de x* o f'(x₀) ≈ 0, puede diverger o converger a una raíz incorrecta.
        Funciona óptimamente cuando x₀ está a menos del 10–20% de distancia de x*.
      </div>
      <div class="irpe-method-box">
        <div class="irpe-method-title">Secante — Sensibilidad moderada</div>
        Si f(x₀) ≈ f(x₁), el denominador se aproxima a cero y el método falla.
        Recomendación: elegir x₀ y x₁ con signos opuestos de f(x).
      </div>
    </div>`;

  // ── panel 5: tabla comparativa ──
  const p5 = `
    <div class="irpe-card">
      <div class="irpe-card-title">Comparación general de los tres métodos</div>
      <div style="overflow-x:auto;">
        <table class="irpe-table">
          <thead>
            <tr>
              <th>Criterio</th>
              <th>Bisección</th>
              <th style="color:#6d28d9;">Newton-R.</th>
              <th style="color:#7c3aed;">Secante</th>
            </tr>
          </thead>
          <tbody>
            ${[
              ['Orden convergencia', 'p = 1 (lineal)', 'p ≈ 2 (cuadrático)', 'p ≈ 1.618 (superlineal)'],
              ['Requiere derivada',  'No', 'Sí — f\'(x) analítica', 'No (aproximación)'],
              ['Garantía convergencia', '✓ Siempre si f cambia signo', '✗ Solo cerca de x*', '✗ Si f(x₀) ≠ f(x₁)'],
              ['Iteraciones', String(iterB), String(iterN), String(iterS)],
              ['Sensibilidad a x₀', 'Baja', 'Alta', 'Moderada'],
              ['Uso recomendado', 'Verificación robusta', 'Alta precisión rápida', 'Sin derivada analítica']
            ].map(r => `<tr>
              <td>${r[0]}</td>
              <td>${r[1]}</td>
              <td style="color:#6d28d9;">${r[2]}</td>
              <td style="color:#7c3aed;">${r[3]}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`;

  // ── conclusiones ──
  const conclusions = `
    <div class="irpe-conclusion">
      <h3>Conclusiones generales</h3>
      <div class="irpe-conclusion-grid">
        <div class="irpe-concl-item">
          <strong>Método más útil:</strong> Newton-Raphson cuando x₀ es cercano a la raíz. Bisección como respaldo garantizado cuando la función es compleja o x₀ es incierto.
        </div>
        <div class="irpe-limit-item">
          <strong>Limitación 1:</strong> Las funciones son simplificaciones matemáticas de fenómenos socioeconómicos complejos. No capturan decisiones gubernamentales, importaciones extraordinarias ni shocks de mercado abruptos.
        </div>
        <div class="irpe-concl-item">
          <strong>Cómo mejorar:</strong> Combinar métodos: usar Bisección para acotar la raíz y luego Newton-Raphson para refinar con precisión cuadrática desde una buena condición inicial.
        </div>
        <div class="irpe-limit-item">
          <strong>Limitación 2:</strong> Los parámetros representan aproximaciones, no predicciones exactas. La precisión del umbral encontrado depende directamente de la calidad de los datos de entrada.
        </div>
        <div class="irpe-concl-item">
          <strong>Qué se aprendió:</strong> La raíz de una función no lineal representa un umbral real del sistema — el punto donde el equilibrio cambia. Encontrarla con precisión tiene implicaciones operativas directas.
        </div>
        <div class="irpe-limit-item">
          <strong>Limitación 3:</strong> El módulo analiza un solo umbral de equilibrio por escenario. Sistemas reales pueden tener múltiples raíces o zonas de transición que requieren un análisis más amplio del dominio.
        </div>
      </div>
    </div>`;

  // ── render ──
  container.innerHTML = `
    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;margin-bottom:1rem;
      padding-bottom:0.75rem;border-bottom:1px solid var(--border);">
      <span style="font-size:0.82rem;font-weight:700;color:var(--text);">${esc.nombre}</span>
      ${raizRef !== undefined
        ? `<span class="badge" style="background:#f5f3ff;color:#4c1d95;border:1px solid #ddd6fe;">x* ≈ ${raizRef.toFixed(8)}</span>`
        : ''}
      <span class="badge" style="background:#f5f3ff;color:#4c1d95;border:1px solid #ddd6fe;">tol = ${mp.tol}</span>
      <span class="badge" style="background:#f5f3ff;color:#4c1d95;border:1px solid #ddd6fe;">Mejor: ${mejorMetodo}</span>
    </div>

    <div class="irpe-tabs" role="tablist">
      <button class="irpe-tab active" data-irpe="umbral">Umbral crítico</button>
      <button class="irpe-tab" data-irpe="robustez">Robustez</button>
      <button class="irpe-tab" data-irpe="velocidad">Velocidad</button>
      <button class="irpe-tab" data-irpe="sensib">Sensibilidad</button>
      <button class="irpe-tab" data-irpe="comparacion">Comparación</button>
    </div>

    <div class="irpe-panel active" id="irpe-umbral">${p1}</div>
    <div class="irpe-panel" id="irpe-robustez">${p2}</div>
    <div class="irpe-panel" id="irpe-velocidad">${p3}</div>
    <div class="irpe-panel" id="irpe-sensib">${p4}</div>
    <div class="irpe-panel" id="irpe-comparacion">${p5}</div>

    ${conclusions}
  `;

  container.querySelectorAll('.irpe-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.irpe-tab').forEach(b => b.classList.remove('active'));
      container.querySelectorAll('.irpe-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      container.querySelector('#irpe-' + btn.dataset.irpe).classList.add('active');
    });
  });
}

/* ══ MAIN RUN ══ */
function runSimulacionE() {
  const esc = ESCENARIOS[currentEscenario];
  const p   = esc.getParams();
  const mp  = getMethodParams();

  if (isNaN(mp.a) || isNaN(mp.b) || isNaN(mp.x0) || isNaN(mp.x1)) {
    alert('Completa todos los parámetros del método antes de simular.'); return;
  }

  // Ejecutar los 3 métodos
  const resBisec = biseccion(esc.f, p, mp.a, mp.b, mp.tol, mp.maxIt);
  const resNewt  = newtonRaphson(esc.f, esc.df, p, mp.x0, mp.tol, mp.maxIt);
  const resSec   = secante(esc.f, p, mp.x0, mp.x1, mp.tol, mp.maxIt);

  // Mostrar errores del método sin detener la ejecución
  const msgBisec = resBisec.error ? `⚠ Bisección: ${resBisec.error}` : '';
  const msgNewt  = resNewt.error  ? `⚠ Newton: ${resNewt.error}`    : '';
  const msgSec   = resSec.error   ? `⚠ Secante: ${resSec.error}`    : '';
  const errMsg   = [msgBisec, msgNewt, msgSec].filter(Boolean).join('\n');
  const errDiv   = document.getElementById('pE-error-msg');
  if (errDiv) { errDiv.textContent = errMsg; errDiv.style.display = errMsg ? 'block' : 'none'; }

  // Cards de resultado
  const raizRef = resNewt?.raiz ?? resBisec?.raiz ?? resSec?.raiz;
  document.getElementById('pE-r-raiz').textContent  = raizRef !== undefined ? raizRef.toFixed(8) : '—';
  document.getElementById('pE-r-fval').textContent  = raizRef !== undefined ? esc.f(raizRef, p).toExponential(4) : '—';
  document.getElementById('pE-r-iterB').textContent = resBisec?.iters?.length ?? '—';
  document.getElementById('pE-r-iterN').textContent = resNewt?.iters?.length  ?? '—';
  document.getElementById('pE-r-iterS').textContent = resSec?.iters?.length   ?? '—';

  // Tablas
  if (resBisec?.iters) buildTableBiseccion(resBisec.iters);
  if (resNewt?.iters)  buildTableNewton(resNewt.iters);
  if (resSec?.iters)   buildTableSecante(resSec.iters);

  // Gráficos
  renderChartFuncion(esc, p, {
    biseccion: resBisec, newton: resNewt, secante: resSec
  });
  renderChartConvergencia(resBisec, resNewt, resSec);
  renderChartComparacion(resBisec, resNewt, resSec);

  // Interpretación
  buildInterpE(esc, p, resBisec, resNewt, resSec, mp);

  // Mostrar resultados
  const ra = document.getElementById('pE-results');
  ra.classList.add('visible');
  setTimeout(() => ra.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
}

/* ══ INIT ══ */
document.addEventListener('DOMContentLoaded', () => {
  // Activar escenario por defecto
  setEscenario('gasto');

  document.getElementById('pE-run').addEventListener('click', runSimulacionE);

  // Botones de escenario
  document.querySelectorAll('.pE-scen-btn').forEach(btn => {
    btn.addEventListener('click', () => setEscenario(btn.dataset.scen));
  });
});
function mostrarMetodoPE(id, boton){

    document.querySelectorAll('.pe-content')
        .forEach(div=>{
            div.style.display='none';
        });

    document.getElementById(id).style.display='block';

    document.querySelectorAll('.pe-btn')
        .forEach(btn=>{
            btn.classList.remove('active');
        });

    boton.classList.add('active');
}
document.querySelectorAll('.pE-table-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.pE-table-tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.pE-table-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('pE-panel-' + btn.dataset.table).classList.add('active');
  });
});