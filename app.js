/* =====================================================
   CampusCash – Finance Tracker for College Students
   app.js – All application logic
===================================================== */

'use strict';

// ─────────────────────────────────────────────
// DATA & CATEGORIES
// ─────────────────────────────────────────────
const EXPENSE_CATEGORIES = [
  { id: 'food',       label: 'Food & Dining',     emoji: '🍕' },
  { id: 'rent',       label: 'Rent & Housing',    emoji: '🏠' },
  { id: 'transport',  label: 'Transport',         emoji: '🚌' },
  { id: 'grocery',    label: 'Groceries',         emoji: '🛒' },
  { id: 'education',  label: 'Education',         emoji: '📚' },
  { id: 'health',     label: 'Health',            emoji: '🏥' },
  { id: 'entertain',  label: 'Entertainment',     emoji: '🎬' },
  { id: 'clothing',   label: 'Clothing',          emoji: '👕' },
  { id: 'tech',       label: 'Tech & Gadgets',    emoji: '💻' },
  { id: 'subscript',  label: 'Subscriptions',     emoji: '📺' },
  { id: 'personal',   label: 'Personal Care',     emoji: '🧴' },
  { id: 'social',     label: 'Social & Going Out',emoji: '🎉' },
  { id: 'other',      label: 'Other',             emoji: '📦' },
];

const INCOME_CATEGORIES = [
  { id: 'job',        label: 'Part-time Job',     emoji: '💼' },
  { id: 'allowance',  label: 'Allowance/Parents', emoji: '👨‍👩‍👧' },
  { id: 'scholarship',label: 'Scholarship',       emoji: '🎓' },
  { id: 'freelance',  label: 'Freelance',         emoji: '🖥️' },
  { id: 'gift',       label: 'Gift/Bonus',        emoji: '🎁' },
  { id: 'investment', label: 'Investment',        emoji: '📈' },
  { id: 'inc_other',  label: 'Other Income',      emoji: '💵' },
];

