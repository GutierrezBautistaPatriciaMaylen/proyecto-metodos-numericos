'use strict';

/* ── función del modelo ── */
function fODE(t, R, params) {
  const { E0, C0, panic, lambda, blockT, blockF } = params;
  const Et = (blockT >= 0 && t >= blockT) ? E0 * blockF : E0;
  const Ct = C0 * (1 + panic * Math.exp(-lambda * t));
  return Et - Ct;
}

/* ── EULER ── */
function solveEuler(params) {
  const { R0, tMax, h } = params;
  const rows = [];
  let R = R0;
  let t = 0;
  const steps = Math.round(tMax / h);
  for (let i = 0; i <= steps; i++) {
    const f = fODE(t, R, params);
    rows.push({ t: +t.toFixed(6), R: +R.toFixed(6), f: +f.toFixed(6) });
    R = R + h * f;
    t = +(t + h).toFixed(10);
    if (R < 0) { R = 0; }
  }
  return rows;
}

/* ── HEUN (Euler mejorado / Trapecio) ── */
function solveHeun(params) {
  const { R0, tMax, h } = params;
  const rows = [];
  let R = R0;
  let t = 0;
  const steps = Math.round(tMax / h);
  for (let i = 0; i <= steps; i++) {
    const k1 = fODE(t, R, params);
    const Rpred = R + h * k1;
    const t1   = +(t + h).toFixed(10);
    const k2   = fODE(t1, Rpred, params);
    rows.push({
      t: +t.toFixed(6), R: +R.toFixed(6), f: +k1.toFixed(6),
      Rpred: +Rpred.toFixed(6), k2: +k2.toFixed(6)
    });
    R = R + (h / 2) * (k1 + k2);
    t = t1;
    if (R < 0) R = 0;
  }
  return rows;
}

/* ── RUNGE-KUTTA 4 ── */
function solveRK4(params) {
  const { R0, tMax, h } = params;
  const rows = [];
  let R = R0;
  let t = 0;
  const steps = Math.round(tMax / h);
  for (let i = 0; i <= steps; i++) {
    const k1 = fODE(t,        R,              params);
    const k2 = fODE(t + h/2,  R + (h/2)*k1,  params);
    const k3 = fODE(t + h/2,  R + (h/2)*k2,  params);
    const k4 = fODE(t + h,    R + h*k3,       params);
    const phi = (k1 + 2*k2 + 2*k3 + k4) / 6;
    rows.push({
      t: +t.toFixed(6), R: +R.toFixed(6),
      k1: +k1.toFixed(6), k2: +k2.toFixed(6),
      k3: +k3.toFixed(6), k4: +k4.toFixed(6),
      phi: +phi.toFixed(6)
    });
    R = R + h * phi;
    t = +(t + h).toFixed(10);
    if (R < 0) R = 0;
  }
  return rows;
}

/* ── FIND CRITICAL DAY ── */
function findCriticalDay(rows, critico) {
  for (const row of rows) {
    if (row.R <= critico) return row.t;
  }
  return null; // nunca llega al nivel crítico
}

/* ══ PRESETS ══ */
const PRESETS_B = {
  normal: {
    label: 'Operación Normal',
    R0: 500, E0: 80, C0: 75, panic: 0.0,
    lambda: 0.5, blockT: -1, blockF: 1.0,
    tMax: 30, h: 0.5, critico: 100
  },
  stress: {
    label: 'Consumo Elevado (Pánico)',
    R0: 500, E0: 80, C0: 90, panic: 0.4,
    lambda: 0.3, blockT: -1, blockF: 1.0,
    tMax: 30, h: 0.5, critico: 100
  },
  crisis: {
    label: 'Bloqueo de Abastecimiento',
    R0: 500, E0: 80, C0: 85, panic: 0.5,
    lambda: 0.2, blockT: 5, blockF: 0.2,
    tMax: 30, h: 0.5, critico: 100
  }
};

