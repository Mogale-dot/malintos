const order = new Map();
const orderList = document.getElementById('order-list');
const orderTemplate = document.getElementById('order-item-template');
const emptyOrderMessage = orderList.querySelector('.empty-order');
const orderCount = document.getElementById('order-count');
const orderTotal = document.getElementById('order-total');
const actionFeedback = document.getElementById('action-feedback');
const checkoutDialog = document.getElementById('checkout-dialog');
const checkoutSummary = document.getElementById('checkout-summary');
const checkoutTotal = document.getElementById('checkout-total');
const SALES_STORAGE_KEY = 'malintos.sales.v1';
const COSTS_STORAGE_KEY = 'malintos.productCosts.v1';
const dashboardQuery = new URLSearchParams(window.location.search);
const profileNames = {
  'employee-1': 'Employee 1',
  'employee-2': 'Employee 2',
  'employee-3': 'Employee 3',
  'employee-4': 'Employee 4',
};
const signedInName = dashboardQuery.get('role') === 'admin'
  ? 'Administrator'
  : profileNames[dashboardQuery.get('profile')] || 'Employee';

document.getElementById('logged-in-user').textContent = signedInName;

const money = (cents) => `R${(cents / 100).toFixed(2)}`;

function calculateTotal() {
  return [...order.values()].reduce((total, item) => total + item.priceCents * item.quantity, 0);
}

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function readStoredObject(key, fallback) {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : fallback;
  } catch {
    return fallback;
  }
}

function renderOrder() {
  const rows = [...order.values()];
  orderList.replaceChildren(emptyOrderMessage, orderTemplate);
  emptyOrderMessage.hidden = rows.length > 0;

  let itemTotal = 0;
  rows.forEach((item) => {
    itemTotal += item.quantity;
    const row = orderTemplate.content.firstElementChild.cloneNode(true);
    row.dataset.productId = item.id;
    row.querySelector('.order-item-name').textContent = item.name;
    row.querySelector('.order-item-unit-price').textContent = `${money(item.priceCents)} each`;
    row.querySelector('.quantity').textContent = item.quantity;
    row.querySelector('.order-item-total').textContent = money(item.priceCents * item.quantity);
    orderList.insertBefore(row, orderTemplate);
  });

  orderCount.textContent = `${itemTotal} ${itemTotal === 1 ? 'item' : 'items'}`;
  orderTotal.textContent = money(calculateTotal());
}

function changeQuantity(productId, amount) {
  const item = order.get(productId);
  if (!item) return;

  item.quantity += amount;
  if (item.quantity <= 0) order.delete(productId);
  renderOrder();
}

document.querySelectorAll('.product-card').forEach((card) => {
  const variantSelect = card.querySelector('.variant-select');
  const priceLabel = card.querySelector('.product-price');

  if (variantSelect) {
    const updateVariantPrice = () => {
      const option = variantSelect.selectedOptions[0];
      priceLabel.textContent = money(Math.round(Number(option.dataset.price) * 100));
      const productImage = card.querySelector('img');
      if (option.dataset.image) {
        productImage.src = option.dataset.image;
        productImage.alt = `${card.dataset.productName} with ${option.dataset.label}`;
      }
    };
    variantSelect.addEventListener('change', updateVariantPrice);
    updateVariantPrice();
  }

  card.querySelector('.add-button').addEventListener('click', () => {
    const selectedOption = variantSelect?.selectedOptions[0];
    const variant = selectedOption?.value;
    const id = variant ? `${card.dataset.productId}-${variant}` : card.dataset.productId;
    const price = selectedOption?.dataset.price || card.dataset.price;
    const variantLabel = selectedOption?.dataset.label;
    const productName = card.dataset.productCategory
      ? `${card.dataset.productCategory} - ${card.dataset.productName}`
      : card.dataset.productName;
    const itemName = variantLabel ? `${productName} - ${variantLabel}` : productName;
    const item = order.get(id);
    if (item) {
      item.quantity += 1;
    } else {
      order.set(id, {
        id,
        name: itemName,
        priceCents: Math.round(Number(price) * 100),
        quantity: 1,
      });
    }
    actionFeedback.textContent = `${itemName} added to the order.`;
    actionFeedback.hidden = false;
    renderOrder();
  });
});

const productSearch = document.getElementById('product-search-input');
const clearProductSearch = document.getElementById('clear-product-search');
const searchResultCount = document.getElementById('search-result-count');
const noSearchResults = document.getElementById('no-search-results');
const menuSections = [...document.querySelectorAll('.dashboard-content .menu-section')];