function getAllCategories() {
  return [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
}

function getCategoryInfo(id) {
  return getAllCategories().find(c => c.id === id) || { label: id, emoji: '📦' };
}

// ─────────────────────────────────────────────
// STATE
// ─────────────────────────────────────────────
let state = {
  transactions: [],
  budgets: {},       // { categoryId: amount }
  goals: [],
  currentPage: 'dashboard',
  currentYear: new Date().getFullYear(),
  currentMonth: new Date().getMonth(), // 0-indexed
  selectedType: 'expense',
  filterType: 'all',
  filterCategory: 'all',
  searchQuery: '',
};

// Charts instances
let mainChartInstance = null;
let trendChartInstance = null;
let categoryChartInstance = null;
let incomeExpenseChartInstance = null;
let currentChartMode = 'doughnut';

// ─────────────────────────────────────────────
// PERSISTENCE
// ─────────────────────────────────────────────
function saveState() {
  localStorage.setItem('campusCash_transactions', JSON.stringify(state.transactions));
  localStorage.setItem('campusCash_budgets', JSON.stringify(state.budgets));
  localStorage.setItem('campusCash_goals', JSON.stringify(state.goals));
}

function loadState() {
  const tx = localStorage.getItem('campusCash_transactions');
  const bud = localStorage.getItem('campusCash_budgets');
  const goals = localStorage.getItem('campusCash_goals');
  if (tx) state.transactions = JSON.parse(tx);
  if (bud) state.budgets = JSON.parse(bud);
  if (goals) state.goals = JSON.parse(goals);
}

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────
function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getCurrentMonthTransactions() {
  return state.transactions.filter(tx => {
    const d = new Date(tx.date + 'T00:00:00');
    return d.getFullYear() === state.currentYear && d.getMonth() === state.currentMonth;
  });
}

function getMonthIncome(txList) {
  return txList.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
}

function getMonthExpenses(txList) {
  return txList.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
}

function showToast(msg, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast ${type} show`;
  setTimeout(() => toast.classList.remove('show'), 3000);
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

const MONTH_NAMES = ['January','February','March','April','May','June',
  'July','August','September','October','November','December'];

// ─────────────────────────────────────────────
// NAVIGATION
// ─────────────────────────────────────────────
function navigateTo(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const pageEl = document.getElementById(`page-${page}`);
  const navEl = document.getElementById(`nav-${page}`);
  if (pageEl) pageEl.classList.add('active');
  if (navEl) navEl.classList.add('active');

  state.currentPage = page;
  const titles = { dashboard: 'Dashboard', transactions: 'Transactions', budget: 'Budget', savings: 'Savings Goals', analytics: 'Analytics' };
  document.getElementById('pageTitle').textContent = titles[page] || page;

  closeMobileSidebar();
  renderCurrentPage();
}

// ─────────────────────────────────────────────
// RENDER ROUTER
// ─────────────────────────────────────────────
function renderCurrentPage() {
  switch(state.currentPage) {
    case 'dashboard': renderDashboard(); break;
    case 'transactions': renderTransactions(); break;
    case 'budget': renderBudgetPage(); break;
    case 'savings': renderSavingsPage(); break;
    case 'analytics': renderAnalyticsPage(); break;
  }
}

// ─────────────────────────────────────────────
// MONTH SELECTOR
// ─────────────────────────────────────────────
function updateMonthLabel() {
  document.getElementById('monthLabel').textContent =
    `${MONTH_NAMES[state.currentMonth]} ${state.currentYear}`;
}

// ─────────────────────────────────────────────
// DASHBOARD
// ─────────────────────────────────────────────
function renderDashboard() {
  const txList = getCurrentMonthTransactions();
  const income = getMonthIncome(txList);
  const expenses = getMonthExpenses(txList);
  const balance = income - expenses;
  const savingsRate = income > 0 ? Math.round((balance / income) * 100) : 0;

  // Stats
  animateValue('totalIncome', income);
  animateValue('totalExpenses', expenses);
  animateValue('netBalance', balance);
  document.getElementById('savingsRate').textContent = `${Math.max(0, savingsRate)}%`;

  // Color net balance
  const balanceEl = document.getElementById('netBalance');
  balanceEl.style.color = balance >= 0 ? 'var(--income)' : 'var(--expense)';

  renderMainChart(txList);
  renderRecentTransactions(txList);
  renderBudgetBars(txList);
}

let animTimers = {};
function animateValue(elId, target) {
  const el = document.getElementById(elId);
  if (!el) return;
  clearInterval(animTimers[elId]);
  let start = 0;
  const duration = 600;
  const startTime = performance.now();
  animTimers[elId] = setInterval(() => {
    const elapsed = performance.now() - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const ease = 1 - Math.pow(1 - progress, 3);
    const val = start + (target - start) * ease;
    el.textContent = formatCurrency(val);
    if (progress === 1) clearInterval(animTimers[elId]);
  }, 16);
}

// ─────────────────────────────────────────────
// CHARTS
// ─────────────────────────────────────────────
const CHART_COLORS = [
  '#8b5cf6','#06b6d4','#10b981','#f59e0b','#f43f5e',
  '#a78bfa','#22d3ee','#34d399','#fbbf24','#fb7185',
  '#c084fc','#67e8f9','#6ee7b7','#fde68a','#fda4af',
];

function getChartDefaults() {
  return {
    plugins: {
      legend: {
        labels: {
          color: '#94a3b8',
          font: { family: 'Inter', size: 12 },
          boxWidth: 12,
          borderRadius: 4,
        }
      },
      tooltip: {
        backgroundColor: '#1a1d2e',
        borderColor: 'rgba(255,255,255,0.1)',
        borderWidth: 1,
        titleColor: '#f1f5f9',
        bodyColor: '#94a3b8',
        padding: 12,
        cornerRadius: 10,
        callbacks: {
          label: function(ctx) {
            return ` ${formatCurrency(ctx.raw)}`;
          }
        }
      }
    }
  };
}

function renderMainChart(txList) {
  const canvas = document.getElementById('mainChart');
  const emptyEl = document.getElementById('chartEmpty');

  if (mainChartInstance) { mainChartInstance.destroy(); mainChartInstance = null; }

  const expenses = txList.filter(t => t.type === 'expense');
  if (expenses.length === 0 && currentChartMode === 'doughnut') {
    emptyEl.classList.remove('hidden');
    return;
  }
  emptyEl.classList.add('hidden');

  if (currentChartMode === 'doughnut') {
    // Group by category
    const byCategory = {};
    expenses.forEach(t => {
      byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
    });
    const labels = Object.keys(byCategory).map(id => {
      const c = getCategoryInfo(id);
      return `${c.emoji} ${c.label}`;
    });
    const data = Object.values(byCategory);

    mainChartInstance = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: CHART_COLORS,
          borderColor: '#131626',
          borderWidth: 3,
          hoverOffset: 8,
        }]
      },
      options: {
        cutout: '65%',
        responsive: true,
        maintainAspectRatio: false,
        ...getChartDefaults(),
        plugins: {
          ...getChartDefaults().plugins,
          legend: { ...getChartDefaults().plugins.legend, position: 'right' }
        }
      }
    });
  } else {
    // Weekly bar chart — last 7 days
    const dayLabels = [];
    const dayData = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      dayLabels.push(label);
      const total = state.transactions
        .filter(t => t.type === 'expense' && t.date === key)
        .reduce((s, t) => s + t.amount, 0);
      dayData.push(total);
    }

    if (dayData.every(v => v === 0)) {
      emptyEl.classList.remove('hidden');
      return;
    }

    mainChartInstance = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: dayLabels,
        datasets: [{
          label: 'Daily Spending',
          data: dayData,
          backgroundColor: CHART_COLORS[0] + '99',
          borderColor: CHART_COLORS[0],
          borderWidth: 2,
          borderRadius: 8,
          borderSkipped: false,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        ...getChartDefaults(),
        scales: {
          x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#94a3b8' } },
          y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#94a3b8', callback: v => '$' + v } },
        }
      }
    });
  }
}

function renderRecentTransactions(txList) {
  const el = document.getElementById('recentTransactions');
  const sorted = [...txList].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const recent = sorted.slice(0, 6);

  if (recent.length === 0) {
    el.innerHTML = `<li class="empty-state"><span>📭</span><p>No transactions yet</p></li>`;
    return;
  }
  el.innerHTML = recent.map(tx => buildTransactionHTML(tx, false)).join('');
}

function buildTransactionHTML(tx, showDelete = true) {
  const cat = getCategoryInfo(tx.category);
  const isIncome = tx.type === 'income';
  return `
    <li class="transaction-item" id="tx-${tx.id}">
      <div class="tx-icon ${isIncome ? 'tx-income' : 'tx-expense'}">${cat.emoji}</div>
      <div class="tx-info">
        <div class="tx-desc">${escHtml(tx.description)}</div>
        <div class="tx-meta">${cat.label} · ${formatDate(tx.date)}</div>
      </div>
      <span class="tx-amount ${isIncome ? 'income' : 'expense'}">
        ${isIncome ? '+' : '-'}${formatCurrency(tx.amount)}
      </span>
      ${showDelete ? `<button class="tx-delete" data-id="${tx.id}" aria-label="Delete transaction">✕</button>` : ''}
    </li>
  `;
}

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function renderBudgetBars(txList) {
  const el = document.getElementById('budgetBars');
  const budgets = state.budgets;
  const keys = Object.keys(budgets);

  if (keys.length === 0) {
    el.innerHTML = `<div class="empty-state"><span>🎯</span><p>No budgets set. <a href="#" data-page="budget">Create one!</a></p></div>`;
    return;
  }

  el.innerHTML = keys.map(catId => {
    const limit = budgets[catId];
    const spent = txList.filter(t => t.type === 'expense' && t.category === catId).reduce((s, t) => s + t.amount, 0);
    const pct = Math.min((spent / limit) * 100, 100);
    const fillClass = pct >= 90 ? 'danger' : pct >= 70 ? 'warning' : 'safe';
    const cat = getCategoryInfo(catId);
    return `
      <div class="budget-bar-item">
        <div class="budget-bar-header">
          <span class="budget-bar-label">${cat.emoji} ${cat.label}</span>
          <span class="budget-bar-amounts">${formatCurrency(spent)} / ${formatCurrency(limit)}</span>
        </div>
        <div class="budget-track">
          <div class="budget-fill ${fillClass}" style="width:${pct}%"></div>
        </div>
      </div>
    `;
  }).join('');
}

// ─────────────────────────────────────────────
// TRANSACTIONS PAGE
// ─────────────────────────────────────────────
function renderTransactions() {
  populateCategoryFilter();
  let list = getCurrentMonthTransactions();

  if (state.filterType !== 'all') list = list.filter(t => t.type === state.filterType);
  if (state.filterCategory !== 'all') list = list.filter(t => t.category === state.filterCategory);
  if (state.searchQuery) {
    const q = state.searchQuery.toLowerCase();
    list = list.filter(t => t.description.toLowerCase().includes(q) || getCategoryInfo(t.category).label.toLowerCase().includes(q));
  }

  list.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

  const el = document.getElementById('allTransactions');
  if (list.length === 0) {
    el.innerHTML = `<li class="empty-state"><span>📭</span><p>No transactions match your filters</p></li>`;
    return;
  }
  el.innerHTML = list.map(tx => buildTransactionHTML(tx, true)).join('');
}

function populateCategoryFilter() {
  const sel = document.getElementById('filterCategory');
  const current = sel.value;
  sel.innerHTML = `<option value="all">All Categories</option>` +
    [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].map(c =>
      `<option value="${c.id}">${c.emoji} ${c.label}</option>`
    ).join('');
  sel.value = current;
}

function exportCSV() {
  const txList = getCurrentMonthTransactions();
  if (txList.length === 0) { showToast('No transactions to export', 'info'); return; }

  const rows = [['Date','Type','Description','Category','Amount','Note']];
  txList.forEach(tx => {
    const cat = getCategoryInfo(tx.category);
    rows.push([tx.date, tx.type, tx.description, cat.label, tx.amount.toFixed(2), tx.note || '']);
  });

  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `campuscash_${MONTH_NAMES[state.currentMonth]}_${state.currentYear}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('CSV exported!', 'success');
}

// ─────────────────────────────────────────────
// BUDGET PAGE
// ─────────────────────────────────────────────
function renderBudgetPage() {
  const grid = document.getElementById('budgetGrid');
  const keys = Object.keys(state.budgets);
  const txList = getCurrentMonthTransactions();

  if (keys.length === 0) {
    grid.innerHTML = `<div class="empty-state card"><span>🎯</span><p>Set spending limits for each category to stay on track.</p></div>`;
    return;
  }

  grid.innerHTML = keys.map(catId => {
    const limit = state.budgets[catId];
    const spent = txList.filter(t => t.type === 'expense' && t.category === catId).reduce((s, t) => s + t.amount, 0);
    const remaining = limit - spent;
    const pct = Math.min((spent / limit) * 100, 100);
    const fillClass = pct >= 90 ? 'danger' : pct >= 70 ? 'warning' : 'safe';
    const statusClass = pct >= 90 ? 'status-danger' : pct >= 70 ? 'status-warning' : 'status-safe';
    const statusLabel = pct >= 90 ? '⚠️ Over Budget' : pct >= 70 ? '🟡 Watch Out' : '✅ On Track';
    const cat = getCategoryInfo(catId);
    return `
      <div class="budget-card">
        <div class="budget-card-header">
          <div class="budget-card-title">${cat.emoji} ${cat.label}</div>
          <div style="display:flex;gap:6px;align-items:center;">
            <span class="budget-card-status ${statusClass}">${statusLabel}</span>
            <button class="delete-btn" data-budget="${catId}" aria-label="Delete budget">🗑</button>
          </div>
        </div>
        <div class="budget-card-spent">${formatCurrency(spent)}</div>
        <div style="font-size:0.78rem;color:var(--text-secondary);margin-bottom:10px;">spent of ${formatCurrency(limit)} budget</div>
        <div class="budget-track">
          <div class="budget-fill ${fillClass}" style="width:${pct.toFixed(1)}%"></div>
        </div>
        <div class="budget-card-amounts">
          <span>${pct.toFixed(0)}% used</span>
          <span>${remaining >= 0 ? formatCurrency(remaining) + ' left' : formatCurrency(-remaining) + ' over'}</span>
        </div>
      </div>
    `;
  }).join('');
}

// ─────────────────────────────────────────────
// SAVINGS PAGE
// ─────────────────────────────────────────────
function renderSavingsPage() {
  const grid = document.getElementById('savingsGrid');
  if (state.goals.length === 0) {
    grid.innerHTML = `<div class="empty-state card"><span>🐖</span><p>Set savings goals for things you're working towards.</p></div>`;
    return;
  }

  grid.innerHTML = state.goals.map(goal => {
    const pct = Math.min((goal.current / goal.target) * 100, 100);
    const deadlineStr = goal.deadline
      ? `🗓 Target: ${formatDate(goal.deadline)}`
      : 'No deadline set';

    let daysStr = '';
    if (goal.deadline) {
      const diff = Math.ceil((new Date(goal.deadline) - new Date()) / 86400000);
      if (diff > 0) daysStr = ` · ${diff} days left`;
      else daysStr = ' · Past deadline';
    }

    return `
      <div class="goal-card">
        <div class="goal-header">
          <div class="goal-icon">${goal.emoji}</div>
          <div class="goal-actions">
            <button class="delete-btn" data-goal="${goal.id}" aria-label="Delete goal">🗑</button>
          </div>
        </div>
        <div class="goal-name">${escHtml(goal.name)}</div>
        <div class="goal-deadline">${deadlineStr}${daysStr}</div>
        <div class="goal-amounts">
          <span class="goal-current">${formatCurrency(goal.current)}</span>
          <span class="goal-target">of ${formatCurrency(goal.target)}</span>
        </div>
        <div class="goal-bar-track">
          <div class="goal-bar-fill" style="width:${pct.toFixed(1)}%"></div>
        </div>
        <div class="goal-pct">${pct.toFixed(0)}% complete</div>
        <button class="goal-add-funds" data-goal-id="${goal.id}">+ Add Funds</button>
      </div>
    `;
  }).join('');
}

// ─────────────────────────────────────────────
// ANALYTICS PAGE
// ─────────────────────────────────────────────
function renderAnalyticsPage() {
  renderTrendChart();
  renderCategoryChart();
  renderIncomeExpenseChart();
}

function renderTrendChart() {
  const canvas = document.getElementById('trendChart');
  if (trendChartInstance) { trendChartInstance.destroy(); trendChartInstance = null; }

  // Last 6 months
  const labels = [];
  const incData = [];
  const expData = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(state.currentYear, state.currentMonth - i, 1);
    labels.push(MONTH_NAMES[d.getMonth()].slice(0,3) + ' ' + d.getFullYear());
    const txs = state.transactions.filter(t => {
      const td = new Date(t.date + 'T00:00:00');
      return td.getFullYear() === d.getFullYear() && td.getMonth() === d.getMonth();
    });
    incData.push(getMonthIncome(txs));
    expData.push(getMonthExpenses(txs));
  }

  trendChartInstance = new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Income',
          data: incData,
          borderColor: '#10b981',
          backgroundColor: 'rgba(16,185,129,0.1)',
          fill: true,
          tension: 0.4,
          pointBackgroundColor: '#10b981',
          pointRadius: 5,
        },
        {
          label: 'Expenses',
          data: expData,
          borderColor: '#f43f5e',
          backgroundColor: 'rgba(244,63,94,0.1)',
          fill: true,
          tension: 0.4,
          pointBackgroundColor: '#f43f5e',
          pointRadius: 5,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      ...getChartDefaults(),
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#94a3b8' } },
        y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#94a3b8', callback: v => '$'+v } },
      }
    }
  });
}

