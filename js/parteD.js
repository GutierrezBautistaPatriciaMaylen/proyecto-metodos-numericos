'use strict';

const PRODUCTS_DEFAULT = [
  { nombre: 'Papa (kg)',      p0: 8.0,  r: 0.018 },
  { nombre: 'Arroz (kg)',     p0: 6.5,  r: 0.012 },
  { nombre: 'Aceite (litro)', p0: 12.0, r: 0.022 },
  { nombre: 'Azúcar (kg)',    p0: 5.5,  r: 0.010 },
  { nombre: 'Carne (kg)',     p0: 35.0, r: 0.025 }
];

/* Cantidad diaria promedio que compra la familia (en la unidad del producto) */
const QUANTITIES_DEFAULT = [0.5, 0.3, 0.1, 0.2, 0.2];

const DAYS_DEFAULT = 30;

/* ══ LEER PRODUCTOS DEL FORMULARIO ══ */
function getProducts() {
  const rows = document.querySelectorAll('#pD-product-table tbody tr');
  const prods = [], qtys = [];
  rows.forEach(tr => {
    const nombre = tr.querySelector('.pD-nombre')?.value || 'Producto';
    const p0     = parseFloat(tr.querySelector('.pD-p0')?.value)  || 0;
    const r      = parseFloat(tr.querySelector('.pD-r')?.value)   || 0;
    const qty    = parseFloat(tr.querySelector('.pD-qty')?.value) || 0;
    prods.push({ nombre, p0, r: r / 100 });  // r en % → decimal
    qtys.push(qty);
  });
  return { prods, qtys };
}

function getDays() {
  return parseInt(document.getElementById('pD-days')?.value) || 30;
}

function getSalario() {
  return parseFloat(document.getElementById('pD-salario')?.value) || 4500;
}

/* ── Precio del producto i en el día t ── */
function precio(p0, r, t) {
  return p0 * Math.pow(1 + r, t - 1);  // t=1 → p0
}

/* ── Costo total de la canasta en el día t ── */
function costoCanasta(prods, qtys, t) {
  return prods.reduce((s, p, i) => s + precio(p.p0, p.r, t) * qtys[i], 0);
}

/* ── Generar array de (t, f(t)) ── */
function buildCurve(prods, qtys, days) {
  const pts = [];
  for (let t = 1; t <= days; t++) {
    pts.push({ x: t, y: costoCanasta(prods, qtys, t) });
  }
  return pts;
}

/* ══════════════════════════════════════
   MÉTODOS DE INTEGRACIÓN NUMÉRICA
══════════════════════════════════════ */

/* ─── TRAPECIO COMPUESTO ───*/
function trapecio(pts) {
  const n = pts.length - 1;
  const h = pts[1].x - pts[0].x;
  const steps = [];

  let suma = pts[0].y + pts[n].y;
  steps.push({ i: 0, x: pts[0].x, y: pts[0].y, coef: 1, contrib: pts[0].y });

  for (let i = 1; i < n; i++) {
    suma += 2 * pts[i].y;
    steps.push({ i, x: pts[i].x, y: pts[i].y, coef: 2, contrib: 2 * pts[i].y });
  }
  steps.push({ i: n, x: pts[n].x, y: pts[n].y, coef: 1, contrib: pts[n].y });

  const area = (h / 2) * suma;
  return { area, steps, h, n, formula: `I ≈ (h/2)[f(x₀) + 2f(x₁) + … + 2f(xₙ₋₁) + f(xₙ)]` };
}

/* ─── SIMPSON 1/3 COMPUESTO ───*/
function simpson13(pts) {
  let n = pts.length - 1;
  const workPts = [...pts];

  // Si n es impar, eliminar el último punto para hacer n par
  let trimmed = false;
  if (n % 2 !== 0) { workPts.pop(); n--; trimmed = true; }

  const h = workPts[1].x - workPts[0].x;
  const steps = [];
  let suma = workPts[0].y + workPts[n].y;

  steps.push({ i: 0, x: workPts[0].x, y: workPts[0].y, coef: 1, contrib: workPts[0].y });

  for (let i = 1; i < n; i++) {
    const coef = i % 2 === 1 ? 4 : 2;
    suma += coef * workPts[i].y;
    steps.push({ i, x: workPts[i].x, y: workPts[i].y, coef, contrib: coef * workPts[i].y });
  }
  steps.push({ i: n, x: workPts[n].x, y: workPts[n].y, coef: 1, contrib: workPts[n].y });

  const area = (h / 3) * suma;
  return { area, steps, h, n, trimmed, formula: `I ≈ (h/3)[f(x₀) + 4f(x₁) + 2f(x₂) + 4f(x₃) + … + 4f(xₙ₋₁) + f(xₙ)]` };
}

