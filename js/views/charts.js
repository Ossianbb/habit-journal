import { getCompletionRatesForMonth, getMonthlyTrends, getHealthMetrics } from '../db.js';
import { pageLoaderHTML } from '../components/loader.js';

let _charts = [];

const PALETTE = {
  accent:  '#c8a96e',
  green:   '#5a9e7a',
  red:     '#c0606a',
  muted:   '#9ea8bc',
  page:    '#1a2744',
  border:  'rgba(200,169,110,0.18)',
  grid:    'rgba(200,169,110,0.07)',
};

const MONTH_COLORS = ['#5a9e7a','#c8a96e','#9ea8bc','#c0606a','#7a9ec8'];

function setChartDefaults() {
  if (!window.Chart) return;
  Chart.defaults.color = '#9ea8bc';
  Chart.defaults.font.family = "'Caveat', cursive";
  Chart.defaults.font.size   = 13;
  Chart.defaults.plugins.legend.display = false;
  Chart.defaults.plugins.tooltip.backgroundColor = '#0a1628';
  Chart.defaults.plugins.tooltip.borderColor = PALETTE.border;
  Chart.defaults.plugins.tooltip.borderWidth = 1;
  Chart.defaults.plugins.tooltip.titleColor  = PALETTE.accent;
  Chart.defaults.plugins.tooltip.bodyColor   = '#e8dcc8';
  Chart.defaults.plugins.tooltip.padding     = 10;
  Chart.defaults.scale.grid.color = PALETTE.grid;
  Chart.defaults.scale.ticks.color = PALETTE.muted;
}

export function render() {
  return `
    <div>
      <h2 style="margin-bottom:18px;">Analytics</h2>

      <!-- Stat cards -->
      <div id="stats-row" class="stat-cards" style="margin-bottom:20px;">
        ${pageLoaderHTML()}
      </div>

      <!-- Bar chart: this month -->
      <div class="chart-section">
        <div class="chart-section-title">This month — habit completion</div>
        <div class="chart-container">
          <div class="chart-canvas-wrap chart-bar">
            <canvas id="chart-bar"></canvas>
          </div>
        </div>
      </div>

      <!-- Line chart: 6-month trends -->
      <div class="chart-section">
        <div class="chart-section-title">6-month habit trends</div>
        <div class="chart-container">
          <div class="chart-canvas-wrap chart-line">
            <canvas id="chart-trends"></canvas>
          </div>
        </div>
      </div>

      <!-- Dual axis: weight + sleep -->
      <div class="chart-section">
        <div class="chart-section-title">Health — last 90 days</div>
        <div class="chart-container">
          <div class="chart-canvas-wrap chart-dual">
            <canvas id="chart-health"></canvas>
          </div>
        </div>
      </div>
    </div>`;
}