/* ── LOAD PRESET ── */
function loadPresetB(name) {
  const p = PRESETS_B[name];
  if (!p) return;
  document.getElementById('pB-R0').value     = p.R0;
  document.getElementById('pB-E0').value     = p.E0;
  document.getElementById('pB-C0').value     = p.C0;
  document.getElementById('pB-panic').value  = p.panic;
  document.getElementById('pB-lambda').value = p.lambda;
  document.getElementById('pB-blockT').value = p.blockT;
  document.getElementById('pB-blockF').value = p.blockF;
  document.getElementById('pB-tMax').value   = p.tMax;
  document.getElementById('pB-h').value      = p.h;
  document.getElementById('pB-critico').value= p.critico;
  // highlight active card
  document.querySelectorAll('.scen-card').forEach(c => c.classList.remove('active'));
  const card = document.getElementById('scen-' + name);
  if (card) card.classList.add('active');
}

/* ── READ PARAMS ── */
function getParams() {
  return {
    R0:      parseFloat(document.getElementById('pB-R0').value)     || 500,
    E0:      parseFloat(document.getElementById('pB-E0').value)     || 80,
    C0:      parseFloat(document.getElementById('pB-C0').value)     || 75,
    panic:   parseFloat(document.getElementById('pB-panic').value)  || 0,
    lambda:  parseFloat(document.getElementById('pB-lambda').value) || 0.5,
    blockT:  parseFloat(document.getElementById('pB-blockT').value),
    blockF:  parseFloat(document.getElementById('pB-blockF').value) || 1.0,
    tMax:    parseFloat(document.getElementById('pB-tMax').value)   || 30,
    h:       parseFloat(document.getElementById('pB-h').value)      || 0.5,
    critico: parseFloat(document.getElementById('pB-critico').value)|| 100
  };
}

/* ══ CHART ══ */
let chartB = null;

function renderChartB(eulerRows, heunRows, rk4Rows, params) {
  const ctx = document.getElementById('pB-chart').getContext('2d');
  if (chartB) { chartB.destroy(); chartB = null; }

  const labels = rk4Rows.map(r => r.t.toFixed(1));

  chartB = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'RK4 (referencia)',
          data: rk4Rows.map(r => r.R),
          borderColor: '#dc2626',
          backgroundColor: 'rgba(220,38,38,0.06)',
          borderWidth: 2.5, pointRadius: 0, tension: 0.4, fill: true
        },
        {
          label: 'Heun',
          data: heunRows.map(r => r.R),
          borderColor: '#f97316',
          borderWidth: 1.5, pointRadius: 0, tension: 0.4,
          borderDash: [5, 3], fill: false
        },
        {
          label: 'Euler',
          data: eulerRows.map(r => r.R),
          borderColor: '#9ca3af',
          borderWidth: 1.5, pointRadius: 0, tension: 0.4,
          borderDash: [3, 4], fill: false
        },
        {
          label: `Nivel crítico (${params.critico} miles L)`,
          data: labels.map(() => params.critico),
          borderColor: '#991b1b',
          borderWidth: 1, pointRadius: 0,
          borderDash: [8, 4], fill: false
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: {
          grid: { color: '#f3f4f6' },
          ticks: { color: '#9ca3af', font: { size: 10 }, maxTicksLimit: 16 },
          title: { display: true, text: 'Tiempo (días)', color: '#6b7280', font: { size: 11 } }
        },
        y: {
          grid: { color: '#f3f4f6' },
          ticks: { color: '#9ca3af', font: { size: 10 } },
          title: { display: true, text: 'Reserva R(t) — miles de litros', color: '#6b7280', font: { size: 11 } },
          min: 0
        }
      },
      plugins: {
        legend: { labels: { color: '#374151', font: { size: 11 }, boxWidth: 20 } },
        title: { display: true, text: 'Evolución de la reserva de combustible R(t)', color: '#374151', font: { size: 12 } },
        tooltip: {
          callbacks: {
            label: ctx => `${ctx.dataset.label}: ${Number(ctx.raw).toFixed(2)} miles L`
          }
        }
      }
    }
  });
}

