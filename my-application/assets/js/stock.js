const STOCK_STORAGE_KEY = 'malintos.stock.v1';
const stockBody = document.getElementById('stock-table-body');
const addStockForm = document.getElementById('add-stock-form');
const stockSearch = document.getElementById('stock-search');
const stockStatus = document.getElementById('stock-status');
let stockItems = readStock();

function readStock() {
  try {
    const saved = JSON.parse(localStorage.getItem(STOCK_STORAGE_KEY) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveStock() {
  try {
    localStorage.setItem(STOCK_STORAGE_KEY, JSON.stringify(stockItems));
    return true;
  } catch {
    showStatus('Could not save stock in this browser.', 'error');
    return false;
  }
}

function showStatus(message, kind = 'success') {
  stockStatus.textContent = message;
  stockStatus.dataset.kind = kind;
  stockStatus.hidden = false;
}

function adjustStep(unit) {
  if (unit === 'kg' || unit === 'L') return 0.1;
  if (unit === 'g' || unit === 'ml') return 100;
  return 1;
}

function formatQuantity(quantity) {
  return Number.isInteger(quantity) ? String(quantity) : quantity.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

function makeCell(text, className = '') {
  const cell = document.createElement('td');
  cell.textContent = text;
  if (className) cell.className = className;
  return cell;
}

function renderStock() {
  const query = stockSearch.value.trim().toLocaleLowerCase();
  const visibleItems = stockItems.filter((item) => item.name.toLocaleLowerCase().includes(query));
  stockBody.replaceChildren();

  visibleItems.forEach((item) => {
    const row = document.createElement('tr');
    row.dataset.itemId = item.id;
    row.append(makeCell(item.name));
    row.append(makeCell(`${formatQuantity(item.quantity)} ${item.unit}`, 'quantity-cell'));
    row.append(makeCell(`${formatQuantity(item.threshold)} ${item.unit}`));

    const statusCell = document.createElement('td');
    const status = document.createElement('span');
    const isLow = item.quantity <= item.threshold;
    status.className = `stock-status${isLow ? ' low' : ''}`;
    status.textContent = isLow ? 'Low stock' : 'In stock';
    statusCell.append(status);
    row.append(statusCell);

    const adjustCell = document.createElement('td');
    const control = document.createElement('div');
    control.className = 'adjust-control';
    const decrease = document.createElement('button');
    decrease.className = 'adjust-button';
    decrease.type = 'button';
    decrease.dataset.adjust = '-1';
    decrease.setAttribute('aria-label', `Decrease ${item.name} stock`);
    decrease.textContent = '−';
    const increase = document.createElement('button');
    increase.className = 'adjust-button';
    increase.type = 'button';
    increase.dataset.adjust = '1';
    increase.setAttribute('aria-label', `Increase ${item.name} stock`);
    increase.textContent = '+';
    control.append(decrease, increase);
    adjustCell.append(control);
    row.append(adjustCell);

    const removeCell = document.createElement('td');
    const remove = document.createElement('button');
    remove.className = 'remove-button';
    remove.type = 'button';
    remove.dataset.removeItem = 'true';
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', `Remove ${item.name} from stock tracking`);
    removeCell.append(remove);
    row.append(removeCell);

    stockBody.append(row);
  });

  const lowCount = stockItems.filter((item) => item.quantity <= item.threshold).length;
  document.getElementById('tracked-count').textContent = stockItems.length;
  document.getElementById('low-stock-count').textContent = lowCount;
  document.getElementById('empty-stock').hidden = stockItems.length > 0;
  document.getElementById('no-stock-results').hidden = stockItems.length === 0 || visibleItems.length > 0;
}

addStockForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const formData = new FormData(addStockForm);
  const name = String(formData.get('name')).trim();
  const quantity = Number(formData.get('quantity'));
  const threshold = Number(formData.get('threshold'));
  const unit = String(formData.get('unit'));

  if (!name || !Number.isFinite(quantity) || quantity < 0 || !Number.isFinite(threshold) || threshold < 0) {
    showStatus('Enter an item name and valid non-negative quantities.', 'error');
    return;
  }
  if (stockItems.some((item) => item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
    showStatus('That stock item already exists. Adjust its quantity in the table.', 'error');
    return;
  }

  stockItems.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    name,
    quantity,
    unit,
    threshold,
  });
  if (!saveStock()) {
    stockItems.pop();
    return;
  }
  addStockForm.reset();
  document.getElementById('low-threshold').value = '5';
  stockSearch.value = '';
  renderStock();
  showStatus(`${name} added to stock.`);
});

stockBody.addEventListener('click', (event) => {
  const row = event.target.closest('tr[data-item-id]');
  if (!row) return;
  const index = stockItems.findIndex((item) => item.id === row.dataset.itemId);
  if (index < 0) return;

  if (event.target.closest('[data-remove-item]')) {
    if (!window.confirm(`Remove ${stockItems[index].name} from stock tracking?`)) return;
    const [removed] = stockItems.splice(index, 1);
    if (!saveStock()) stockItems.splice(index, 0, removed);
    else showStatus(`${removed.name} removed from stock tracking.`);
    renderStock();
    return;
  }

  const adjustButton = event.target.closest('[data-adjust]');
  if (!adjustButton) return;
  const item = stockItems[index];
  const change = Number(adjustButton.dataset.adjust) * adjustStep(item.unit);
  const nextQuantity = Math.max(0, Math.round((item.quantity + change) * 100) / 100);
  if (nextQuantity === item.quantity) return;
  const previousQuantity = item.quantity;
  item.quantity = nextQuantity;
  if (!saveStock()) item.quantity = previousQuantity;
  else showStatus(`${item.name} stock updated.`);
  renderStock();
});

stockSearch.addEventListener('input', renderStock);

const query = new URLSearchParams(window.location.search);
const employees = {
  'employee-1': 'Employee 1',
  'employee-2': 'Employee 2',
  'employee-3': 'Employee 3',
  'employee-4': 'Employee 4',
};
document.getElementById('stock-user').textContent = query.get('role') === 'admin'
  ? 'Administrator'
  : employees[query.get('profile')] || 'Employee';
document.getElementById('back-to-dashboard').href = `dashboard.html${window.location.search}`;

renderStock();
