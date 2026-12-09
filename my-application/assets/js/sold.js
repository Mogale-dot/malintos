const SALES_STORAGE_KEY = 'malintos.sales.v1';
const COSTS_STORAGE_KEY = 'malintos.productCosts.v1';
const salesBody = document.getElementById('sold-items-body');
const costList = document.getElementById('cost-list');
const reportStatus = document.getElementById('report-status');

function readJson(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatMoney(cents) {
  return `R${(cents / 100).toFixed(2)}`;
}

const savedSales = readJson(SALES_STORAGE_KEY, []);
const sales = Array.isArray(savedSales) ? savedSales : [];
const savedCosts = readJson(COSTS_STORAGE_KEY, {});
const productCosts = savedCosts && typeof savedCosts === 'object' && !Array.isArray(savedCosts)
  ? savedCosts
  : {};

const today = localDateKey();
const yesterdayDate = new Date();
yesterdayDate.setDate(yesterdayDate.getDate() - 1);
const yesterday = localDateKey(yesterdayDate);

document.getElementById('back-to-dashboard').href = `dashboard.html${window.location.search}`;
document.getElementById('report-date').textContent = new Date().toLocaleDateString(undefined, {
  weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
});
document.getElementById('yesterday-date').textContent = yesterdayDate.toLocaleDateString(undefined, {
  month: 'short', day: 'numeric',
});

function saleDate(sale) {
  return sale.businessDate || localDateKey(new Date(sale.createdAt));
}

function salesForDay(day) {
  return sales.filter((sale) => saleDate(sale) === day);
}

function summarizeDay(daySales) {
  let revenueCents = 0;
  let profitCents = 0;
  let completeCosts = true;
  let itemCount = 0;

  daySales.forEach((sale) => {
    (sale.items || []).forEach((item) => {
      const lineRevenue = item.unitPriceCents * item.quantity;
      revenueCents += lineRevenue;
      itemCount += item.quantity;
      if (!Number.isInteger(item.unitCostCents)) {
        completeCosts = false;
      } else {
        profitCents += (item.unitPriceCents - item.unitCostCents) * item.quantity;
      }
    });
  });

  return { revenueCents, profitCents, completeCosts, itemCount };
}

function profitLabel(summary) {
  if (!summary.itemCount) return formatMoney(0);
  return summary.completeCosts ? formatMoney(summary.profitCents) : 'Add item costs';
}

function renderSummary() {
  const todaySales = salesForDay(today);
  const yesterdaySales = salesForDay(yesterday);
  const todaySummary = summarizeDay(todaySales);
  const yesterdaySummary = summarizeDay(yesterdaySales);

  document.getElementById('today-revenue').textContent = formatMoney(todaySummary.revenueCents);
  document.getElementById('today-sale-count').textContent = `${todaySales.length} completed ${todaySales.length === 1 ? 'sale' : 'sales'}`;
  document.getElementById('items-summary').textContent = `${todaySummary.itemCount} ${todaySummary.itemCount === 1 ? 'item' : 'items'} sold`;
  document.getElementById('today-profit').textContent = profitLabel(todaySummary);
  document.getElementById('yesterday-profit').textContent = profitLabel(yesterdaySummary);

  const profitChange = document.getElementById('profit-change');
  if (todaySummary.completeCosts && yesterdaySummary.completeCosts) {
    const difference = todaySummary.profitCents - yesterdaySummary.profitCents;
    const prefix = difference > 0 ? '+' : difference < 0 ? '-' : '';
    profitChange.textContent = `${prefix}${formatMoney(Math.abs(difference))}`;
    profitChange.classList.toggle('negative', difference < 0);
  } else {
    profitChange.textContent = 'Add item costs';
    profitChange.classList.remove('negative');
  }
}

function appendCell(row, text, className = '') {
  const cell = document.createElement('td');
  cell.textContent = text;
  if (className) cell.className = className;
  row.append(cell);
}

function renderSalesTable() {
  salesBody.replaceChildren();
  const todaySales = salesForDay(today);
  const lines = todaySales.flatMap((sale) => (sale.items || []).map((item) => ({ sale, item })))
    .sort((a, b) => new Date(b.sale.createdAt) - new Date(a.sale.createdAt));

  if (lines.length === 0) {
    const row = document.createElement('tr');
    row.className = 'empty-row';
    const cell = document.createElement('td');
    cell.colSpan = 7;
    cell.textContent = 'No sales recorded today. Completed checkouts will appear here.';
    row.append(cell);
    salesBody.append(row);
    return;
  }

  lines.forEach(({ sale, item }) => {
    const row = document.createElement('tr');
    const time = new Date(sale.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const revenue = item.unitPriceCents * item.quantity;
    appendCell(row, time);
    appendCell(row, item.description);
    appendCell(row, sale.employee || 'Employee');
    appendCell(row, String(item.quantity));
    appendCell(row, formatMoney(item.unitPriceCents), 'money');
    appendCell(row, formatMoney(revenue), 'money');
    if (Number.isInteger(item.unitCostCents)) {
      appendCell(row, formatMoney((item.unitPriceCents - item.unitCostCents) * item.quantity), 'profit');
    } else {
      appendCell(row, 'Set item cost', 'missing-cost');
    }
    salesBody.append(row);
  });
}

function renderCostForm() {
  costList.replaceChildren();
  const products = new Map();
  sales.forEach((sale) => {
    (sale.items || []).forEach((item) => {
      if (!products.has(item.productId)) products.set(item.productId, item.description);
    });
  });

  if (!products.size) {
    const empty = document.createElement('p');
    empty.className = 'cost-empty';
    empty.textContent = 'Products will appear here after the first sale.';
    costList.append(empty);
    return;
  }

  products.forEach((description, productId) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'cost-row';
    const label = document.createElement('label');
    const input = document.createElement('input');
    const inputId = `cost-${productId.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
    label.htmlFor = inputId;
    label.textContent = description;
    input.id = inputId;
    input.name = 'unit-cost';
    input.type = 'number';
    input.min = '0';
    input.step = '0.01';
    input.inputMode = 'decimal';
    input.placeholder = 'Unit cost (R)';
    input.dataset.productId = productId;
    if (Number.isInteger(productCosts[productId])) input.value = (productCosts[productId] / 100).toFixed(2);
    wrapper.append(label, input);
    costList.append(wrapper);
  });
}

document.getElementById('cost-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const inputs = [...costList.querySelectorAll('input[name="unit-cost"]')];
  const updatedCosts = { ...productCosts };

  for (const input of inputs) {
    if (input.value.trim() === '') continue;
    const amount = Number(input.value);
    if (!Number.isFinite(amount) || amount < 0) {
      reportStatus.textContent = 'Enter a valid zero or positive cost for each item.';
      reportStatus.hidden = false;
      input.focus();
      return;
    }
    updatedCosts[input.dataset.productId] = Math.round(amount * 100);
  }

  sales.forEach((sale) => {
    (sale.items || []).forEach((item) => {
      if (!Number.isInteger(item.unitCostCents) && Number.isInteger(updatedCosts[item.productId])) {
        item.unitCostCents = updatedCosts[item.productId];
      }
    });
  });

  try {
    localStorage.setItem(COSTS_STORAGE_KEY, JSON.stringify(updatedCosts));
    localStorage.setItem(SALES_STORAGE_KEY, JSON.stringify(sales));
    reportStatus.textContent = 'Item costs saved. Profit reports have been updated.';
    reportStatus.hidden = false;
    renderSummary();
    renderSalesTable();
  } catch {
    reportStatus.textContent = 'Could not save item costs in browser storage.';
    reportStatus.hidden = false;
  }
});

renderSummary();
renderSalesTable();
renderCostForm();