/* ── Error comparison chart ── */
let chartError = null;

function renderErrorChart(eulerRows, heunRows, rk4Rows) {
  const ctx = document.getElementById('pB-chart-error').getContext('2d');
  if (chartError) { chartError.destroy(); chartError = null; }

  const labels = rk4Rows.map(r => r.t.toFixed(1));
  const errEuler = rk4Rows.map((r, i) => Math.abs(r.R - (eulerRows[i]?.R ?? r.R)));
  const errHeun  = rk4Rows.map((r, i) => Math.abs(r.R - (heunRows[i]?.R  ?? r.R)));

  chartError = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: '|Error Euler vs RK4|',
          data: errEuler,
          borderColor: '#9ca3af',
          backgroundColor: 'rgba(156,163,175,0.08)',
          borderWidth: 2, pointRadius: 0, tension: 0.3, fill: true
        },
        {
          label: '|Error Heun vs RK4|',
          data: errHeun,
          borderColor: '#f97316',
          backgroundColor: 'rgba(249,115,22,0.06)',
          borderWidth: 2, pointRadius: 0, tension: 0.3, fill: true
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        x: {
          grid: { color: '#f3f4f6' },
          ticks: { color: '#9ca3af', font: { size: 10 }, maxTicksLimit: 16 },
          title: { display: true, text: 'Tiempo (días)', color: '#6b7280', font: { size: 11 } }
        },
        y: {
          grid: { color: '#f3f4f6' },
          ticks: { color: '#9ca3af', font: { size: 10 } },
          title: { display: true, text: 'Error absoluto (miles L)', color: '#6b7280', font: { size: 11 } },
          min: 0
        }
      },
      plugins: {
        legend: { labels: { color: '#374151', font: { size: 11 }, boxWidth: 20 } },
        title: { display: true, text: 'Error acumulado: Euler y Heun respecto a RK4', color: '#374151', font: { size: 12 } }
      }
    }
  });
}

/* ══ BUILD TABLE ══ */
function buildTableEuler(rows, critico) {
  const tbody = document.getElementById('pB-tbody-euler');
  tbody.innerHTML = '';
  rows.slice(0, 60).forEach(r => {
    const tr = document.createElement('tr');
    if (r.R <= critico) tr.style.color = '#dc2626';
    tr.innerHTML = `<td>${r.t.toFixed(2)}</td><td>${r.R.toFixed(4)}</td><td>${r.f.toFixed(4)}</td>`;
    tbody.appendChild(tr);
  });
}

function buildTableHeun(rows, critico) {
  const tbody = document.getElementById('pB-tbody-heun');
  tbody.innerHTML = '';
  rows.slice(0, 60).forEach(r => {
    const tr = document.createElement('tr');
    if (r.R <= critico) tr.style.color = '#dc2626';
    tr.innerHTML = `<td>${r.t.toFixed(2)}</td><td>${r.R.toFixed(4)}</td><td>${r.f.toFixed(4)}</td><td>${r.Rpred.toFixed(4)}</td><td>${r.k2.toFixed(4)}</td>`;
    tbody.appendChild(tr);
  });
}

function buildTableRK4(rows, critico) {
  const tbody = document.getElementById('pB-tbody-rk4');
  tbody.innerHTML = '';
  rows.slice(0, 60).forEach(r => {
    const tr = document.createElement('tr');
    if (r.R <= critico) tr.style.color = '#dc2626';
    tr.innerHTML = `<td>${r.t.toFixed(2)}</td><td>${r.R.toFixed(4)}</td><td>${r.k1.toFixed(4)}</td><td>${r.k2.toFixed(4)}</td><td>${r.k3.toFixed(4)}</td><td>${r.k4.toFixed(4)}</td><td>${r.phi.toFixed(4)}</td>`;
    tbody.appendChild(tr);
  });
}