function renderCategoryChart() {
  const canvas = document.getElementById('categoryChart');
  if (categoryChartInstance) { categoryChartInstance.destroy(); categoryChartInstance = null; }

  const txList = getCurrentMonthTransactions().filter(t => t.type === 'expense');
  const byCategory = {};
  txList.forEach(t => { byCategory[t.category] = (byCategory[t.category] || 0) + t.amount; });

  const sorted = Object.entries(byCategory).sort((a,b) => b[1] - a[1]);
  const labels = sorted.map(([id]) => { const c = getCategoryInfo(id); return `${c.emoji} ${c.label}`; });
  const data = sorted.map(([,v]) => v);

  if (data.length === 0) {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#475569';
    ctx.font = '14px Inter';
    ctx.textAlign = 'center';
    ctx.fillText('No expense data for this month', canvas.width/2, canvas.height/2);
    return;
  }

  categoryChartInstance = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Spending',
        data,
        backgroundColor: CHART_COLORS.map(c => c + 'cc'),
        borderColor: CHART_COLORS,
        borderWidth: 2,
        borderRadius: 8,
        borderSkipped: false,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      ...getChartDefaults(),
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#94a3b8', callback: v => '$'+v } },
        y: { grid: { display: false }, ticks: { color: '#94a3b8', font: { size: 11 } } },
      }
    }
  });
}