/* ─── SIMPSON 3/8 COMPUESTO ───*/
function simpson38(pts) {
  let n = pts.length - 1;
  const workPts = [...pts];

  while (n % 3 !== 0 && workPts.length > 4) { workPts.pop(); n--; }
  const trimmed = n !== pts.length - 1;

  const h = workPts[1].x - workPts[0].x;
  const steps = [];

  const coefs = [1];
  for (let i = 1; i < n; i++) {
    const pos = i % 3;
    coefs.push(pos === 0 ? 2 : 3);
  }
  coefs.push(1);

  let suma = 0;
  for (let i = 0; i <= n; i++) {
    suma += coefs[i] * workPts[i].y;
    steps.push({ i, x: workPts[i].x, y: workPts[i].y, coef: coefs[i], contrib: coefs[i] * workPts[i].y });
  }

  const area = (3 * h / 8) * suma;
  return { area, steps, h, n, trimmed, formula: `I ≈ (3h/8)[f(x₀) + 3f(x₁) + 3f(x₂) + 2f(x₃) + 3f(x₄) + … + f(xₙ)]` };
}

/* ── Error relativo % ── */
function errorPct(aprox, exact) {
  if (Math.abs(exact) < 1e-10) return 0;
  return Math.abs((aprox - exact) / exact) * 100;
}

/* ══ INTEGRACIÓN POR PRODUCTO ══ */
function integrarProducto(p, qty, days) {
  const pts = [];
  for (let t = 1; t <= days; t++) {
    pts.push({ x: t, y: precio(p.p0, p.r, t) * qty });
  }
  const trap = trapecio(pts);
  const s13  = simpson13(pts);
  const s38  = simpson38(pts);
  return { pts, trap, s13, s38 };
}

/* ══ CHARTS ══ */
let chartCurva = null, chartMetodos = null,
    chartProductos = null, chartAcum = null;

function renderChartCurva(pts, prods, qtys, days) {
  const ctx = document.getElementById('pD-chart-curva').getContext('2d');
  if (chartCurva) { chartCurva.destroy(); chartCurva = null; }

  const colors = ['#dc2626','#2563eb','#16a34a','#f59e0b','#9333ea'];

  const datasets = prods.map((p, i) => ({
    label: p.nombre,
    data: Array.from({ length: days }, (_, d) => ({
      x: d + 1,
      y: +(precio(p.p0, p.r, d + 1) * qtys[i]).toFixed(4)
    })),
    borderColor: colors[i % colors.length],
    backgroundColor: 'transparent',
    borderWidth: 1.8, pointRadius: 0, tension: 0.3, showLine: true
  }));

  // Curva total
  datasets.unshift({
    label: 'Canasta total (Bs/día)',
    data: pts.map(p => ({ x: p.x, y: +p.y.toFixed(4) })),
    borderColor: '#111827',
    backgroundColor: 'rgba(17,24,39,0.06)',
    borderWidth: 2.5, pointRadius: 0, tension: 0.3, fill: true
  });

  chartCurva = new Chart(ctx, {
    type: 'line',
    data: { datasets },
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
          title: { display: true, text: 'Costo diario (Bs)', color: '#6b7280', font: { size: 11 } }
        }
      },
      plugins: {
        legend: { labels: { color: '#374151', font: { size: 11 }, boxWidth: 18 } },
        title: { display: true, text: 'Curva de costo diario de la canasta familiar', color: '#374151', font: { size: 12 } },
        tooltip: { callbacks: { label: c => `${c.dataset.label}: ${Number(c.parsed.y).toFixed(2)} Bs` } }
      }
    }
  });
}

