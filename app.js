// Minimal JS skeleton to manage expenses (no frameworks)
const form = document.getElementById('expense-form');
const listEl = document.getElementById('expense-list');
const totalExpensesEl = document.getElementById('total-expenses');
const thisMonthEl = document.getElementById('this-month');
const transactionsEl = document.getElementById('transactions-count');
const searchInput = document.getElementById('search-input');
const filterCategory = document.getElementById('filter-category');
const dateFrom = document.getElementById('date-from');
const dateTo = document.getElementById('date-to');
const chartCanvas = document.getElementById('category-chart');
const chartLegend = document.getElementById('chart-legend');

let expenses = [];

const CATEGORY_COLORS = {
  Food: '#ef4444',
  Transport: '#2563eb',
  Shopping: '#8b5cf6',
  Health: '#ec4899',
  Entertainment: '#f59e0b',
  Other: '#10b981'
};

function formatCurrency(v){
  return Number(v).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
}

function render(){
  listEl.innerHTML = '';

  // compute summaries from full list
  let total = 0;
  let thisMonthTotal = 0;
  const now = new Date();
  expenses.forEach(e => {
    total += Number(e.amount);
    const d = new Date(e.date);
    if(d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()){
      thisMonthTotal += Number(e.amount);
    }
  });

  // get filtered list for display
  const filtered = getFilteredExpenses();

  if(filtered.length === 0){
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.innerHTML = `<div>No expenses yet. Add your first one!</div>`;
    listEl.appendChild(empty);
  } else {
    filtered.forEach((e) => {
      const li = document.createElement('li');
      li.className = 'expense-item enter';
      const catClass = `badge--${e.category.toLowerCase().replace(/\s+/g,'')}`;
      li.innerHTML = `
      <div class="expense-left">
        <span class="badge ${catClass}">${e.category}</span>
        <div>
          <div class="expense-title">${e.description}</div>
          <div class="expense-meta">${e.date}</div>
        </div>
      </div>
      <div class="expense-right">
        <div class="expense-amount">${formatCurrency(e.amount)}</div>
        <button class="delete-btn" data-id="${e.id}" aria-label="Delete">✕</button>
      </div>
    `;
      listEl.appendChild(li);

      // trigger enter animation
      requestAnimationFrame(() => {
        li.classList.add('enter-active');
        // cleanup classes after animation
        setTimeout(() => li.classList.remove('enter', 'enter-active'), 300);
      });
    });
  }

  // update summary cards (based on full data)
  if(totalExpensesEl) totalExpensesEl.textContent = formatCurrency(total);
  if(thisMonthEl) thisMonthEl.textContent = formatCurrency(thisMonthTotal);
  if(transactionsEl) transactionsEl.textContent = String(expenses.length);

  // redraw chart
  drawChart();
}

function getFilteredExpenses(){
  const q = searchInput ? searchInput.value.trim().toLowerCase() : '';
  const cat = filterCategory ? filterCategory.value : 'All';
  const from = dateFrom && dateFrom.value ? new Date(dateFrom.value) : null;
  const to = dateTo && dateTo.value ? new Date(dateTo.value) : null;

  return expenses.filter(e => {
    if(q && !e.description.toLowerCase().includes(q)) return false;
    if(cat && cat !== 'All' && e.category !== cat) return false;
    if(from){
      const d = new Date(e.date);
      if(d < from) return false;
    }
    if(to){
      const d = new Date(e.date);
      if(d > to) return false;
    }
    return true;
  });
}

form.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const description = document.getElementById('description').value.trim();
  const amount = document.getElementById('amount').value;
  const date = document.getElementById('date').value;
  const category = document.getElementById('category').value;
  if(!description || !amount || !date) return;
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2,8);
  expenses.unshift({id, description, amount, date, category});
  form.reset();
  render();
});

// animated delete: animate DOM element first, then remove from data and re-render
listEl.addEventListener('click', (ev) => {
  const btn = ev.target.closest('button');
  if(!btn) return;
  const id = btn.dataset.id;
  if(!id) return;
  const li = btn.closest('li');
  if(!li) return;
  // if already removing, ignore
  if(li.classList.contains('removing')) return;
  li.classList.add('removing');
  let removed = false;
  const cleanup = () => {
    if(removed) return;
    removed = true;
    const idx = expenses.findIndex(e => e.id === id);
    if(idx !== -1) expenses.splice(idx, 1);
    render();
  };
  li.addEventListener('transitionend', cleanup, {once:true});
  // fallback
  setTimeout(cleanup, 350);
});

// initial render
render();

// filter handlers (real-time)
if(searchInput) searchInput.addEventListener('input', render);
if(filterCategory) filterCategory.addEventListener('change', render);
if(dateFrom) dateFrom.addEventListener('change', render);
if(dateTo) dateTo.addEventListener('change', render);

/* Chart drawing (Canvas API) */
function getCategoryTotals(){
  const totals = {};
  expenses.forEach(e => {
    totals[e.category] = (totals[e.category] || 0) + Number(e.amount);
  });
  return totals;
}

function resizeCanvasToDisplaySize(canvas){
  const ratio = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight || 180;
  if(canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)){
    canvas.width = Math.floor(w * ratio);
    canvas.height = Math.floor(h * ratio);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    return true;
  }
  return false;
}

function drawChart(){
  if(!chartCanvas) return;
  const ctx = chartCanvas.getContext('2d');
  resizeCanvasToDisplaySize(chartCanvas);
  // clear
  ctx.clearRect(0,0,chartCanvas.width, chartCanvas.height);

  const totals = getCategoryTotals();
  const entries = Object.entries(totals).filter(([,v]) => v>0);
  if(entries.length === 0){
    // draw placeholder
    ctx.fillStyle = '#f3f4f6';
    ctx.fillRect(0,0,chartCanvas.width, chartCanvas.height);
    chartLegend.innerHTML = '';
    return;
  }

  const w = chartCanvas.clientWidth;
  const h = chartCanvas.clientHeight || 180;
  const cx = w / 2;
  const cy = h / 2;
  const radius = Math.min(cx, cy) - 10;
  const total = entries.reduce((s,[,v]) => s+v, 0);

  let start = -Math.PI/2;
  entries.forEach(([cat, val]) => {
    const slice = (val / total) * Math.PI * 2;
    const color = CATEGORY_COLORS[cat] || '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, start, start + slice);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    start += slice;
  });

  // inner circle to make donut
  ctx.beginPath();
  ctx.fillStyle = '#fff';
  ctx.arc(cx, cy, radius * 0.55, 0, Math.PI*2);
  ctx.fill();

  // legend
  if(chartLegend){
    chartLegend.innerHTML = '';
    entries.forEach(([cat, val]) => {
      const item = document.createElement('div');
      item.className = 'legend-item';
      const swatch = document.createElement('span');
      swatch.className = 'legend-swatch';
      swatch.style.background = CATEGORY_COLORS[cat] || '#94a3b8';
      const label = document.createElement('span');
      label.textContent = `${cat} — ${formatCurrency(val)}`;
      item.appendChild(swatch);
      item.appendChild(label);
      chartLegend.appendChild(item);
    });
  }
}

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(drawChart, 150);
});