function renderIncomeExpenseChart() {
  const canvas = document.getElementById('incomeExpenseChart');
  if (incomeExpenseChartInstance) { incomeExpenseChartInstance.destroy(); incomeExpenseChartInstance = null; }

  const labels = [];
  const incData = [];
  const expData = [];
  const savingsData = [];

  for (let i = 5; i >= 0; i--) {
    const d = new Date(state.currentYear, state.currentMonth - i, 1);
    labels.push(MONTH_NAMES[d.getMonth()].slice(0,3));
    const txs = state.transactions.filter(t => {
      const td = new Date(t.date + 'T00:00:00');
      return td.getFullYear() === d.getFullYear() && td.getMonth() === d.getMonth();
    });
    const inc = getMonthIncome(txs);
    const exp = getMonthExpenses(txs);
    incData.push(inc);
    expData.push(exp);
    savingsData.push(Math.max(0, inc - exp));
  }

  incomeExpenseChartInstance = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Income',
          data: incData,
          backgroundColor: 'rgba(16,185,129,0.8)',
          borderRadius: 6,
          borderSkipped: false,
        },
        {
          label: 'Expenses',
          data: expData,
          backgroundColor: 'rgba(244,63,94,0.8)',
          borderRadius: 6,
          borderSkipped: false,
        },
        {
          label: 'Savings',
          data: savingsData,
          backgroundColor: 'rgba(139,92,246,0.8)',
          borderRadius: 6,
          borderSkipped: false,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      ...getChartDefaults(),
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#94a3b8' } },
        y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#94a3b8', callback: v => '$'+v } },
      }
    }
  });
}

