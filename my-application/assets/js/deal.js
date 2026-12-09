const SALES_STORAGE_KEY = 'malintos.sales.v1';
const selectedDeals = new Map();
const orderList = document.getElementById('selected-deals');
const orderTotal = document.getElementById('checkout-total');
const orderStatus = document.getElementById('order-status');
const checkoutDialog = document.getElementById('checkout-dialog');
const checkoutItems = document.getElementById('checkout-items');
const dialogTotal = document.getElementById('dialog-total');
const query = new URLSearchParams(window.location.search);

const employeeNames = {
  'employee-1': 'Employee 1',
  'employee-2': 'Employee 2',
  'employee-3': 'Employee 3',
  'employee-4': 'Employee 4',
};
const signedInName = query.get('role') === 'admin'
  ? 'Administrator'
  : employeeNames[query.get('profile')] || 'Employee';
document.getElementById('deals-user').textContent = signedInName;
document.getElementById('back-to-dashboard').href = `dashboard.html${window.location.search}`;

const money = (cents) => `R${(cents / 100).toFixed(2)}`;

function centsFromPrice(value) {
  return Math.round(Number(value) * 100);
}

function orderTotalCents() {
  return [...selectedDeals.values()].reduce((total, deal) => total + deal.dealPriceCents * deal.quantity, 0);
}

function updateCardQuantity(dealId) {
  const card = document.querySelector(`[data-deal-id="${dealId}"]`);
  const value = selectedDeals.get(dealId)?.quantity || 0;
  card.querySelector('.deal-quantity-value').textContent = value;
}

function renderOrder() {
  orderList.replaceChildren();
  const deals = [...selectedDeals.values()];

  if (deals.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-order';
    empty.textContent = 'Choose a deal to add it to your order.';
    orderList.append(empty);
  }

  deals.forEach((deal) => {
    const row = document.createElement('article');
    row.className = 'selected-deal';
    row.dataset.dealId = deal.id;

    const name = document.createElement('h3');
    name.className = 'selected-deal-name';
    name.textContent = deal.name;
    const total = document.createElement('strong');
    total.className = 'selected-deal-total';
    total.textContent = money(deal.dealPriceCents * deal.quantity);
    const details = document.createElement('p');
    details.className = 'selected-deal-details';
    details.textContent = `${deal.productName} · ${money(deal.dealPriceCents)} each`;

    const quantity = document.createElement('div');
    quantity.className = 'selected-deal-quantity';
    const decrease = document.createElement('button');
    decrease.type = 'button';
    decrease.dataset.quantityChange = '-1';
    decrease.setAttribute('aria-label', `Remove one ${deal.name}`);
    decrease.textContent = '−';
    const count = document.createElement('span');
    count.textContent = deal.quantity;
    const increase = document.createElement('button');
    increase.type = 'button';
    increase.dataset.quantityChange = '1';
    increase.setAttribute('aria-label', `Add one ${deal.name}`);
    increase.textContent = '+';
    quantity.append(decrease, count, increase);
    row.append(name, total, details, quantity);
    orderList.append(row);
  });

  orderTotal.textContent = money(orderTotalCents());
  document.getElementById('checkout-button').disabled = deals.length === 0;
}

function changeDealQuantity(dealId, amount) {
  const card = document.querySelector(`[data-deal-id="${dealId}"]`);
  const existing = selectedDeals.get(dealId);

  if (existing) {
    existing.quantity += amount;
    if (existing.quantity <= 0) selectedDeals.delete(dealId);
  } else if (amount > 0 && card) {
    selectedDeals.set(dealId, {
      id: dealId,
      name: card.dataset.dealName,
      productName: card.dataset.productName,
      dealPriceCents: centsFromPrice(card.dataset.dealPrice),
      regularPriceCents: centsFromPrice(card.dataset.regularPrice),
      quantity: amount,
    });
  }

  updateCardQuantity(dealId);
  renderOrder();
  orderStatus.hidden = true;
}

document.querySelectorAll('.deal-card').forEach((card) => {
  card.querySelectorAll('[data-quantity-change]').forEach((button) => {
    button.addEventListener('click', () => {
      changeDealQuantity(card.dataset.dealId, Number(button.dataset.quantityChange));
    });
  });
});

orderList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-quantity-change]');
  if (!button) return;
  const row = button.closest('[data-deal-id]');
  changeDealQuantity(row.dataset.dealId, Number(button.dataset.quantityChange));
});

function renderCheckout() {
  checkoutItems.replaceChildren();
  selectedDeals.forEach((deal) => {
    const row = document.createElement('div');
    row.className = 'checkout-item';
    const details = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = `${deal.name} × ${deal.quantity}`;
    const description = document.createElement('p');
    description.textContent = deal.productName;
    details.append(title, description);
    const lineTotal = document.createElement('strong');
    lineTotal.textContent = money(deal.dealPriceCents * deal.quantity);
    row.append(details, lineTotal);
    checkoutItems.append(row);
  });
  dialogTotal.textContent = money(orderTotalCents());
}

document.getElementById('checkout-button').addEventListener('click', () => {
  if (selectedDeals.size === 0) return;
  renderCheckout();
  checkoutDialog.showModal();
});

document.getElementById('close-checkout').addEventListener('click', () => checkoutDialog.close());
checkoutDialog.addEventListener('click', (event) => {
  if (event.target === checkoutDialog) checkoutDialog.close();
});

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function readSales() {
  try {
    const saved = JSON.parse(localStorage.getItem(SALES_STORAGE_KEY) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

document.getElementById('complete-deal-order').addEventListener('click', () => {
  if (selectedDeals.size === 0) return;

  const sales = readSales();
  const items = [...selectedDeals.values()].map((deal) => ({
    productId: `deal-${deal.id}`,
    description: `${deal.name} - ${deal.productName}`,
    quantity: deal.quantity,
    unitPriceCents: deal.dealPriceCents,
    unitCostCents: deal.regularPriceCents,
  }));
  const sale = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    createdAt: new Date().toISOString(),
    businessDate: localDateKey(),
    employee: signedInName,
    totalCents: orderTotalCents(),
    items,
  };

  try {
    localStorage.setItem(SALES_STORAGE_KEY, JSON.stringify([...sales, sale]));
  } catch {
    checkoutDialog.close();
    orderStatus.textContent = 'Could not save this order in browser storage.';
    orderStatus.hidden = false;
    return;
  }

  selectedDeals.clear();
  document.querySelectorAll('.deal-card').forEach((card) => updateCardQuantity(card.dataset.dealId));
  renderOrder();
  checkoutDialog.close();
  orderStatus.textContent = 'Deal order recorded. It is now included in the Sold report.';
  orderStatus.hidden = false;
});

renderOrder();
