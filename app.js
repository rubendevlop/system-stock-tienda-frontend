const LOCAL_API_URL = 'http://localhost:4020';
const REQUEST_TIMEOUT_MS = 12000;
const FALLBACK_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=600&q=80';

/**
 * Lee la configuracion publica cargada desde config.js.
 */
function readRuntimeConfig() {
  return window.STORE_CONFIG && typeof window.STORE_CONFIG === 'object' ? window.STORE_CONFIG : {};
}

/**
 * Resuelve la URL base de la API usando config.js, meta tag o localhost.
 */
function resolveApiUrl() {
  const runtimeConfig = readRuntimeConfig();
  const runtimeApiUrl =
    typeof runtimeConfig.API_URL === 'string' ? runtimeConfig.API_URL.trim() : '';
  const runtimeLocalApiUrl =
    typeof runtimeConfig.LOCAL_API_URL === 'string' ? runtimeConfig.LOCAL_API_URL.trim() : '';
  const metaApiUrl = document
    .querySelector('meta[name="store-api-url"]')
    ?.getAttribute('content')
    ?.trim();
  const isLocalhost =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

  if (isLocalhost) {
    return (runtimeLocalApiUrl || LOCAL_API_URL).replace(/\/$/, '');
  }

  const configuredApiUrl = runtimeApiUrl || metaApiUrl;

  if (configuredApiUrl) {
    return configuredApiUrl.replace(/\/$/, '');
  }

  return '';
}

const API_URL = resolveApiUrl();

let currentUser = JSON.parse(localStorage.getItem('tienda_user') || 'null');
let cart = JSON.parse(localStorage.getItem('tienda_cart') || '[]');
let catalogProducts = [];
let currentCategory = '';
let currentSearch = '';

/**
 * Construye una URL absoluta hacia la API configurada.
 */
function buildApiUrl(path) {
  if (!API_URL) {
    throw new Error('API_URL_NOT_CONFIGURED');
  }

  return `${API_URL}${path}`;
}

/**
 * Explica al usuario como recuperar la conectividad con la API.
 */
function getApiHelpMessage(error) {
  if (!API_URL) {
    return 'Configura una API publica HTTPS para Netlify o abre la tienda en local con el backend en http://localhost:4020.';
  }

  if (error?.message === 'API_REQUEST_TIMEOUT') {
    return `La API en ${API_URL} tardo demasiado en responder.`;
  }

  return `No se pudo conectar con la API en ${API_URL}.`;
}

/**
 * Lee el cuerpo completo para conservar mensajes utiles cuando la API falla.
 */
async function readApiBody(response) {
  const contentType = response.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    return { data: await response.json(), text: '' };
  }

  return { data: null, text: (await response.text()).trim() };
}

/**
 * Ejecuta una request con timeout para evitar estados de carga infinitos.
 */
async function requestApi(path, options = {}) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(buildApiUrl(path), {
      ...options,
      signal: controller.signal,
    });
    const body = await readApiBody(response);

    return { response, ...body };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('API_REQUEST_TIMEOUT');
    }

    throw error;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

/**
 * Resuelve un mensaje de error legible para respuestas HTTP no exitosas.
 */
function getApiResponseMessage({ response, data, text, fallbackMessage }) {
  if (data?.message) {
    return data.hint ? `${data.message} ${data.hint}` : data.message;
  }

  if (response?.status >= 500) {
    return `La API devolvio ${response.status}. Revisa el deploy del backend.`;
  }

  if (text) {
    return text.length <= 180 ? text : fallbackMessage;
  }

  return fallbackMessage;
}

/* ------------------ UTILIDADES UI ------------------ */
function showSection() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
}

function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

function openCart() {
  document.getElementById('cart-overlay').classList.remove('hidden');
  renderCart();
}

function closeCart() {
  document.getElementById('cart-overlay').classList.add('hidden');
}