// ─────────────────────────────────────────────
// MODALS
// ─────────────────────────────────────────────
function openModal(id) {
  document.getElementById(id).classList.add('open');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

// ─────────────────────────────────────────────
// ADD TRANSACTION
// ─────────────────────────────────────────────
function openAddTransactionModal() {
  populateTransactionCategories(state.selectedType);
  // Set today's date
  document.getElementById('txDate').value = new Date().toISOString().slice(0, 10);
  document.getElementById('transactionForm').reset();
  document.getElementById('txDate').value = new Date().toISOString().slice(0, 10);
  // Set active tab
  document.querySelectorAll('.form-tab').forEach(t => t.classList.remove('active'));
  document.querySelector(`.form-tab[data-type="${state.selectedType}"]`).classList.add('active');
  populateTransactionCategories(state.selectedType);
  openModal('addTransactionModal');
}

function populateTransactionCategories(type) {
  const sel = document.getElementById('txCategory');
  const cats = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  sel.innerHTML = cats.map(c => `<option value="${c.id}">${c.emoji} ${c.label}</option>`).join('');
}

document.getElementById('transactionForm').addEventListener('submit', function(e) {
  e.preventDefault();
  const amount = parseFloat(document.getElementById('txAmount').value);
  const description = document.getElementById('txDescription').value.trim();
  const category = document.getElementById('txCategory').value;
  const date = document.getElementById('txDate').value;
  const note = document.getElementById('txNote').value.trim();

  if (!amount || !description || !category || !date) { showToast('Please fill all required fields', 'error'); return; }

  const tx = {
    id: uid(),
    type: state.selectedType,
    amount,
    description,
    category,
    date,
    note,
    createdAt: new Date().toISOString(),
  };

  state.transactions.unshift(tx);
  saveState();
  closeModal('addTransactionModal');
  showToast(`${state.selectedType === 'income' ? 'Income' : 'Expense'} added!`, 'success');
  renderCurrentPage();
  this.reset();
});

// ─────────────────────────────────────────────
// DELETE TRANSACTION
// ─────────────────────────────────────────────
document.addEventListener('click', function(e) {
  const delBtn = e.target.closest('[data-id]');
  if (delBtn && delBtn.classList.contains('tx-delete')) {
    const id = delBtn.dataset.id;
    state.transactions = state.transactions.filter(t => t.id !== id);
    saveState();
    renderCurrentPage();
    showToast('Transaction deleted', 'info');
  }

  // Delete budget
  const budBtn = e.target.closest('[data-budget]');
  if (budBtn && budBtn.classList.contains('delete-btn')) {
    const catId = budBtn.dataset.budget;
    delete state.budgets[catId];
    saveState();
    renderCurrentPage();
    showToast('Budget removed', 'info');
  }

  // Delete goal
  const goalBtn = e.target.closest('[data-goal]');
  if (goalBtn && goalBtn.classList.contains('delete-btn')) {
    const goalId = goalBtn.dataset.goal;
    state.goals = state.goals.filter(g => g.id !== goalId);
    saveState();
    renderCurrentPage();
    showToast('Goal removed', 'info');
  }

  // Add funds to goal
  const addFundsBtn = e.target.closest('[data-goal-id]');
  if (addFundsBtn && addFundsBtn.classList.contains('goal-add-funds')) {
    const goalId = addFundsBtn.dataset.goalId;
    const goal = state.goals.find(g => g.id === goalId);
    if (goal) {
      const remaining = goal.target - goal.current;
      const input = prompt(`Add funds to "${goal.name}"\nRemaining: ${formatCurrency(remaining)}\n\nAmount to add ($):`);
      const val = parseFloat(input);
      if (input !== null && !isNaN(val) && val > 0) {
        goal.current = Math.min(goal.target, goal.current + val);
        saveState();
        renderCurrentPage();
        showToast(`Added ${formatCurrency(val)} to ${goal.name}!`, 'success');
      }
    }
  }

  // Card links (navigate)
  const cardLink = e.target.closest('[data-page]');
  if (cardLink) {
    e.preventDefault();
    navigateTo(cardLink.dataset.page);
  }
});

// ─────────────────────────────────────────────
// ADD BUDGET
// ─────────────────────────────────────────────
function openAddBudgetModal() {
  const sel = document.getElementById('budgetCategory');
  sel.innerHTML = EXPENSE_CATEGORIES.map(c => `<option value="${c.id}">${c.emoji} ${c.label}</option>`).join('');
  document.getElementById('budgetForm').reset();
  openModal('addBudgetModal');
}

document.getElementById('budgetForm').addEventListener('submit', function(e) {
  e.preventDefault();
  const category = document.getElementById('budgetCategory').value;
  const amount = parseFloat(document.getElementById('budgetAmount').value);
  if (!category || !amount) return;
  state.budgets[category] = amount;
  saveState();
  closeModal('addBudgetModal');
  showToast('Budget set!', 'success');
  renderCurrentPage();
  this.reset();
});

// ─────────────────────────────────────────────
// ADD SAVINGS GOAL
// ─────────────────────────────────────────────
function openAddGoalModal() {
  document.getElementById('goalForm').reset();
  document.getElementById('goalEmoji').value = '🎯';
  document.querySelectorAll('.emoji-option').forEach(o => o.classList.remove('selected'));
  document.querySelector('.emoji-option[data-emoji="🎯"]').classList.add('selected');
  openModal('addGoalModal');
}

document.getElementById('goalForm').addEventListener('submit', function(e) {
  e.preventDefault();
  const name = document.getElementById('goalName').value.trim();
  const emoji = document.getElementById('goalEmoji').value;
  const target = parseFloat(document.getElementById('goalTarget').value);
  const current = parseFloat(document.getElementById('goalCurrent').value) || 0;
  const deadline = document.getElementById('goalDeadline').value;

  if (!name || !target) return;

  state.goals.push({ id: uid(), name, emoji, target, current, deadline });
  saveState();
  closeModal('addGoalModal');
  showToast('Savings goal created! 🎯', 'success');
  renderCurrentPage();
  this.reset();
});

// Emoji picker
document.getElementById('emojiPicker').addEventListener('click', function(e) {
  const opt = e.target.closest('.emoji-option');
  if (!opt) return;
  document.querySelectorAll('.emoji-option').forEach(o => o.classList.remove('selected'));
  opt.classList.add('selected');
  document.getElementById('goalEmoji').value = opt.dataset.emoji;
});

// ─────────────────────────────────────────────
// MOBILE SIDEBAR
// ─────────────────────────────────────────────
let backdropEl = null;

function openMobileSidebar() {
  document.getElementById('sidebar').classList.add('open');
  if (!backdropEl) {
    backdropEl = document.createElement('div');
    backdropEl.className = 'sidebar-backdrop';
    document.body.appendChild(backdropEl);
    backdropEl.addEventListener('click', closeMobileSidebar);
  }
  backdropEl.classList.add('show');
}

function closeMobileSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  if (backdropEl) backdropEl.classList.remove('show');
}

