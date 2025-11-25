document.addEventListener('DOMContentLoaded', () => {
    // Asegurar que existe el modal del carrito en la página (lo inyectamos si falta)
    function createCartModalIfMissing() {
        if (document.getElementById('cart-modal')) return;
        const modalHtml = `
    <div id="cart-modal" class="cart-modal hidden" aria-hidden="true">
        <div class="cart-overlay"></div>
        <div class="cart-panel" role="dialog" aria-modal="true" aria-labelledby="cart-title">
            <header class="cart-header">
                <h2 id="cart-title">Tu Carrito</h2>
                <button id="cart-close" class="cart-close" aria-label="Cerrar carrito">✕</button>
            </header>
            <div class="cart-body">
                <ul id="cart-items" class="cart-items"></ul>
            </div>
            <footer class="cart-footer">
                <div class="cart-summary">Total: <span id="cart-total">0.00</span> €</div>
                <div class="cart-actions">
                    <button id="clear-cart" class="category-btn">Vaciar Carrito</button>
                    <button id="checkout" class="category-btn">Pagar</button>
                </div>
            </footer>
        </div>
    </div>`;
        const div = document.createElement('div');
        div.innerHTML = modalHtml;
        document.body.appendChild(div.firstElementChild);
    }

    createCartModalIfMissing();

    // Crear un panel de depuración en la página para mostrar logs si el usuario no abre la consola
    (function createDebugPanel(){
        try {
            const style = document.createElement('style');
            style.textContent = `#killa-debug{position:fixed;left:12px;bottom:12px;max-width:320px;max-height:220px;overflow:auto;background:rgba(0,0,0,0.7);color:#fff;padding:8px;border-radius:8px;font-size:12px;z-index:99999} #killa-debug .klog{margin:4px 0;opacity:0.95} #killa-debug .klog.warn{color:#ffd166} #killa-debug .klog.err{color:#ff6b6b} #killa-debug-close{position:absolute;top:6px;right:10px;background:none;border:none;color:#fff;font-size:16px;cursor:pointer;z-index:100000}`;
            document.head.appendChild(style);
            const panel = document.createElement('div');
            panel.id = 'killa-debug';
            panel.setAttribute('aria-hidden','false');
            panel.innerHTML = '<button id="killa-debug-close" title="Cerrar debug">×</button><div style="font-weight:700;margin-bottom:6px">KILLA debug</div>';
            document.body.appendChild(panel);

            // Botón para cerrar el panel
            var closeBtn = panel.querySelector('#killa-debug-close');
            closeBtn.style.position = 'absolute';
            closeBtn.style.top = '6px';
            closeBtn.style.right = '10px';
            closeBtn.style.background = 'none';
            closeBtn.style.border = 'none';
            closeBtn.style.color = '#fff';
            closeBtn.style.fontSize = '16px';
            closeBtn.style.cursor = 'pointer';
            closeBtn.style.zIndex = '100000';
            closeBtn.addEventListener('click', function(){
                panel.style.display = 'none';
            });

            const origLog = console.log.bind(console);
            const origWarn = console.warn.bind(console);
            const origError = console.error.bind(console);

            function append(level, args){
                try{
                    const p = document.createElement('div');
                    p.className = 'klog '+(level==='ERR'?'err':(level==='WARN'?'warn':''));
                    const text = args.map(a => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ');
                    p.textContent = `[${level}] ${text}`;
                    panel.appendChild(p);
                    if(panel.childNodes.length>60) panel.removeChild(panel.childNodes[1]); // keep header
                    panel.scrollTop = panel.scrollHeight;
                }catch(e){ origError('killa debug append error', e); }
            }

            console.log = function(...args){ origLog(...args); append('LOG', args); };
            console.warn = function(...args){ origWarn(...args); append('WARN', args); };
            console.error = function(...args){ origError(...args); append('ERR', args); };
        } catch(e){ /* no bloquear si falla */ }
    })();

    console.log('killa script: DOMContentLoaded — script inicializado');


    // Elementos del DOM
    const cartCountElement = document.getElementById('cart-count');
    const cartButton = document.querySelector('.cart-button a');
    const cartModal = document.getElementById('cart-modal');
    const cartClose = document.getElementById('cart-close');
    const cartItemsList = document.getElementById('cart-items');
    const cartTotalEl = document.getElementById('cart-total');
    const clearCartBtn = document.getElementById('clear-cart');
    const checkoutBtn = document.getElementById('checkout');

    // Estado del carrito
    let cart = { items: {} }; // items: { id: {id,name,price,image,qty} }
    let localStorageAvailable = true;
    let memoryCart = null;

    // --- Helpers ---

    function formatPrice(n) {
        return parseFloat(n || 0).toFixed(2);
    }

    function updateCartCount() {
        try {
            const count = Object.values(cart.items).reduce((s,i)=>s + (i.qty||0), 0);
            if (cartCountElement) cartCountElement.textContent = count;
        } catch (e) {
            // ignore
        }
    }

    function clearCart() {
        cart = { items: {} };
        saveCart();
        renderCart();
    }

    function addToCart(product) {
        if (!product || !product.id) return;
        if (!cart.items[product.id]) {
            cart.items[product.id] = Object.assign({}, product, { qty: 0 });
        }
        cart.items[product.id].qty = (cart.items[product.id].qty || 0) + 1;
        saveCart();
        renderCart();
    }

    function removeFromCart(id) {
        if (!cart.items[id]) return;
        delete cart.items[id];
        saveCart();
        renderCart();
    }

    function changeQty(id, qty) {
        if (!cart.items[id]) return;
        cart.items[id].qty = Math.max(0, parseInt(qty) || 0);
        if (cart.items[id].qty === 0) delete cart.items[id];
        saveCart();
        renderCart();
    }

    function cartTotal() {
        return Object.values(cart.items).reduce((s,i)=> s + (i.qty * parseFloat(i.price)), 0);
    }

    // --- Render ---
    function renderCart() {
        cartItemsList.innerHTML = '';
        const items = Object.values(cart.items);
        if (items.length === 0) {
            cartItemsList.innerHTML = '<li>Ningún producto en el carrito.</li>';
            cartTotalEl.textContent = formatPrice(0);
            return;
        }
        items.forEach(it => {
            const li = document.createElement('li');
            li.className = 'cart-item';
            li.innerHTML = `
                <img src="${it.image}" alt="${it.name}">
                <div class="item-info">
                    <h4>${it.name}</h4>
                    <div>${formatPrice(it.price)} €</div>
                </div>
                <div class="item-controls">
                    <input class="qty" type="number" min="0" value="${it.qty}" data-id="${it.id}">
                    <button class="remove-item" data-id="${it.id}">Eliminar</button>
                </div>
            `;
            cartItemsList.appendChild(li);
        });
        cartTotalEl.textContent = formatPrice(cartTotal());

        // Attach event listeners for qty inputs and remove buttons
        cartItemsList.querySelectorAll('.qty').forEach(input => {
            input.addEventListener('change', (e) => {
                const id = e.target.dataset.id;
                changeQty(id, e.target.value);
            });
        });

        cartItemsList.querySelectorAll('.remove-item').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = e.target.dataset.id;
                removeFromCart(id);
            });
        });
    }

    // --- UI ---
    function saveCart() {
        if (localStorageAvailable) {
            try {
                localStorage.setItem('killa_cart', JSON.stringify(cart));
            } catch (e) {
                localStorageAvailable = false;
                memoryCart = JSON.stringify(cart);
            }
        } else {
            memoryCart = JSON.stringify(cart);
        }
        updateCartCount();
    }

    function loadCart() {
        if (localStorageAvailable) {
            try {
                const raw = localStorage.getItem('killa_cart');
                if (raw) {
                    cart = JSON.parse(raw);
                }
            } catch (e) {
                localStorageAvailable = false;
                if (memoryCart) cart = JSON.parse(memoryCart);
                else cart = { items: {} };
            }
        } else {
            if (memoryCart) cart = JSON.parse(memoryCart);
            else cart = { items: {} };
        }
    }
    // Load before updating UI
    loadCart();
    updateCartCount();
    renderCart();

    // Solo delegado: máxima compatibilidad
    document.addEventListener('click', function(e) {
        var btn = e.target.closest && e.target.closest('.add-to-cart');
        if (btn) {
            e.preventDefault();
            var id = btn.dataset.id;
            var name = btn.dataset.name;
            var price = btn.dataset.price;
            var image = btn.dataset.image;
            if (!id || !name) return;
            addToCart({ id, name, price, image });
            alert(name + ' añadido al carrito.');
        }
    });

    // Open modal al click en carrito
    if (cartButton) {
        cartButton.addEventListener('click', function(e) { e.preventDefault(); openCart(); });
    }

    // Close modal
    if (cartClose) cartClose.addEventListener('click', function() { closeCart(); });
    var overlay = cartModal ? cartModal.querySelector('.cart-overlay') : null;
    if (overlay) overlay.addEventListener('click', function() { closeCart(); });

    // Modal helpers (ensure exist)
    function openCart() {
        try {
            renderCart();
            if (cartModal) {
                cartModal.classList.remove('hidden');
                cartModal.setAttribute('aria-hidden', 'false');
            }
        } catch (e) {}
    }

    function closeCart() {
        try {
            if (cartModal) {
                cartModal.classList.add('hidden');
                cartModal.setAttribute('aria-hidden', 'true');
            }
        } catch (e) {}
    }

    // Clear & Checkout
    if (clearCartBtn) clearCartBtn.addEventListener('click', function() {
        if (confirm('¿Vaciar todo el carrito?')) clearCart();
    });

    if (checkoutBtn) checkoutBtn.addEventListener('click', function() {
        var total = cartTotal();
        if (total === 0) { alert('Tu carrito está vacío.'); return; }
        if (localStorageAvailable) {
            try {
                localStorage.setItem('killa_checkout', JSON.stringify({ items: cart.items, total: formatPrice(total) }));
            } catch (e) {
                localStorageAvailable = false;
            }
        } else {
            memoryCart = JSON.stringify({ items: cart.items, total: formatPrice(total) });
        }
        window.location.href = 'checkout.html';
    });

    // Mantener botones de categoría (comportamiento previo)
    var categoryButtons = document.querySelectorAll('.category-btn');
    categoryButtons.forEach(function(button) {
        button.addEventListener('click', function() {
            var category = button.dataset.category;
            if (!category) return;
            alert('Mostrando productos de la categoría: ' + category);
        });
    });
    // Aviso si localStorage no está disponible
    if (!localStorageAvailable) {
        alert('El carrito funcionará solo mientras la página esté abierta. Para guardar productos entre sesiones, abre el sitio con un servidor local.');
    }
});