function renderChartMetodos(trap, s13, s38) {
  const ctx = document.getElementById('pD-chart-metodos').getContext('2d');
  if (chartMetodos) { chartMetodos.destroy(); chartMetodos = null; }

  const labels = ['Trapecio', 'Simpson 1/3', 'Simpson 3/8'];
  const valores = [trap.area, s13.area, s38.area];
  const colores = ['#6b7280', '#2563eb', '#dc2626'];

  chartMetodos = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Costo acumulado mensual (Bs)',
        data: valores,
        backgroundColor: colores.map(c => c + 'cc'),
        borderColor: colores,
        borderWidth: 2,
        borderRadius: 5
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        x: { grid: { display: false }, ticks: { color: '#374151', font: { size: 11 } } },
        y: {
          grid: { color: '#f3f4f6' },
          ticks: { color: '#6b7280', font: { size: 10 } },
          title: { display: true, text: 'Bs', color: '#6b7280', font: { size: 11 } },
          min: Math.min(...valores) * 0.98
        }
      },
      plugins: {
        legend: { display: false },
        title: { display: true, text: 'Comparación del costo acumulado por método de integración', color: '#374151', font: { size: 12 } },
        tooltip: { callbacks: { label: c => `${Number(c.raw).toFixed(4)} Bs` } }
      }
    }
  });
}

function renderChartProductos(prods, qtys, days) {
  const ctx = document.getElementById('pD-chart-productos').getContext('2d');
  if (chartProductos) { chartProductos.destroy(); chartProductos = null; }

  const costos = prods.map((p, i) => {
    const pts = Array.from({ length: days }, (_, d) => ({
      x: d + 1, y: precio(p.p0, p.r, d + 1) * qtys[i]
    }));
    return simpson13(pts).area;
  });

  const total = costos.reduce((s, v) => s + v, 0);
  const colors = ['#dc2626','#2563eb','#16a34a','#f59e0b','#9333ea',
                  '#06b6d4','#ec4899','#84cc16','#f97316','#6366f1'];

  chartProductos = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: prods.map((p, i) => `${p.nombre} (${((costos[i]/total)*100).toFixed(1)}%)`),
      datasets: [{
        data: costos.map(v => +v.toFixed(2)),
        backgroundColor: colors.slice(0, prods.length).map(c => c + 'dd'),
        borderColor: colors.slice(0, prods.length),
        borderWidth: 2
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { position: 'right', labels: { color: '#374151', font: { size: 10 }, boxWidth: 14 } },
        title: { display: true, text: 'Participación de cada producto en el gasto mensual', color: '#374151', font: { size: 12 } },
        tooltip: { callbacks: { label: c => `${c.label}: ${Number(c.raw).toFixed(2)} Bs` } }
      }
    }
  });
}

function renderChartAcum(pts) {
  const ctx = document.getElementById('pD-chart-acum').getContext('2d');
  if (chartAcum) { chartAcum.destroy(); chartAcum = null; }

  // Acumulado diario con Simpson 1/3 parcial
  const acumData = [];
  let acum = 0;
  for (let i = 1; i < pts.length; i++) {
    acum += (pts[i].y + pts[i - 1].y) / 2;  // trapecio simple paso a paso
    acumData.push({ x: pts[i].x, y: +acum.toFixed(4) });
  }

  // Precio fijo (sin inflación) — precio del día 1 × días
  const p0 = pts[0].y;
  const acumFijo = acumData.map(d => ({ x: d.x, y: +(p0 * d.x).toFixed(4) }));

  chartAcum = new Chart(ctx, {
    type: 'line',
    data: {
      datasets: [
        {
          label: 'Gasto acumulado real (con inflación)',
          data: acumData,
          borderColor: '#dc2626',
          backgroundColor: 'rgba(220,38,38,0.07)',
          borderWidth: 2.5, pointRadius: 0, fill: true, tension: 0.3
        },
        {
          label: 'Gasto acumulado sin inflación (precio fijo)',
          data: acumFijo,
          borderColor: '#16a34a',
          backgroundColor: 'rgba(22,163,74,0.05)',
          borderWidth: 2, pointRadius: 0,
          borderDash: [6, 4], fill: true, tension: 0.3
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
          title: { display: true, text: 'Día', color: '#6b7280', font: { size: 11 } }
        },
        y: {
          grid: { color: '#f3f4f6' },
          ticks: { color: '#6b7280', font: { size: 10 } },
          title: { display: true, text: 'Gasto acumulado (Bs)', color: '#6b7280', font: { size: 11 } }
        }
      },
      plugins: {
        legend: { labels: { color: '#374151', font: { size: 11 }, boxWidth: 18 } },
        title: { display: true, text: 'Gasto acumulado real vs. escenario sin inflación', color: '#374151', font: { size: 12 } },
        tooltip: { callbacks: { label: c => `${c.dataset.label}: ${Number(c.parsed.y).toFixed(2)} Bs` } }
      }
    }
  });
}