// ─────────────────────────────────────────────
// EVENT LISTENERS
// ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadState();
  updateMonthLabel();
  renderCurrentPage();

  // Navigation
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', e => {
      e.preventDefault();
      navigateTo(item.dataset.page);
    });
  });

  // Topbar buttons
  document.getElementById('openAddTransaction').addEventListener('click', openAddTransactionModal);
  document.getElementById('mobileMenuBtn').addEventListener('click', openMobileSidebar);

  // Month navigation
  document.getElementById('prevMonth').addEventListener('click', () => {
    state.currentMonth--;
    if (state.currentMonth < 0) { state.currentMonth = 11; state.currentYear--; }
    updateMonthLabel();
    renderCurrentPage();
  });
  document.getElementById('nextMonth').addEventListener('click', () => {
    state.currentMonth++;
    if (state.currentMonth > 11) { state.currentMonth = 0; state.currentYear++; }
    updateMonthLabel();
    renderCurrentPage();
  });

  // Transaction modal controls
  document.getElementById('closeAddTransaction').addEventListener('click', () => closeModal('addTransactionModal'));
  document.getElementById('cancelTransaction').addEventListener('click', () => closeModal('addTransactionModal'));

  // Transaction type tabs
  document.querySelectorAll('.form-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      state.selectedType = tab.dataset.type;
      document.querySelectorAll('.form-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      populateTransactionCategories(state.selectedType);
    });
  });

  // Budget modal controls
  document.getElementById('openAddBudget').addEventListener('click', openAddBudgetModal);
  document.getElementById('closeAddBudget').addEventListener('click', () => closeModal('addBudgetModal'));
  document.getElementById('cancelBudget').addEventListener('click', () => closeModal('addBudgetModal'));

  // Savings modal controls
  document.getElementById('openAddGoal').addEventListener('click', openAddGoalModal);
  document.getElementById('closeAddGoal').addEventListener('click', () => closeModal('addGoalModal'));
  document.getElementById('cancelGoal').addEventListener('click', () => closeModal('addGoalModal'));

  // Close modals on overlay click
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', e => {
      if (e.target === overlay) overlay.classList.remove('open');
    });
  });

  // Chart tabs
  document.getElementById('tabDoughnut').addEventListener('click', () => {
    currentChartMode = 'doughnut';
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    document.getElementById('tabDoughnut').classList.add('active');
    renderDashboard();
  });
  document.getElementById('tabBar').addEventListener('click', () => {
    currentChartMode = 'bar';
    document.querySelectorAll('.chart-tab').forEach(t => t.classList.remove('active'));
    document.getElementById('tabBar').classList.add('active');
    renderDashboard();
  });

  // Filters (transactions page)
  document.getElementById('filterType').addEventListener('change', e => {
    state.filterType = e.target.value; renderTransactions();
  });
  document.getElementById('filterCategory').addEventListener('change', e => {
    state.filterCategory = e.target.value; renderTransactions();
  });
  document.getElementById('searchTransactions').addEventListener('input', e => {
    state.searchQuery = e.target.value; renderTransactions();
  });

  // Export CSV
  document.getElementById('exportCSV').addEventListener('click', exportCSV);

  // Close modal on ESC
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
    }
  });
});