function buildInterpB(eulerRows, heunRows, rk4Rows, params) {
  const { R0, E0, C0, panic, blockT, blockF, critico, tMax } = params;

  const critE = findCriticalDay(eulerRows, critico);
  const critH = findCriticalDay(heunRows,  critico);
  const critR = findCriticalDay(rk4Rows,   critico);

  const finalE = eulerRows[eulerRows.length-1].R;
  const finalH = heunRows[heunRows.length-1].R;
  const finalR = rk4Rows[rk4Rows.length-1].R;

  const errMaxEuler = Math.max(...rk4Rows.map((r,i) => Math.abs(r.R - (eulerRows[i]?.R ?? r.R))));
  const errMaxHeun  = Math.max(...rk4Rows.map((r,i) => Math.abs(r.R - (heunRows[i]?.R  ?? r.R))));

  const paramsC10 = { ...params, C0: C0 * 1.10 };
  const rk4C10 = solveRK4(paramsC10);
  const critC10 = findCriticalDay(rk4C10, critico);
  const finalC10 = rk4C10[rk4C10.length-1].R;

  const paramsE30 = { ...params, E0: E0 * 0.70 };
  const rk4E30 = solveRK4(paramsE30);
  const critE30 = findCriticalDay(rk4E30, critico);
  const finalE30 = rk4E30[rk4E30.length-1].R;

  const fmtR = v => v.toFixed(2);
  const fmtDay = v => v !== null ? `Día ${v.toFixed(1)}` : 'Sin nivel crítico';
  const dayColor = v => v !== null ? '#dc2626' : '#16a34a';

  // ── panel 1: nivel crítico ──
  const p1 = `
    <div class="irpb-card">
      <div class="irpb-card-title">¿En cuántos días la reserva llega al nivel crítico (${critico} miles L)?</div>
      <div class="irpb-mini-grid">
        <div class="irpb-mini-cell">
          <div class="irpb-mini-label">EULER</div>
          <div class="irpb-mini-val" style="color:${dayColor(critE)};">${fmtDay(critE)}</div>
          <div class="irpb-mini-sub">R final = ${fmtR(finalE)}</div>
        </div>
        <div class="irpb-mini-cell">
          <div class="irpb-mini-label">HEUN</div>
          <div class="irpb-mini-val" style="color:${dayColor(critH)};">${fmtDay(critH)}</div>
          <div class="irpb-mini-sub">R final = ${fmtR(finalH)}</div>
        </div>
        <div class="irpb-mini-cell best">
          <div class="irpb-mini-label">RK4 ★</div>
          <div class="irpb-mini-val" style="color:${dayColor(critR)};">${fmtDay(critR)}</div>
          <div class="irpb-mini-sub">R final = ${fmtR(finalR)}</div>
        </div>
      </div>
      ${critR !== null
        ? `<div class="irpb-alert">Según RK4 (más preciso), la reserva alcanza el nivel crítico de <strong>${critico} miles L</strong> en el <strong>día ${critR.toFixed(1)}</strong>. Activar protocolos de emergencia antes de ese punto.</div>`
        : `<div class="irpb-ok">Con los parámetros actuales la reserva no alcanza el nivel crítico en los ${tMax} días simulados. El sistema de abastecimiento es suficiente.</div>`
      }
    </div>`;

  // ── panel 2: consumo +10% ──
  const p2 = `
    <div class="irpb-card">
      <div class="irpb-card-title">¿Qué pasa si aumenta el consumo un 10%?</div>
      <div class="irpb-two">
        <div class="irpb-scenario">
          <div class="irpb-scenario-label">ESCENARIO BASE · C₀ = ${C0}</div>
          <div class="irpb-scenario-val" style="color:#16a34a;">${fmtR(finalR)} miles L</div>
          <div class="irpb-mini-sub" style="color:${dayColor(critR)};">${fmtDay(critR)}</div>
        </div>
        <div class="irpb-scenario danger">
          <div class="irpb-scenario-label">CONSUMO +10% · C₀ = ${(C0*1.10).toFixed(1)}</div>
          <div class="irpb-scenario-val" style="color:#dc2626;">${fmtR(finalC10)} miles L</div>
          <div class="irpb-mini-sub" style="color:${dayColor(critC10)};">${fmtDay(critC10)}</div>
        </div>
      </div>
      <div class="irpb-card-body">
        ${critC10 !== null && critR === null
          ? `Un aumento del 10% en el consumo <strong>convierte un escenario estable en crítico</strong>, alcanzando el nivel de alerta en el día ${critC10.toFixed(1)}.`
          : critC10 !== null && critR !== null
            ? `El nivel crítico se alcanza <strong>${(critR - critC10).toFixed(1)} días antes</strong> con el consumo aumentado (día ${critC10.toFixed(1)} vs. día ${critR.toFixed(1)}).`
            : `Con +10% de consumo la reserva final cae ${(finalR - finalC10).toFixed(2)} miles L, pero no genera crisis en ${tMax} días.`
        }
      </div>
    </div>`;

  // ── panel 3: abastecimiento −30% ──
  const p3 = `
    <div class="irpb-card">
      <div class="irpb-card-title">¿Qué pasa si se reduce el abastecimiento un 30%?</div>
      <div class="irpb-two">
        <div class="irpb-scenario">
          <div class="irpb-scenario-label">NORMAL · E₀ = ${E0}</div>
          <div class="irpb-scenario-val" style="color:#16a34a;">${fmtR(finalR)} miles L</div>
          <div class="irpb-mini-sub" style="color:${dayColor(critR)};">${fmtDay(critR)}</div>
        </div>
        <div class="irpb-scenario danger">
          <div class="irpb-scenario-label">ABAST. −30% · E₀ = ${(E0*0.70).toFixed(1)}</div>
          <div class="irpb-scenario-val" style="color:#dc2626;">${fmtR(finalE30)} miles L</div>
          <div class="irpb-mini-sub" style="color:${dayColor(critE30)};">${fmtDay(critE30)}</div>
        </div>
      </div>
      <div class="irpb-card-body">
        ${critE30 !== null
          ? `Una reducción del 30% en el abastecimiento genera crisis en el día <strong>${critE30.toFixed(1)}</strong>. Simula el efecto de bloqueo de rutas o desabastecimiento de la planta proveedora.`
          : `Con −30% de abastecimiento el sistema no colapsa en ${tMax} días, pero la reserva final cae a ${fmtR(finalE30)} miles L (−${(finalR - finalE30).toFixed(2)} respecto al escenario normal).`
        }
      </div>
    </div>`;

  // ── panel 4: precisión ──
  const p4 = `
    <div class="irpb-card">
      <div class="irpb-card-title">¿Qué método da resultados más precisos?</div>
      <div class="irpb-mini-grid">
        <div class="irpb-mini-cell">
          <div class="irpb-mini-label">EULER</div>
          <div class="irpb-mini-val" style="color:#9ca3af;">${errMaxEuler.toFixed(4)}</div>
          <div class="irpb-mini-sub">error máx. vs RK4</div>
        </div>
        <div class="irpb-mini-cell">
          <div class="irpb-mini-label">HEUN</div>
          <div class="irpb-mini-val" style="color:#f97316;">${errMaxHeun.toFixed(4)}</div>
          <div class="irpb-mini-sub">error máx. vs RK4</div>
        </div>
        <div class="irpb-mini-cell best">
          <div class="irpb-mini-label">RK4 ★</div>
          <div class="irpb-mini-val" style="color:#c0392b;">0.0000</div>
          <div class="irpb-mini-sub">referencia</div>
        </div>
      </div>
      <div class="irpb-card-body">
        RK4 es el método más preciso. Heun mejora a Euler reduciendo su error a aproximadamente
        <strong>${errMaxEuler > 0 ? (errMaxHeun/errMaxEuler*100).toFixed(0) : 0}%</strong> del error de Euler.
        Para decisiones operativas críticas se recomienda siempre RK4.
      </div>
    </div>`;

  // ── panel 5: diferencia entre métodos ──
  const p5 = `
    <div class="irpb-method-box">
      <div class="irpb-method-title">Euler — Orden 1</div>
      Usa la pendiente al inicio del intervalo: R<sub>i+1</sub> = R<sub>i</sub> + h·f(t<sub>i</sub>, R<sub>i</sub>).
      Error global O(h). El más simple pero acumula error con pasos grandes.
      Útil solo para estimaciones rápidas.
    </div>
    <div class="irpb-method-box">
      <div class="irpb-method-title">Heun (Euler mejorado) — Orden 2</div>
      Promedia pendiente inicial (k₁) y final (k₂): R<sub>i+1</sub> = R<sub>i</sub> + (h/2)·(k₁+k₂).
      Error global O(h²). Significativamente más preciso que Euler con el mismo paso h.
    </div>
    <div class="irpb-method-box highlighted">
      <div class="irpb-method-title">RK4 — Orden 4 ★ Recomendado</div>
      Promedia 4 pendientes con ponderación 1:2:2:1: R<sub>i+1</sub> = R<sub>i</sub> + (h/6)·(k₁+2k₂+2k₃+k₄).
      Error global O(h⁴). Estándar para simulación de sistemas físicos y operativos críticos.
    </div>`;

  // ── conclusiones ──
  const bestMethod = critR !== null ? 'RK4 (detecta el día crítico con mayor precisión)' : 'RK4 (referencia de precisión para planificación)';
  const conclusions = `
    <div class="irpb-conclusion">
      <h3>Conclusiones generales</h3>
      <div class="irpb-conclusion-grid">
        <div class="irpb-concl-item">
          <strong>Método más útil:</strong> ${bestMethod}. Para decisiones operativas reales, RK4 es la única opción confiable.
        </div>
        <div class="irpb-limit-item">
          <strong>Limitación 1:</strong> El modelo asume E(t) y C(t) constantes o con variación simple. Escenarios reales tienen fluctuaciones diarias y estacionales.
        </div>
        
        <div class="irpb-concl-item">
          <strong>Cómo mejorar:</strong> Modelar E(t) y C(t) como funciones variables en el tiempo (no constantes) para reflejar patrones reales de consumo y abastecimiento.
        </div>

        <div class="irpb-limit-item">
          <strong>Limitación 2:</strong> No se modela capacidad máxima de almacenamiento — la reserva puede crecer sin límite, lo que no es físicamente posible.
        </div>
        <div class="irpb-concl-item">
          <strong>Qué se aprendió:</strong> La diferencia entre E(t) y C(t) determina si la reserva crece o cae. Un desequilibrio pequeño sostenido en el tiempo genera crisis.
        </div>
        
        
        <div class="irpb-limit-item">
          <strong>Limitación 3:</strong> El módulo simula una sola planta. Redes con múltiples plantas interconectadas requieren sistemas de EDOs acopladas.
        </div>
      </div>
    </div>`;

  // ── render ──
  const container = document.getElementById('pB-interp');
  container.innerHTML = `
    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;margin-bottom:1rem;padding-bottom:0.75rem;border-bottom:1px solid var(--border);">
      <span style="font-size:0.82rem;font-weight:700;color:var(--text);">Modelo: R'(t) = E(t) − C(t)</span>
      <span class="badge" style="background:#fdecea;color:#922b21;border:1px solid #f5c6c6;">R₀ = ${R0}</span>
      <span class="badge" style="background:#fdecea;color:#922b21;border:1px solid #f5c6c6;">E₀ = ${E0}</span>
      <span class="badge" style="background:#fdecea;color:#922b21;border:1px solid #f5c6c6;">C₀ = ${C0}</span>
      ${blockT >= 0 ? `<span class="badge" style="background:#fef2f2;color:#991b1b;border:1px solid #fca5a5;">Bloqueo día ${blockT}</span>` : ''}
    </div>

    <div class="irpb-tabs" role="tablist">
      <button class="irpb-tab active" data-irpb="critico">Nivel crítico</button>
      <button class="irpb-tab" data-irpb="consumo">+10% consumo</button>
      <button class="irpb-tab" data-irpb="abast">−30% abasto</button>
      <button class="irpb-tab" data-irpb="precision">Precisión</button>
      <button class="irpb-tab" data-irpb="metodos">Métodos</button>
    </div>

    <div class="irpb-panel active" id="irpb-critico">${p1}</div>
    <div class="irpb-panel" id="irpb-consumo">${p2}</div>
    <div class="irpb-panel" id="irpb-abast">${p3}</div>
    <div class="irpb-panel" id="irpb-precision">${p4}</div>
    <div class="irpb-panel" id="irpb-metodos">${p5}</div>

    ${conclusions}
  `;

  container.querySelectorAll('.irpb-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.irpb-tab').forEach(b => b.classList.remove('active'));
      container.querySelectorAll('.irpb-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      container.querySelector('#irpb-' + btn.dataset.irpb).classList.add('active');
    });
  });
}