/* ══ TABLA DE PASOS ══ */
function buildStepTable(result, tbodyId) {
  const tbody = document.getElementById(tbodyId);
  if (!tbody) return;
  tbody.innerHTML = '';
  result.steps.forEach(s => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${s.i}</td>
      <td>${s.x.toFixed(2)}</td>
      <td>${s.y.toFixed(4)}</td>
      <td style="color:${s.coef===1?'var(--muted)':s.coef===4?'#dc2626':s.coef===3?'#f97316':'#2563eb'};font-weight:600;">${s.coef}</td>
      <td>${s.contrib.toFixed(4)}</td>`;
    tbody.appendChild(tr);
  });
  // Fila total
  const sumContrib = result.steps.reduce((s, r) => s + r.contrib, 0);
  const tr = document.createElement('tr');
  tr.style.fontWeight = '700';
  tr.style.background = '#f9fafb';
  tr.innerHTML = `
    <td colspan="4" style="text-align:right;color:var(--muted);">Σ (coef · f(x)) =</td>
    <td style="color:var(--text);">${sumContrib.toFixed(4)}</td>`;
  tbody.appendChild(tr);
}

/* ══ INTERPRETACIÓN — 5 PREGUNTAS ══ */
function buildInterpD(prods, qtys, days, salario, pts, trap, s13, s38) {
  const container = document.getElementById('pD-interp');
  if (!container) return;

  const gastoReal         = s13.area;
  const gastoTrap         = trap.area;
  const gastoS38          = s38.area;
  const gastoSinInflacion = prods.reduce((s, p, i) => s + p.p0 * qtys[i] * days, 0);
  const perdida           = gastoReal - gastoSinInflacion;
  const perdidaPct        = (perdida / gastoSinInflacion * 100).toFixed(1);

  const gastosProd = prods.map((p, i) => {
    const ptsProd = Array.from({ length: days }, (_, d) => ({
      x: d + 1, y: precio(p.p0, p.r, d + 1) * qtys[i]
    }));
    return { nombre: p.nombre, gasto: simpson13(ptsProd).area, r: p.r };
  });
  gastosProd.sort((a, b) => b.gasto - a.gasto);
  const masCaroProd    = gastosProd[0];
  const mayorInflaProd = [...gastosProd].sort((a, b) => b.r - a.r)[0];

  const errTrapVsS13 = errorPct(gastoTrap, gastoReal);
  const errS38VsS13  = errorPct(gastoS38,  gastoReal);

  const salarioNecesario = (gastoReal / days * 30).toFixed(2);

  const fmt = v => v.toFixed(2);

  // ── panel 1: gasto total ──
  const p1 = `
    <div class="irpd-card">
      <div class="irpd-card-title">¿Cuánto gastó la familia durante el mes?</div>
      <div class="irpd-mini-grid">
        <div class="irpd-mini-cell">
          <div class="irpd-mini-label">TRAPECIO</div>
          <div class="irpd-mini-val" style="color:#4b5563;">${fmt(gastoTrap)} Bs</div>
          <div class="irpd-mini-sub">${fmt(gastoTrap/days)} Bs/día</div>
        </div>
        <div class="irpd-mini-cell best">
          <div class="irpd-mini-label">SIMPSON 1/3 ★</div>
          <div class="irpd-mini-val" style="color:#b45309;">${fmt(gastoReal)} Bs</div>
          <div class="irpd-mini-sub">${fmt(gastoReal/days)} Bs/día</div>
        </div>
        <div class="irpd-mini-cell">
          <div class="irpd-mini-label">SIMPSON 3/8</div>
          <div class="irpd-mini-val" style="color:#92400e;">${fmt(gastoS38)} Bs</div>
          <div class="irpd-mini-sub">${fmt(gastoS38/days)} Bs/día</div>
        </div>
      </div>
      <div class="irpd-card-body">
        La canasta de ${prods.length} productos costó <strong>${fmt(gastoReal)} Bs</strong>
        durante ${days} días — un promedio de <strong>${fmt(gastoReal/days)} Bs/día</strong>.
        La integración numérica permite calcular este gasto acumulado incluso cuando
        los precios varían de forma continua día a día.
      </div>
    </div>`;

  // ── panel 2: sin inflación ──
  const p2 = `
    <div class="irpd-card">
      <div class="irpd-card-title">¿Cuánto hubiera gastado si los precios no subían?</div>
      <div class="irpd-two">
        <div class="irpd-scenario safe">
          <div class="irpd-scenario-label">SIN INFLACIÓN · PRECIO FIJO DÍA 1</div>
          <div class="irpd-scenario-val" style="color:#15803d;">${fmt(gastoSinInflacion)} Bs</div>
          <div class="irpd-mini-sub">${fmt(gastoSinInflacion/days)} Bs/día</div>
        </div>
        <div class="irpd-scenario danger">
          <div class="irpd-scenario-label">REAL · CON INFLACIÓN</div>
          <div class="irpd-scenario-val" style="color:#dc2626;">${fmt(gastoReal)} Bs</div>
          <div class="irpd-mini-sub">${fmt(gastoReal/days)} Bs/día</div>
        </div>
      </div>
      <div class="irpd-card-body">
        La inflación generó un gasto adicional de <strong>${fmt(perdida)} Bs</strong>
        — un <strong>${perdidaPct}% más</strong> respecto al escenario de precios fijos.
        Aunque los incrementos diarios parezcan pequeños, su acumulación al integrarse
        en el tiempo produce un impacto significativo al final del mes.
      </div>
    </div>`;

  // ── panel 3: poder adquisitivo ──
  const p3 = `
    <div class="irpd-card">
      <div class="irpd-card-title">¿Cuál fue la pérdida del poder adquisitivo?</div>
      <div class="irpd-mini-grid">
        <div class="irpd-mini-cell">
          <div class="irpd-mini-label">PÉRDIDA ABSOLUTA</div>
          <div class="irpd-mini-val" style="color:#dc2626;">+${fmt(perdida)} Bs</div>
          <div class="irpd-mini-sub">gasto extra por inflación</div>
        </div>
        <div class="irpd-mini-cell">
          <div class="irpd-mini-label">PÉRDIDA RELATIVA</div>
          <div class="irpd-mini-val" style="color:#dc2626;">${perdidaPct}%</div>
          <div class="irpd-mini-sub">del gasto base</div>
        </div>
        <div class="irpd-mini-cell">
          <div class="irpd-mini-label">% DEL SALARIO</div>
          <div class="irpd-mini-val" style="color:${gastoReal/salario>0.5?'#dc2626':'#d97706'};">
            ${(gastoReal/salario*100).toFixed(1)}%
          </div>
          <div class="irpd-mini-sub">de ${salario} Bs/mes</div>
        </div>
      </div>
      ${gastoReal > salario
        ? `<div class="irpd-alert">El gasto supera el salario de referencia. Se necesitan al menos <strong>${fmt(gastoReal)} Bs/mes</strong> para cubrir la canasta — situación de déficit alimentario.</div>`
        : `<div class="irpd-warn">La canasta consume el <strong>${(gastoReal/salario*100).toFixed(1)}%</strong> del salario. El salario mínimo necesario para cubrir la canasta sin déficit sería <strong>${salarioNecesario} Bs/mes</strong>.</div>`
      }
    </div>`;

  // ── panel 4: precisión métodos ──
  const p4 = `
    <div class="irpd-card">
      <div class="irpd-card-title">¿Qué método de integración fue más preciso?</div>
      <div class="irpd-mini-grid">
        <div class="irpd-mini-cell">
          <div class="irpd-mini-label">TRAPECIO</div>
          <div class="irpd-mini-val" style="color:#4b5563;">${fmt(gastoTrap)} Bs</div>
          <div class="irpd-mini-sub">Error ${errTrapVsS13.toFixed(4)}% · O(h²)</div>
        </div>
        <div class="irpd-mini-cell best">
          <div class="irpd-mini-label">SIMPSON 1/3 ★</div>
          <div class="irpd-mini-val" style="color:#b45309;">${fmt(gastoReal)} Bs</div>
          <div class="irpd-mini-sub">Referencia · O(h⁴)</div>
        </div>
        <div class="irpd-mini-cell">
          <div class="irpd-mini-label">SIMPSON 3/8</div>
          <div class="irpd-mini-val" style="color:#92400e;">${fmt(gastoS38)} Bs</div>
          <div class="irpd-mini-sub">Error ${errS38VsS13.toFixed(4)}% · O(h⁴)</div>
        </div>
      </div>
      <div class="irpd-card-body">
        Simpson 1/3 es el de mayor orden de precisión para curvas suaves (O(h⁴) vs O(h²) del Trapecio).
        La diferencia entre Simpson 1/3 y 3/8 es de solo <strong>${fmt(Math.abs(gastoReal - gastoS38))} Bs</strong>.
        ${errTrapVsS13 < 1
          ? ' El Trapecio también produce un resultado aceptable porque la curva de precios no tiene grandes oscilaciones.'
          : ' La diferencia del Trapecio es notable — se recomienda Simpson 1/3 para reportes oficiales.'}
      </div>
    </div>`;

  // ── panel 5: producto más caro ──
  const p5 = `
    <div class="irpd-card">
      <div class="irpd-card-title">¿Qué producto afectó más al gasto mensual?</div>
      <div style="margin: 0.6rem 0;">
        ${gastosProd.map((gp, i) => {
          const pct = (gp.gasto / gastoReal * 100).toFixed(1);
          return `
          <div class="irpd-bar-row">
            <div class="irpd-bar-header">
              <span style="font-weight:${i===0?'700':'400'};color:${i===0?'#7c2d12':'#6b7280'};">
                ${i===0?'★ ':''}${gp.nombre}
                <span style="font-size:0.7rem;font-weight:400;color:#9ca3af;">
                  (${(gp.r*100).toFixed(1)}%/día)
                </span>
              </span>
              <span style="font-family:monospace;font-size:0.82rem;font-weight:700;
                color:${i===0?'#b45309':'#4b5563'};">
                ${gp.gasto.toFixed(2)} Bs · ${pct}%
              </span>
            </div>
            <div class="irpd-bar-track">
              <div class="irpd-bar-fill" style="width:${pct}%;background:${i===0?'#b45309':i===1?'#d97706':'#9ca3af'};"></div>
            </div>
          </div>`;
        }).join('')}
      </div>
      <div class="irpd-card-body">
        <strong>"${masCaroProd.nombre}"</strong> representa el mayor gasto absoluto
        (${(masCaroProd.gasto/gastoReal*100).toFixed(1)}% del total).
        <strong>"${mayorInflaProd.nombre}"</strong> tiene la mayor tasa de inflación diaria
        (${(mayorInflaProd.r*100).toFixed(1)}%/día ≈ ${(mayorInflaProd.r*30*100).toFixed(1)}% mensual),
        siendo el de mayor impacto inflacionario acumulado.
      </div>
    </div>`;

  // ── conclusiones ──
  const conclusions = `
    <div class="irpd-conclusion">
      <h3>Conclusiones generales</h3>
      <div class="irpd-conclusion-grid">
        <div class="irpd-concl-item">
          <strong>Método más útil:</strong> Simpson 1/3. Mayor orden de precisión (O(h⁴)) para curvas suaves como las de precios con inflación moderada.
        </div>
        <div class="irpd-limit-item">
          <strong>Limitación 1:</strong> El modelo asume tasa de inflación diaria constante (r fijo). En la práctica, los precios fluctúan de forma no uniforme.
        </div>
        <div class="irpd-concl-item">
          <strong>Cómo mejorar:</strong> Usar tasas de inflación variables por producto y por período (no constantes) para reflejar shocks de mercado reales.
        </div>
        <div class="irpd-limit-item">
          <strong>Limitación 2:</strong> No se modela sustitución de productos — una familia real cambia su canasta cuando los precios suben demasiado.
        </div>
        <div class="irpd-concl-item">
          <strong>Qué se aprendió:</strong> La integración numérica convierte incrementos diarios pequeños en un gasto acumulado medible. El área bajo la curva de precios es el gasto real de la familia.
        </div>
        <div class="irpd-limit-item">
          <strong>Limitación 3:</strong> El salario de referencia es estático. Un análisis real debe considerar ajustes salariales y otras fuentes de ingreso del hogar.
        </div>
      </div>
    </div>`;

  // ── render ──
  container.innerHTML = `
    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;margin-bottom:1rem;
      padding-bottom:0.75rem;border-bottom:1px solid var(--border);">
      <span style="font-size:0.82rem;font-weight:700;color:var(--text);">
        ${prods.length} productos · ${days} días · Salario: ${salario} Bs
      </span>
      <span class="badge" style="background:#fef2f2;color:#991b1b;border:1px solid #fca5a5;">Gasto real: ${fmt(gastoReal)} Bs</span>
      <span class="badge" style="background:#f0fdf4;color:#166534;border:1px solid #bbf7d0;">Sin inflación: ${fmt(gastoSinInflacion)} Bs</span>
      <span class="badge" style="background:#fffbeb;color:#92400e;border:1px solid #fde68a;">+${perdidaPct}% extra</span>
    </div>

    <div class="irpd-tabs" role="tablist">
      <button class="irpd-tab active" data-irpd="gasto">Gasto total</button>
      <button class="irpd-tab" data-irpd="inflacion">Sin inflación</button>
      <button class="irpd-tab" data-irpd="poder">Poder adquisitivo</button>
      <button class="irpd-tab" data-irpd="metodos">Métodos</button>
      <button class="irpd-tab" data-irpd="productos">Por producto</button>
    </div>

    <div class="irpd-panel active" id="irpd-gasto">${p1}</div>
    <div class="irpd-panel" id="irpd-inflacion">${p2}</div>
    <div class="irpd-panel" id="irpd-poder">${p3}</div>
    <div class="irpd-panel" id="irpd-metodos">${p4}</div>
    <div class="irpd-panel" id="irpd-productos">${p5}</div>

    ${conclusions}
  `;

  container.querySelectorAll('.irpd-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.irpd-tab').forEach(b => b.classList.remove('active'));
      container.querySelectorAll('.irpd-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      container.querySelector('#irpd-' + btn.dataset.irpd).classList.add('active');
    });
  });
}

/* ══ TABLA COMPARATIVA FINAL ══ */
function buildCompareTable(trap, s13, s38, gastoSinInflacion) {
  const tbody = document.getElementById('pD-compare-tbody');
  if (!tbody) return;

  const ref = s13.area;
  const rows = [
    { nombre: 'Trapecio compuesto',  area: trap.area, formula: 'I ≈ (h/2)[f₀ + 2f₁ + … + fₙ]',             orden: 'O(h²)' },
    { nombre: 'Simpson 1/3',         area: s13.area,  formula: 'I ≈ (h/3)[f₀ + 4f₁ + 2f₂ + … + fₙ]',        orden: 'O(h⁴)' },
    { nombre: 'Simpson 3/8',         area: s38.area,  formula: 'I ≈ (3h/8)[f₀ + 3f₁ + 3f₂ + 2f₃ + … + fₙ]', orden: 'O(h⁴)' }
  ];

  tbody.innerHTML = '';
  rows.forEach((r, i) => {
    const err = i === 1 ? 0 : errorPct(r.area, ref);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="font-weight:600;">${r.nombre}${i===1?' ★':''}</td>
      <td style="font-family:var(--mono);color:${i===1?'#1d4ed8':'var(--text)'};">${r.area.toFixed(4)} Bs</td>
      <td style="font-family:var(--mono);font-size:0.75rem;color:var(--muted);">${r.formula}</td>
      <td><span class="badge ${i===0?'badge-amber':'badge-green'}">${r.orden}</span></td>
      <td style="font-family:var(--mono);color:${err>1?'#dc2626':err>0.1?'#f59e0b':'#16a34a'};">
        ${i===1?'—':err.toFixed(4)+'%'}
      </td>
      <td style="font-family:var(--mono);color:#dc2626;">
        ${(r.area - gastoSinInflacion).toFixed(4)} Bs
      </td>`;
    tbody.appendChild(tr);
  });
}