export async function mount() {
  setChartDefaults();

  const now = new Date();
  const ym  = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2,'0')}`;

  const [{ data: rates }, { data: trends }, { data: health }] = await Promise.all([
    getCompletionRatesForMonth(ym),
    getMonthlyTrends(6),
    getHealthMetrics(90),
  ]);

  renderStats(rates || []);
  renderBarChart(rates || []);
  renderTrendsChart(trends);
  renderHealthChart(health || []);
}

export function unmount() {
  _charts.forEach(c => { try { c.destroy(); } catch {} });
  _charts = [];
}

function renderStats(rates) {
  const statsRow = document.getElementById('stats-row');
  if (!statsRow) return;

  const avgPct = rates.length
    ? Math.round(rates.reduce((s, r) => s + r.pct, 0) / rates.length)
    : 0;

  const best = rates.length
    ? rates.reduce((a, b) => a.pct > b.pct ? a : b)
    : null;

  const streak = computeStreak();

  statsRow.innerHTML = `
    <div class="stat-card">
      <div class="stat-value">${avgPct}%</div>
      <div class="stat-label">Avg completion</div>
    </div>
    <div class="stat-card">
      <div class="stat-value">${best ? best.pct + '%' : '—'}</div>
      <div class="stat-label">${best ? esc(best.habit.name) : 'Best habit'}</div>
    </div>
    <div class="stat-card">
      <div class="stat-value">${rates.length}</div>
      <div class="stat-label">Active habits</div>
    </div>`;
}

function renderBarChart(rates) {
  const canvas = document.getElementById('chart-bar');
  if (!canvas || !window.Chart) return;

  if (!rates.length) {
    canvas.parentElement.innerHTML = '<div class="chart-no-data">No habit data yet this month.</div>';
    return;
  }

  const chart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels: rates.map(r => (r.habit.icon ? r.habit.icon + ' ' : '') + r.habit.name),
      datasets: [{
        data:            rates.map(r => r.pct),
        backgroundColor: rates.map(r => r.pct >= 80 ? PALETTE.green + 'cc' : r.pct >= 50 ? PALETTE.accent + 'cc' : PALETTE.muted + '88'),
        borderColor:     rates.map(r => r.pct >= 80 ? PALETTE.green : r.pct >= 50 ? PALETTE.accent : PALETTE.muted),
        borderWidth:     1,
        borderRadius:    4,
      }],
    },
    options: {
      indexAxis:   'y',
      responsive:  true,
      maintainAspectRatio: false,
      scales: {
        x: { min: 0, max: 100, ticks: { callback: v => v + '%' } },
        y: { grid: { display: false } },
      },
      plugins: { tooltip: { callbacks: { label: ctx => ` ${ctx.parsed.x}%` } } },
    },
  });
  _charts.push(chart);
}

function renderTrendsChart(trends) {
  const canvas = document.getElementById('chart-trends');
  if (!canvas || !window.Chart) return;
  if (!trends?.habits?.length) {
    canvas.parentElement.innerHTML = '<div class="chart-no-data">Need more data for trend lines.</div>';
    return;
  }

  const { monthList, habits, series } = trends;
  const labels = monthList.map(ym => {
    const [y, m] = ym.split('-');
    return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short' });
  });

  const datasets = habits.map((h, i) => ({
    label:       (h.icon ? h.icon + ' ' : '') + h.name,
    data:        series[h.id],
    borderColor: MONTH_COLORS[i % MONTH_COLORS.length],
    backgroundColor: MONTH_COLORS[i % MONTH_COLORS.length] + '22',
    tension:     0.3,
    fill:        false,
    pointRadius: 4,
    borderWidth: 2,
  }));

  const chart = new Chart(canvas, {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: habits.length > 1, position: 'bottom', labels: { boxWidth: 12, padding: 10 } },
        tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${ctx.parsed.y}%` } },
      },
      scales: {
        y: { min: 0, max: 100, ticks: { callback: v => v + '%' } },
      },
    },
  });
  _charts.push(chart);
}

function renderHealthChart(health) {
  const canvas = document.getElementById('chart-health');
  if (!canvas || !window.Chart) return;

  const withWeight = health.filter(h => h.weight_kg != null);
  const withSleep  = health.filter(h => h.sleep_score != null);

  if (!withWeight.length && !withSleep.length) {
    canvas.parentElement.innerHTML = '<div class="chart-no-data">Log weight & sleep scores to see trends.</div>';
    return;
  }

  const labels  = [...new Set(health.map(h => h.entry_date))].sort();
  const weights = labels.map(d => withWeight.find(h => h.entry_date === d)?.weight_kg ?? null);
  const sleeps  = labels.map(d => withSleep.find(h => h.entry_date  === d)?.sleep_score ?? null);

  const dayLabels = labels.map(d => {
    const dt = new Date(d + 'T12:00:00');
    return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  });

  const datasets = [];
  if (withWeight.length) {
    datasets.push({
      label: 'Weight (kg)',
      data: weights,
      borderColor: PALETTE.accent,
      backgroundColor: PALETTE.accent + '22',
      tension: 0.3,
      fill: false,
      pointRadius: 3,
      borderWidth: 2,
      yAxisID: 'yWeight',
      spanGaps: true,
    });
  }
  if (withSleep.length) {
    datasets.push({
      label: 'Sleep score',
      data: sleeps,
      borderColor: PALETTE.green,
      backgroundColor: PALETTE.green + '22',
      tension: 0.3,
      fill: false,
      pointRadius: 3,
      borderWidth: 2,
      yAxisID: 'ySleep',
      spanGaps: true,
    });
  }

  const scales = {};
  if (withWeight.length) {
    scales.yWeight = {
      type: 'linear', position: 'left',
      ticks: { color: PALETTE.accent, callback: v => v + 'kg' },
      grid: { color: PALETTE.grid },
    };
  }
  if (withSleep.length) {
    scales.ySleep = {
      type: 'linear', position: 'right',
      min: 0, max: 100,
      ticks: { color: PALETTE.green, callback: v => v },
      grid: { display: false },
    };
  }
  scales.x = { grid: { display: false } };

  const chart = new Chart(canvas, {
    type: 'line',
    data: { labels: dayLabels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: datasets.length > 1, position: 'bottom', labels: { boxWidth: 12, padding: 10 } },
      },
      scales,
    },
  });
  _charts.push(chart);
}

function computeStreak() { return 0; } // placeholder — implement if needed
const esc = s => (s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;');
