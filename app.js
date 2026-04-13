const API_URL = 'http://localhost:4010';
let currentUser = JSON.parse(localStorage.getItem('tienda_user') || 'null');
let cart = JSON.parse(localStorage.getItem('tienda_cart') || '[]');

/* ------------------ UTILIDADES UI ------------------ */
function showSection(sectionId) {
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
  if (id === 'cart-modal') renderCart();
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
  const regForm = document.getElementById('form-register');
  const loginBtn = document.getElementById('tab-login');
  const regBtn = document.getElementById('tab-register');

  if (tab === 'login') {
    loginForm.classList.remove('hidden');
    regForm.classList.add('hidden');
    loginBtn.className = "flex-1 pb-3 text-sm font-semibold text-indigo-400 border-b-2 border-indigo-500";
    regBtn.className = "flex-1 pb-3 text-sm font-semibold text-slate-500 border-b-2 border-transparent hover:text-white transition-colors";
  } else {
    regForm.classList.remove('hidden');
    loginForm.classList.add('hidden');
    regBtn.className = "flex-1 pb-3 text-sm font-semibold text-amber-400 border-b-2 border-amber-500";
    loginBtn.className = "flex-1 pb-3 text-sm font-semibold text-slate-500 border-b-2 border-transparent hover:text-white transition-colors";
  }
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toasts');
  const toast = document.createElement('div');
  const bg = type === 'success' ? 'bg-indigo-600' : 'bg-red-600';
  toast.className = `${bg} text-white px-5 py-3 rounded-xl shadow-xl font-medium fade-in pointer-events-auto`;
  toast.innerText = message;
  container.appendChild(toast);
  setTimeout(() => { toast.style.opacity='0'; toast.style.transition='opacity 0.3s'; setTimeout(()=>toast.remove(),300); }, 3000);
}

/* ------------------ AUTH LOGIC ------------------ */
function updateAuthState() {
  if (currentUser?.token) {
    document.getElementById('unauth-nav').classList.add('hidden');
    document.getElementById('auth-nav').classList.remove('hidden');
    document.getElementById('auth-nav').classList.add('flex');
    document.getElementById('user-hello').innerText = `Hola, ${currentUser.user.name.split(' ')[0]} 👋`;
  } else {
    document.getElementById('unauth-nav').classList.remove('hidden');
    document.getElementById('auth-nav').classList.add('hidden');
    document.getElementById('auth-nav').classList.remove('flex');
  }
}

async function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-pass').value;
  const btn = e.target.querySelector('button');
  const originalText = btn.innerText;
  btn.innerText = 'Cargando...'; btn.disabled = true;

  try {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if(res.ok) {
      currentUser = data.data;
      localStorage.setItem('tienda_user', JSON.stringify(currentUser));
      updateAuthState();
      closeModal('auth-modal');
      showToast('¡Bienvenido de vuelta!');
      e.target.reset();
    } else {
      showToast(data.message || 'Error', 'error');
    }
  } catch (err) {
    showToast('Error de conexión', 'error');
  } finally {
    btn.innerText = originalText; btn.disabled = false;
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const name = document.getElementById('reg-name').value;
  const email = document.getElementById('reg-email').value;
  const password = document.getElementById('reg-pass').value;
  const btn = e.target.querySelector('button');
  const originalText = btn.innerText;
  btn.innerText = 'Creando...'; btn.disabled = true;

  try {
    const res = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });
    const data = await res.json();
    if(res.ok) {
      currentUser = data.data;
      localStorage.setItem('tienda_user', JSON.stringify(currentUser));
      updateAuthState();
      closeModal('auth-modal');
      showToast('¡Cuenta creada exitosamente!');
      e.target.reset();
    } else {
      showToast(data.message || 'Error en registro', 'error');
    }
  } catch (err) {
    showToast('Error de conexión', 'error');
  } finally {
    btn.innerText = originalText; btn.disabled = false;
  }
}

function logout() {
  currentUser = null;
  localStorage.removeItem('tienda_user');
  updateAuthState();
  showToast('Sesión cerrada');
}