/* ══ MAIN RUN ══ */
function runSimulacionD() {
  const { prods, qtys } = getProducts();
  const days    = getDays();
  const salario = getSalario();

  if (prods.length === 0) { alert('Agrega al menos un producto.'); return; }
  if (days < 4) { alert('Se necesitan al menos 4 días para la integración.'); return; }

  // Curva total
  const pts = buildCurve(prods, qtys, days);

  // Integrar la canasta total
  const trap = trapecio(pts);
  const s13  = simpson13(pts);
  const s38  = simpson38(pts);

  const gastoSinInflacion = prods.reduce((s, p, i) => s + p.p0 * qtys[i] * days, 0);

  // Result cards
  document.getElementById('pD-r-total').textContent   = s13.area.toFixed(2) + ' Bs';
  document.getElementById('pD-r-fijo').textContent    = gastoSinInflacion.toFixed(2) + ' Bs';
  document.getElementById('pD-r-perdida').textContent = (s13.area - gastoSinInflacion).toFixed(2) + ' Bs';
  document.getElementById('pD-r-diario').textContent  = (s13.area / days).toFixed(2) + ' Bs/día';

  // Tablas de pasos
  buildStepTable(trap, 'pD-tbody-trap');
  buildStepTable(s13,  'pD-tbody-s13');
  buildStepTable(s38,  'pD-tbody-s38');
  buildCompareTable(trap, s13, s38, gastoSinInflacion);

  // Gráficos
  renderChartCurva(pts, prods, qtys, days);
  renderChartAcum(pts);
  renderChartMetodos(trap, s13, s38);
  renderChartProductos(prods, qtys, days);

  // Interpretación
  buildInterpD(prods, qtys, days, salario, pts, trap, s13, s38);

  // Mostrar
  const ra = document.getElementById('pD-results');
  ra.classList.add('visible');
  setTimeout(() => ra.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
}

/* ══ RENDER TABLE ROWS ══ */
function renderProductTable(data, qtysData) {
  const tbody = document.querySelector('#pD-product-table tbody');
  tbody.innerHTML = '';
  data.forEach((p, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="padding:0.3rem 0.4rem;">
        <input type="text" class="pD-nombre" value="${p.nombre}"
          style="width:130px;height:30px;padding:0 0.5rem;border:1px solid var(--border2);border-radius:5px;font-size:0.78rem;font-family:var(--sans);"/>
      </td>
      <td style="padding:0.3rem 0.4rem;">
        <input type="number" class="pD-p0" value="${p.p0}" step="0.1" min="0.01"
          style="width:75px;height:30px;padding:0 0.5rem;border:1px solid var(--border2);border-radius:5px;font-family:var(--mono);font-size:0.8rem;"/>
      </td>
      <td style="padding:0.3rem 0.4rem;">
        <input type="number" class="pD-r" value="${(p.r*100).toFixed(2)}" step="0.1" min="0" max="50"
          style="width:68px;height:30px;padding:0 0.5rem;border:1px solid var(--border2);border-radius:5px;font-family:var(--mono);font-size:0.8rem;"/>
      </td>
      <td style="padding:0.3rem 0.4rem;">
        <input type="number" class="pD-qty" value="${qtysData[i]}" step="0.05" min="0.01"
          style="width:68px;height:30px;padding:0 0.5rem;border:1px solid var(--border2);border-radius:5px;font-family:var(--mono);font-size:0.8rem;"/>
      </td>
      <td style="padding:0.3rem 0.4rem;">
        <button onclick="removeProductRow(this)"
          style="height:28px;width:28px;border:1px solid #fecaca;border-radius:5px;background:#fef2f2;color:#dc2626;cursor:pointer;font-size:0.9rem;">×</button>
      </td>`;
    tbody.appendChild(tr);
  });
}

function addProductRow() {
  const { prods, qtys } = getProducts();
  renderProductTable(
    [...prods.map(p => ({ ...p, r: p.r })), { nombre: 'Nuevo producto', p0: 5.0, r: 0.015 }],
    [...qtys, 0.2]
  );
}

function removeProductRow(btn) {
  btn.closest('tr').remove();
}

function loadDefaultProducts() {
  renderProductTable(PRODUCTS_DEFAULT, QUANTITIES_DEFAULT);
}

/* ══ INIT ══ */
document.addEventListener('DOMContentLoaded', () => {
  loadDefaultProducts();
  document.getElementById('pD-run').addEventListener('click', runSimulacionD);
  document.getElementById('pD-add-product')?.addEventListener('click', addProductRow);
  document.getElementById('pD-reset')?.addEventListener('click', loadDefaultProducts);
});
function mostrarIntegracion(id, boton){

    document.querySelectorAll('.integration-content')
        .forEach(div=>{
            div.style.display='none';
        });

    document.getElementById(id).style.display='block';

    document.querySelectorAll('.integration-btn')
        .forEach(btn=>{
            btn.classList.remove('active');
        });

    boton.classList.add('active');
}

document.addEventListener("DOMContentLoaded", () => {

    const botones = document.querySelectorAll(".pD-dev-btn");

    botones.forEach(btn => {

        btn.addEventListener("click", () => {

            const id = btn.dataset.target;

            document.querySelectorAll(".pD-dev-content")
                .forEach(div => {
                    div.style.display = "none";
                });

            document.querySelectorAll(".pD-dev-btn")
                .forEach(b => {
                    b.classList.remove("active");
                });

            document.getElementById(id).style.display = "block";

            btn.classList.add("active");

        });

    });

});
document.querySelectorAll('.pD-table-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.pD-table-tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.pD-table-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('pD-panel-' + btn.dataset.table).classList.add('active');
  });
});