function filterProducts() {
  const query = productSearch.value.trim().toLocaleLowerCase();
  let visibleCount = 0;

  menuSections.forEach((section) => {
    const cards = [...section.querySelectorAll('.product-card')];
    let sectionVisibleCount = 0;

    cards.forEach((card) => {
      const imageDescription = card.querySelector('img')?.alt || '';
      const searchableText = [
        card.textContent,
        card.dataset.productName,
        card.dataset.productCategory,
        card.dataset.productId,
        imageDescription,
      ].join(' ').toLocaleLowerCase();
      const matches = !query || searchableText.includes(query);
      card.hidden = !matches;
      if (matches) sectionVisibleCount += 1;
    });

    section.hidden = sectionVisibleCount === 0;
    visibleCount += sectionVisibleCount;
  });

  const searching = query.length > 0;
  clearProductSearch.hidden = !searching;
  searchResultCount.hidden = !searching || visibleCount === 0;
  noSearchResults.hidden = !searching || visibleCount > 0;
  if (searching && visibleCount > 0) {
    searchResultCount.textContent = `${visibleCount} ${visibleCount === 1 ? 'product' : 'products'} found`;
  }
}

productSearch.addEventListener('input', filterProducts);
clearProductSearch.addEventListener('click', () => {
  productSearch.value = '';
  filterProducts();
  productSearch.focus();
});

orderList.addEventListener('click', (event) => {
  const button = event.target.closest('.quantity-button');
  if (!button) return;
  const orderItem = button.closest('.order-item');
  changeQuantity(orderItem.dataset.productId, button.classList.contains('increase') ? 1 : -1);
});

document.querySelectorAll('[data-dashboard-action]').forEach((button) => {
  button.addEventListener('click', () => {
    const section = button.dataset.dashboardAction;
    if (section === 'Sold') {
      window.location.assign(`sold.html${window.location.search}`);
      return;
    }
    if (section === 'Stock') {
      window.location.assign(`stock.html${window.location.search}`);
      return;
    }
    if (section === 'Deals') {
      window.location.assign(`deal.html${window.location.search}`);
      return;
    }
  });
});

document.getElementById('checkout-button').addEventListener('click', () => {
  if (order.size === 0) {
    actionFeedback.textContent = 'Add at least one product before checkout.';
    actionFeedback.hidden = false;
    return;
  }

  checkoutSummary.replaceChildren();
  order.forEach((item) => {
    const row = document.createElement('p');
    row.className = 'checkout-summary-row';
    const description = document.createElement('span');
    description.textContent = `${item.name} × ${item.quantity}`;
    const price = document.createElement('span');
    price.textContent = money(item.priceCents * item.quantity);
    row.append(description, price);
    checkoutSummary.append(row);
  });

  checkoutTotal.textContent = money(calculateTotal());
  actionFeedback.hidden = true;
  checkoutDialog.showModal();
});

document.getElementById('close-checkout').addEventListener('click', () => checkoutDialog.close());

document.getElementById('complete-sale').addEventListener('click', () => {
  if (order.size === 0) return;

  const storedSales = readStoredObject(SALES_STORAGE_KEY, []);
  const sales = Array.isArray(storedSales) ? storedSales : [];
  const storedCosts = readStoredObject(COSTS_STORAGE_KEY, {});
  const productCosts = storedCosts && typeof storedCosts === 'object' && !Array.isArray(storedCosts)
    ? storedCosts
    : {};
  const sale = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    createdAt: new Date().toISOString(),
    businessDate: localDateKey(),
    employee: signedInName,
    totalCents: calculateTotal(),
    items: [...order.values()].map((item) => ({
      productId: item.id,
      description: item.name,
      quantity: item.quantity,
      unitPriceCents: item.priceCents,
      unitCostCents: Number.isInteger(productCosts[item.id]) ? productCosts[item.id] : null,
    })),
  };

  try {
    localStorage.setItem(SALES_STORAGE_KEY, JSON.stringify([...sales, sale]));
  } catch {
    actionFeedback.textContent = 'Could not save this sale in browser storage.';
    actionFeedback.hidden = false;
    checkoutDialog.close();
    return;
  }

  order.clear();
  renderOrder();
  checkoutDialog.close();
  actionFeedback.textContent = 'Sale recorded. Open Sold to view today’s report.';
  actionFeedback.hidden = false;
});

checkoutDialog.addEventListener('click', (event) => {
  if (event.target === checkoutDialog) checkoutDialog.close();
});

renderOrder();