/* ------------------ PRODUCTOS & CARRITO ------------------ */
async function fetchCatalog() {
  const container = document.getElementById('products-grid');
  try {
    const res = await fetch(`${API_URL}/products/catalog`);
    const data = await res.json();
    container.innerHTML = '';
    
    const actives = data.data.filter(p => p.status === 'ACTIVE');
    
    if(actives.length === 0) {
      container.innerHTML = `<div class="col-span-full text-center text-slate-500 py-10">No hay productos disponibles por ahora.</div>`;
      return;
    }

    actives.forEach(p => {
      const card = document.createElement('article');
      // Generaremos una imágen fall-back bonita basándonos en la categoría
      const fallbackImg = `https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=600&q=80`;
      
      card.className = 'group bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden hover:border-indigo-500/50 transition-all shadow-lg hover:shadow-indigo-500/10 flex flex-col justify-between';
      card.innerHTML = `
        <div class="aspect-[4/5] bg-slate-800 overflow-hidden relative">
          <img src="${fallbackImg}" class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 opacity-80 group-hover:opacity-100" />
          <div class="absolute top-3 left-3 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold text-slate-300">
            ${p.category || 'FASHION'}
          </div>
        </div>
        <div class="p-6">
          <h3 class="text-xl font-bold text-white mb-2 leading-tight">${p.name}</h3>
          <p class="text-sm text-slate-400 mb-4 line-clamp-2">${p.description || 'Una prenda increíble para renovar tu armario.'}</p>
          <div class="flex items-center justify-between mt-auto">
            <p class="text-2xl font-bold text-amber-400">$${p.salePrice}</p>
            <button class="w-10 h-10 rounded-full bg-indigo-600/20 text-indigo-400 flex items-center justify-center hover:bg-indigo-600 hover:text-white transition-colors" aria-label="Añadir al carrito" onclick="addToCart('${p._id || p.id}', '${p.name.replace(/'/g, "\\'")}', ${p.salePrice}, '${p.category || "Ropa"}')">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
            </button>
          </div>
        </div>
      `;
      container.appendChild(card);
    });
  } catch (e) {
    container.innerHTML = `<div class="col-span-full text-center text-red-500 py-10">Falló la conexión con el inventario.</div>`;
  }
}

function addToCart(id, name, price, category) {
  const existing = cart.find(i => i.id === id);
  if (existing) {
    existing.qty++;
  } else {
    cart.push({ id, name, price, category, qty: 1 });
  }
  saveCart();
  showToast('Añadido al carrito');
}

function removeFromCart(id) {
  cart = cart.filter(i => i.id !== id);
  saveCart();
  renderCart();
}

function changeQty(id, delta) {
  const item = cart.find(i => i.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) removeFromCart(id);
  else {
    saveCart();
    renderCart();
  }
}

function saveCart() {
  localStorage.setItem('tienda_cart', JSON.stringify(cart));
  updateCartBadge();
}

function updateCartBadge() {
  const cnt = cart.reduce((acc, i) => acc + i.qty, 0);
  const badge = document.getElementById('cart-count');
  badge.innerText = cnt;
  if (cnt > 0) {
    badge.classList.remove('scale-0');
    badge.classList.add('scale-100');
  } else {
    badge.classList.add('scale-0');
    badge.classList.remove('scale-100');
  }
}

function renderCart() {
  const container = document.getElementById('cart-body');
  const totalEl = document.getElementById('cart-total');
  container.innerHTML = '';
  
  if (cart.length === 0) {
    container.innerHTML = `<div class="flex flex-col items-center justify-center h-full text-slate-500 opacity-50">
      <svg class="w-16 h-16 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"></path></svg>
      <p>Tu carrito está vacío</p>
    </div>`;
    totalEl.innerText = '$0.00';
    return;
  }

  let total = 0;
  cart.forEach(item => {
    total += (item.price * item.qty);
    const sub = document.createElement('div');
    sub.className = 'flex gap-4 p-4 bg-slate-800/50 rounded-xl border border-slate-700/50';
    sub.innerHTML = `
      <div class="flex-1">
        <h4 class="font-bold text-white leading-tight">${item.name}</h4>
        <p class="text-amber-400 font-medium text-sm mt-1">$${item.price}</p>
      </div>
      <div class="flex flex-col items-end justify-between">
        <button onclick="removeFromCart('${item.id}')" class="text-slate-500 hover:text-red-400"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
        <div class="flex items-center gap-3 bg-slate-900 rounded-lg p-1 border border-slate-700">
          <button onclick="changeQty('${item.id}', -1)" class="w-6 h-6 flex items-center justify-center text-slate-400 hover:text-white">-</button>
          <span class="text-sm font-bold w-4 text-center">${item.qty}</span>
          <button onclick="changeQty('${item.id}', 1)" class="w-6 h-6 flex items-center justify-center text-slate-400 hover:text-white">+</button>
        </div>
      </div>
    `;
    container.appendChild(sub);
  });
  totalEl.innerText = `$${total.toFixed(2)}`;
}