/* ══ MAIN RUN ══ */
function runSimulacionB() {
  const params = getParams();

  if (params.h <= 0 || params.tMax <= 0 || params.R0 < 0) {
    alert('Verifica los parámetros: h, T y R₀ deben ser positivos.');
    return;
  }

  const eulerRows = solveEuler(params);
  const heunRows  = solveHeun(params);
  const rk4Rows   = solveRK4(params);

  const critR = findCriticalDay(rk4Rows, params.critico);
  const finalR = rk4Rows[rk4Rows.length-1].R;
  const minR   = Math.min(...rk4Rows.map(r => r.R));
  const nSteps = rk4Rows.length - 1;

  // Result cards
  document.getElementById('pB-r-critico').textContent = critR !== null ? `Día ${critR.toFixed(1)}` : 'No alcanzado';
  document.getElementById('pB-r-critico').style.color = critR !== null ? '#dc2626' : '#10b981';
  document.getElementById('pB-r-final').textContent  = finalR.toFixed(2);
  document.getElementById('pB-r-min').textContent    = minR.toFixed(2);
  document.getElementById('pB-r-steps').textContent  = nSteps;

  // Charts
  renderChartB(eulerRows, heunRows, rk4Rows, params);
  renderErrorChart(eulerRows, heunRows, rk4Rows);

  // Tables
  buildTableEuler(eulerRows, params.critico);
  buildTableHeun(heunRows,   params.critico);
  buildTableRK4(rk4Rows,    params.critico);

  // Interpretation
  buildInterpB(eulerRows, heunRows, rk4Rows, params);

  // Show
  const ra = document.getElementById('pB-results');
  ra.classList.add('visible');
  setTimeout(() => ra.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
}

/* ══ INIT ══ */
document.addEventListener('DOMContentLoaded', () => {
  loadPresetB('normal');
  document.getElementById('pB-run').addEventListener('click', runSimulacionB);
  document.getElementById('scen-normal').addEventListener('click', () => loadPresetB('normal'));
  document.getElementById('scen-stress').addEventListener('click', () => loadPresetB('stress'));
  document.getElementById('scen-crisis').addEventListener('click', () => loadPresetB('crisis'));
});

/* ── Method tabs ── */
function switchMethodTab(name) {
  document.querySelectorAll('.method-tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.method-tab-panel').forEach(p => p.classList.remove('active'));
  document.getElementById('mtab-' + name).classList.add('active');
  document.getElementById('mpanel-' + name).classList.add('active');
  event.currentTarget.classList.add('active');
}
document.querySelectorAll('.pbb-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.pbb-tab').forEach(t => {
      t.classList.remove('active');
      t.setAttribute('aria-selected', 'false');
    });
    document.querySelectorAll('.pbb-panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    document.getElementById('pbb-' + tab.dataset.target).classList.add('active');
  });
});