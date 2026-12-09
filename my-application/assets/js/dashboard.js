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
      ? `${card.dataset.productCategory} · ${card.dataset.productName}`
      : card.dataset.productName;
    const item = order.get(id);
    if (item) {
      item.quantity += 1;
    } else {
      order.set(id, {
        id,
        name: variantLabel ? `${productName} · ${variantLabel}` : productName,
        priceCents: Math.round(Number(price) * 100),
        quantity: 1,
      });
    }
    actionFeedback.hidden = true;
    renderOrder();
  });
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
    const notices = {
      Stock: 'Stock tracking is not connected yet.',
      Sold: 'Sales history is not connected yet.',
      Deals: 'No deals are configured yet.',
    };
    actionFeedback.textContent = notices[section];
    actionFeedback.hidden = false;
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

checkoutDialog.addEventListener('click', (event) => {
  if (event.target === checkoutDialog) checkoutDialog.close();
});

renderOrder();