function checkout() {
  if(cart.length === 0) return showToast('El carrito está vacío', 'error');
  if(!currentUser?.token) {
    closeCart();
    openModal('auth-modal');
    return showToast('Debes iniciar sesión primero', 'error');
  }
  // Mostrar resumen
  const summary = document.getElementById('checkout-summary');
  const total = cart.reduce((acc, i) => acc + i.price * i.qty, 0);
  summary.innerHTML = cart.map(i => `
    <div class="flex justify-between">
      <span class="text-gray-700">${i.name} x${i.qty}</span>
      <span class="font-semibold">$${(i.price * i.qty).toFixed(2)}</span>
    </div>
  `).join('') + `<div class="flex justify-between border-t pt-2 mt-2 font-bold text-brand-600">
    <span>Total</span><span>$${total.toFixed(2)}</span>
  </div>`;
  // Ocultar info de transferencia
  document.getElementById('transfer-info').classList.add('hidden');
  closeCart();
  openModal('checkout-modal');
}

async function payWithMP() {
  if(!currentUser?.token) return showToast('Debes iniciar sesión', 'error');
  const btn = document.getElementById('btn-mp');
  btn.disabled = true;
  btn.innerHTML = '⏳ Redirigiendo...';
  try {
    const items = cart.map(i => ({ title: i.name, quantity: i.qty, unit_price: i.price }));
    const res = await fetch(`${API_URL}/checkout/mercadopago`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${currentUser.token}` },
      body: JSON.stringify({ items, payer: { email: currentUser.user.email, name: currentUser.user.name } })
    });
    const data = await res.json();
    if(res.ok && data.init_point) {
      window.open(data.init_point, '_blank');
    } else {
      showToast(data.message || 'Error al contactar Mercado Pago', 'error');
    }
  } catch(e) {
    showToast('Error de conexión', 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<span class="text-3xl">💳</span><div><p class="font-bold text-gray-800">Mercado Pago</p><p class="text-xs text-gray-500">Crédito, débito, cuotas — redirige a Mercado Pago</p></div><svg class="ml-auto w-5 h-5 text-sky-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg>`;
  }
}

async function showTransferInfo() {
  const infoDiv = document.getElementById('transfer-info');
  const dataDiv = document.getElementById('transfer-data');
  infoDiv.classList.remove('hidden');
  dataDiv.innerHTML = '<span class="text-gray-400">Cargando datos...</span>';
  try {
    const res = await fetch(`${API_URL}/checkout/transfer-info`);
    const d = await res.json();
    const total = cart.reduce((acc, i) => acc + i.price * i.qty, 0);
    const msg = `Hola! Quiero enviar el comprobante de mi compra por $${total.toFixed(2)}. Nombre: ${currentUser?.user?.name || ''}`;
    const wpUrl = `https://wa.me/${d.whatsapp || ''}?text=${encodeURIComponent(msg)}`;
    document.getElementById('wp-confirm-btn').href = wpUrl;
    document.getElementById('floating-wp').href = `https://wa.me/${d.whatsapp || ''}?text=${encodeURIComponent('Hola! Quisiera consultar sobre los productos.')}`;
    dataDiv.innerHTML = `
      ${d.bank ? `<p>🏦 <strong>Banco:</strong> ${d.bank}</p>` : ''}
      ${d.cbu ? `<p>🔢 <strong>CBU:</strong> <span class="font-mono">${d.cbu}</span></p>` : ''}
      ${d.alias ? `<p>📝 <strong>Alias:</strong> <span class="font-mono">${d.alias}</span></p>` : ''}
      ${d.whatsapp ? `<p>📱 <strong>WhatsApp:</strong> ${d.whatsapp}</p>` : ''}
    `;
  } catch(e) {
    dataDiv.innerHTML = '<span class="text-red-500">Error al cargar datos de transferencia.</span>';
  }
}

/* ------------------ INIT ------------------ */
window.addEventListener('DOMContentLoaded', async () => {
  updateAuthState();
  updateCartBadge();
  fetchCatalog();
  // Configurar botón flotante de WhatsApp
  try {
    const res = await fetch(`${API_URL}/checkout/transfer-info`);
    const d = await res.json();
    if(d.whatsapp) {
      document.getElementById('floating-wp').href = `https://wa.me/${d.whatsapp}?text=${encodeURIComponent('Hola! Quisiera consultar sobre los productos.')}`;
    }
  } catch(e) { /* silencioso */ }
});