function switchTab(tab) {
  const loginForm = document.getElementById('form-login');
  const registerForm = document.getElementById('form-register');
  const loginButton = document.getElementById('tab-login');
  const registerButton = document.getElementById('tab-register');

  if (tab === 'login') {
    loginForm.classList.remove('hidden');
    registerForm.classList.add('hidden');
    loginButton.className =
      'flex-1 py-2 text-sm font-semibold rounded-md bg-white text-brand-600 shadow-sm transition-all';
    registerButton.className =
      'flex-1 py-2 text-sm font-semibold rounded-md text-gray-500 transition-all';
    return;
  }

  registerForm.classList.remove('hidden');
  loginForm.classList.add('hidden');
  registerButton.className =
    'flex-1 py-2 text-sm font-semibold rounded-md bg-white text-brand-600 shadow-sm transition-all';
  loginButton.className =
    'flex-1 py-2 text-sm font-semibold rounded-md text-gray-500 transition-all';
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toasts');
  const toast = document.createElement('div');
  const bg = type === 'success' ? 'bg-brand-600' : 'bg-red-600';

  toast.className = `${bg} text-white px-5 py-3 rounded-xl shadow-xl font-medium fade-in pointer-events-auto max-w-sm`;
  toast.innerText = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s';
    setTimeout(() => toast.remove(), 300);
  }, 3600);
}

/* ------------------ AUTH LOGIC ------------------ */
function updateAuthState() {
  const unauthNav = document.getElementById('unauth-nav');
  const authNav = document.getElementById('auth-nav');

  if (currentUser?.token) {
    unauthNav.classList.add('hidden');
    authNav.classList.remove('hidden');
    authNav.classList.add('flex');
    document.getElementById('user-hello').innerText = `Hola, ${currentUser.user.name.split(' ')[0]}`;
    return;
  }

  unauthNav.classList.remove('hidden');
  authNav.classList.add('hidden');
  authNav.classList.remove('flex');
}

async function handleLogin(event) {
  event.preventDefault();

  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-pass').value;
  const button = event.target.querySelector('button');
  const originalText = button.innerText;

  button.innerText = 'Cargando...';
  button.disabled = true;

  try {
    const { response, data } = await requestApi('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (response.ok && data?.data) {
      currentUser = data.data;
      localStorage.setItem('tienda_user', JSON.stringify(currentUser));
      updateAuthState();
      closeModal('auth-modal');
      showToast('Bienvenido de vuelta.');
      event.target.reset();
      return;
    }

    showToast(
      getApiResponseMessage({
        response,
        data,
        fallbackMessage: 'No fue posible iniciar sesion.',
      }),
      'error',
    );
  } catch (error) {
    console.error('Login request failed:', error);
    showToast(getApiHelpMessage(error), 'error');
  } finally {
    button.innerText = originalText;
    button.disabled = false;
  }
}

async function handleRegister(event) {
  event.preventDefault();

  const name = document.getElementById('reg-name').value;
  const email = document.getElementById('reg-email').value;
  const password = document.getElementById('reg-pass').value;
  const button = event.target.querySelector('button');
  const originalText = button.innerText;

  button.innerText = 'Creando...';
  button.disabled = true;

  try {
    const { response, data, text } = await requestApi('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });

    if (response.ok && data?.data) {
      currentUser = data.data;
      localStorage.setItem('tienda_user', JSON.stringify(currentUser));
      updateAuthState();
      closeModal('auth-modal');
      showToast('Cuenta creada correctamente.');
      event.target.reset();
      return;
    }

    showToast(
      getApiResponseMessage({
        response,
        data,
        text,
        fallbackMessage: 'No fue posible crear la cuenta.',
      }),
      'error',
    );
  } catch (error) {
    console.error('Register request failed:', error);
    showToast(getApiHelpMessage(error), 'error');
  } finally {
    button.innerText = originalText;
    button.disabled = false;
  }
}

function logout() {
  currentUser = null;
  localStorage.removeItem('tienda_user');
  updateAuthState();
  showToast('Sesion cerrada.');
}

/* ------------------ PRODUCTOS ------------------ */
function renderCategoryNav() {
  const nav = document.getElementById('cats-nav');
  const categories = [...new Set(catalogProducts.map((product) => product.category).filter(Boolean))];

  nav.innerHTML = '';

  const allButton = document.createElement('button');
  allButton.className = 'whitespace-nowrap hover:text-white hover:underline transition-colors';
  allButton.innerText = 'Todos';
  allButton.onclick = () => filterByCategory('');
  nav.appendChild(allButton);

  categories.forEach((category) => {
    const button = document.createElement('button');
    button.className = 'whitespace-nowrap hover:text-white hover:underline transition-colors';
    button.innerText = category;
    button.onclick = () => filterByCategory(category);
    nav.appendChild(button);
  });
}

function renderCatalog() {
  const container = document.getElementById('products-grid');
  const title = document.getElementById('catalog-title');
  const count = document.getElementById('products-count');

  const visibleProducts = catalogProducts.filter((product) => {
    const matchesCategory = !currentCategory || product.category === currentCategory;
    const searchValue = currentSearch.trim().toLowerCase();
    const matchesSearch =
      !searchValue ||
      product.name.toLowerCase().includes(searchValue) ||
      (product.description || '').toLowerCase().includes(searchValue) ||
      (product.category || '').toLowerCase().includes(searchValue);

    return matchesCategory && matchesSearch;
  });

  title.innerText = currentCategory || 'Todos los productos';
  count.innerText = `${visibleProducts.length} producto(s)`;
  container.innerHTML = '';

  if (!visibleProducts.length) {
    container.innerHTML =
      '<div class="col-span-full text-center text-slate-500 py-10">No hay productos para ese filtro.</div>';
    return;
  }

  visibleProducts.forEach((product) => {
    const card = document.createElement('article');
    const safeName = product.name.replace(/'/g, "\\'");
    const safeCategory = (product.category || 'Ropa').replace(/'/g, "\\'");

    card.className =
      'group bg-white border border-gray-200 rounded-2xl overflow-hidden hover:border-brand-500/50 transition-all shadow-sm hover:shadow-lg flex flex-col justify-between';
    card.innerHTML = `
      <div class="aspect-[4/5] bg-gray-100 overflow-hidden relative">
        <img src="${product.imageUrl || FALLBACK_PRODUCT_IMAGE}" class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
        <div class="absolute top-3 left-3 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold text-white">
          ${product.category || 'Moda'}
        </div>
      </div>
      <div class="p-5 flex flex-col gap-3">
        <div>
          <h3 class="text-lg font-bold text-gray-900 leading-tight">${product.name}</h3>
          <p class="text-sm text-gray-500 mt-1 line-clamp-2">${product.description || 'Producto disponible en la tienda online.'}</p>
        </div>
        <div class="flex items-center justify-between mt-auto">
          <p class="text-2xl font-bold text-brand-600">$${Number(product.salePrice).toFixed(2)}</p>
          <button class="w-10 h-10 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center hover:bg-brand-500 hover:text-white transition-colors" aria-label="Agregar al carrito" onclick="addToCart('${product._id || product.id}', '${safeName}', ${product.salePrice}, '${safeCategory}')">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
          </button>
        </div>
      </div>
    `;
    container.appendChild(card);
  });
}

async function fetchCatalog() {
  const container = document.getElementById('products-grid');

  try {
    const { response, data, text } = await requestApi('/products/catalog');

    if (!response.ok) {
      throw new Error(
        getApiResponseMessage({
          response,
          data,
          text,
          fallbackMessage: 'No fue posible obtener el catalogo.',
        }),
      );
    }

    catalogProducts = Array.isArray(data?.data) ? data.data : [];
    renderCategoryNav();
    renderCatalog();
  } catch (error) {
    console.error('Catalog request failed:', error);
    const message =
      error instanceof Error && error.message !== 'API_REQUEST_TIMEOUT'
        ? error.message
        : getApiHelpMessage(error);
    container.innerHTML = `<div class="col-span-full text-center text-red-500 py-10">${message}</div>`;
  }
}

function filterProducts() {
  currentSearch = document.getElementById('search-input').value;
  renderCatalog();
}

function filterByCategory(category) {
  currentCategory = category;
  renderCatalog();
}

/* ------------------ CARRITO ------------------ */
function addToCart(id, name, price, category) {
  const existingItem = cart.find((item) => item.id === id);

  if (existingItem) {
    existingItem.qty += 1;
  } else {
    cart.push({ id, name, price, category, qty: 1 });
  }

  saveCart();
  showToast('Producto agregado al carrito.');
}

function removeFromCart(id) {
  cart = cart.filter((item) => item.id !== id);
  saveCart();
  renderCart();
}

function changeQty(id, delta) {
  const item = cart.find((entry) => entry.id === id);

  if (!item) {
    return;
  }

  item.qty += delta;

  if (item.qty <= 0) {
    removeFromCart(id);
    return;
  }

  saveCart();
  renderCart();
}

function saveCart() {
  localStorage.setItem('tienda_cart', JSON.stringify(cart));
  updateCartBadge();
}

function updateCartBadge() {
  const count = cart.reduce((accumulator, item) => accumulator + item.qty, 0);
  const badge = document.getElementById('cart-count');

  badge.innerText = count;

  if (count > 0) {
    badge.classList.remove('scale-0');
    badge.classList.add('scale-100');
    return;
  }

  badge.classList.add('scale-0');
  badge.classList.remove('scale-100');
}

function renderCart() {
  const container = document.getElementById('cart-body');
  const totalElement = document.getElementById('cart-total');

  container.innerHTML = '';

  if (!cart.length) {
    container.innerHTML = `
      <div class="flex flex-col items-center justify-center h-full text-gray-500 opacity-70">
        <svg class="w-16 h-16 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"></path></svg>
        <p>Tu carrito esta vacio</p>
      </div>
    `;
    totalElement.innerText = '$0.00';
    return;
  }

  let total = 0;

  cart.forEach((item) => {
    total += item.price * item.qty;

    const row = document.createElement('div');
    row.className = 'flex gap-4 p-4 bg-gray-50 rounded-xl border border-gray-200';
    row.innerHTML = `
      <div class="flex-1">
        <h4 class="font-bold text-gray-900 leading-tight">${item.name}</h4>
        <p class="text-brand-600 font-medium text-sm mt-1">$${Number(item.price).toFixed(2)}</p>
      </div>
      <div class="flex flex-col items-end justify-between">
        <button onclick="removeFromCart('${item.id}')" class="text-gray-400 hover:text-red-500">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
        </button>
        <div class="flex items-center gap-3 bg-white rounded-lg p-1 border border-gray-200">
          <button onclick="changeQty('${item.id}', -1)" class="w-6 h-6 flex items-center justify-center text-gray-500 hover:text-gray-900">-</button>
          <span class="text-sm font-bold w-4 text-center">${item.qty}</span>
          <button onclick="changeQty('${item.id}', 1)" class="w-6 h-6 flex items-center justify-center text-gray-500 hover:text-gray-900">+</button>
        </div>
      </div>
    `;
    container.appendChild(row);
  });

  totalElement.innerText = `$${total.toFixed(2)}`;
}

/* ------------------ CHECKOUT ------------------ */
function checkout() {
  if (!cart.length) {
    showToast('El carrito esta vacio.', 'error');
    return;
  }

  if (!currentUser?.token) {
    closeCart();
    openModal('auth-modal');
    showToast('Debes iniciar sesion primero.', 'error');
    return;
  }

  const summary = document.getElementById('checkout-summary');
  const total = cart.reduce((accumulator, item) => accumulator + item.price * item.qty, 0);

  summary.innerHTML =
    cart
      .map(
        (item) => `
          <div class="flex justify-between">
            <span class="text-gray-700">${item.name} x${item.qty}</span>
            <span class="font-semibold">$${(item.price * item.qty).toFixed(2)}</span>
          </div>
        `,
      )
      .join('') +
    `<div class="flex justify-between border-t pt-2 mt-2 font-bold text-brand-600">
      <span>Total</span><span>$${total.toFixed(2)}</span>
    </div>`;

  document.getElementById('transfer-info').classList.add('hidden');
  closeCart();
  openModal('checkout-modal');
}

async function payWithMP() {
  if (!currentUser?.token) {
    showToast('Debes iniciar sesion.', 'error');
    return;
  }

  const button = document.getElementById('btn-mp');
  const originalHtml = button.innerHTML;

  button.disabled = true;
  button.innerHTML = 'Redirigiendo...';

  try {
    const items = cart.map((item) => ({
      title: item.name,
      quantity: item.qty,
      unit_price: item.price,
    }));

    const { response, data, text } = await requestApi('/checkout/mercadopago', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${currentUser.token}`,
      },
      body: JSON.stringify({
        items,
        payer: {
          email: currentUser.user.email,
          name: currentUser.user.name,
        },
      }),
    });

    if (response.ok && data?.init_point) {
      window.open(data.init_point, '_blank', 'noopener,noreferrer');
      return;
    }

    showToast(
      getApiResponseMessage({
        response,
        data,
        text,
        fallbackMessage: 'No fue posible iniciar el pago.',
      }),
      'error',
    );
  } catch (error) {
    console.error('Mercado Pago request failed:', error);
    showToast(getApiHelpMessage(error), 'error');
  } finally {
    button.disabled = false;
    button.innerHTML = originalHtml;
  }
}

async function showTransferInfo() {
  const infoDiv = document.getElementById('transfer-info');
  const dataDiv = document.getElementById('transfer-data');

  infoDiv.classList.remove('hidden');
  dataDiv.innerHTML = '<span class="text-gray-400">Cargando datos...</span>';

  try {
    const { response, data, text } = await requestApi('/checkout/transfer-info');

    if (!response.ok || !data) {
      throw new Error(
        getApiResponseMessage({
          response,
          data,
          text,
          fallbackMessage: 'No fue posible cargar los datos de transferencia.',
        }),
      );
    }

    const total = cart.reduce((accumulator, item) => accumulator + item.price * item.qty, 0);
    const message = `Hola. Quiero enviar el comprobante de mi compra por $${total.toFixed(2)}. Nombre: ${currentUser?.user?.name || ''}`;
    const whatsappNumber = data.whatsapp || '';

    document.getElementById('wp-confirm-btn').href =
      `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
    document.getElementById('floating-wp').href =
      `https://wa.me/${whatsappNumber}?text=${encodeURIComponent('Hola. Quisiera consultar sobre los productos.')}`;

    dataDiv.innerHTML = `
      ${data.bank ? `<p><strong>Banco:</strong> ${data.bank}</p>` : ''}
      ${data.cbu ? `<p><strong>CBU:</strong> <span class="font-mono">${data.cbu}</span></p>` : ''}
      ${data.alias ? `<p><strong>Alias:</strong> <span class="font-mono">${data.alias}</span></p>` : ''}
      ${whatsappNumber ? `<p><strong>WhatsApp:</strong> ${whatsappNumber}</p>` : ''}
    `;
  } catch (error) {
    console.error('Transfer info request failed:', error);
    const message =
      error instanceof Error && error.message !== 'API_REQUEST_TIMEOUT'
        ? error.message
        : getApiHelpMessage(error);
    dataDiv.innerHTML = `<span class="text-red-500">${message}</span>`;
  }
}

/* ------------------ INIT ------------------ */
window.addEventListener('DOMContentLoaded', async () => {
  updateAuthState();
  updateCartBadge();

  if (!API_URL) {
    showToast(getApiHelpMessage(), 'error');
  }

  await fetchCatalog();

  try {
    const { response, data } = await requestApi('/checkout/transfer-info');

    if (response.ok && data?.whatsapp) {
      document.getElementById('floating-wp').href =
        `https://wa.me/${data.whatsapp}?text=${encodeURIComponent('Hola. Quisiera consultar sobre los productos.')}`;
    }
  } catch (error) {
    console.error('Initial transfer info request failed:', error);
    // Silencioso: el boton flotante puede quedar sin enlace si la API no esta disponible.
  }
});
