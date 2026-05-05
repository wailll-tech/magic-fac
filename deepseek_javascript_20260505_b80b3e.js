// === Magic Fac - Application POS (PWA) ===
const APP = (() => {
    // Traductions
    const translations = {
        fr: {
            menu: "Menu", pos: "Point de vente", products: "Produits", reports: "Rapports",
            searchPlaceholder: "Rechercher un produit...", noProducts: "Aucun produit disponible",
            addFromProducts: "Ajoutez des produits depuis l'onglet Produits",
            cart: "Panier", cartEmpty: "Le panier est vide", total: "Total", checkout: "Payer",
            productManagement: "Gestion des produits", addProduct: "Ajouter un produit",
            nameFr: "Nom (Français)", nameAr: "Nom (Arabe)", price: "Prix (DZD)",
            barcode: "Code-barres", save: "Enregistrer", cancel: "Annuler",
            deleteProduct: "Supprimer ce produit", dailySales: "Rapport journalier",
            transactions: "Transactions", totalRevenue: "Revenu total",
            noSales: "Aucune vente pour cette date", receipt: "Reçu", print: "Imprimer",
            close: "Fermer", scanBarcode: "Scanner un code-barres", addToCart: "Ajouter au panier",
            delete: "Supprimer", edit: "Modifier", qty: "Qté"
        },
        ar: {
            menu: "القائمة", pos: "نقطة البيع", products: "المنتجات", reports: "التقارير",
            searchPlaceholder: "ابحث عن منتج...", noProducts: "لا توجد منتجات",
            addFromProducts: "أضف منتجات من علامة المنتجات", cart: "السلة",
            cartEmpty: "السلة فارغة", total: "المجموع", checkout: "الدفع",
            productManagement: "إدارة المنتجات", addProduct: "إضافة منتج",
            nameFr: "الاسم (فرنسي)", nameAr: "الاسم (عربي)", price: "السعر (دج)",
            barcode: "الباركود", save: "حفظ", cancel: "إلغاء", deleteProduct: "حذف المنتج",
            dailySales: "التقرير اليومي", transactions: "المعاملات", totalRevenue: "الإيرادات",
            noSales: "لا توجد مبيعات اليوم", receipt: "الإيصال", print: "طباعة",
            close: "إغلاق", scanBarcode: "مسح الباركود", addToCart: "أضف للسلة",
            delete: "حذف", edit: "تعديل", qty: "الكمية"
        }
    };

    let currentLang = localStorage.getItem('lang') || 'fr';
    let products = JSON.parse(localStorage.getItem('magic_fac_products')) || [];
    let cart = [];
    let dailySales = JSON.parse(localStorage.getItem('magic_fac_sales')) || {};
    let html5QrScanner = null;

    // Helpers
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    function translate(key) {
        return translations[currentLang]?.[key] || key;
    }

    function updateUITranslations() {
        document.documentElement.lang = currentLang;
        document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
        document.body.classList.toggle('rtl', currentLang === 'ar');
        $$('[data-translate]').forEach(el => el.textContent = translate(el.dataset.translate));
        $$('[data-translate-placeholder]').forEach(el => el.placeholder = translate(el.dataset.translatePlaceholder));
        document.title = 'Magic Fac';
        // Mettre à jour les designs si nécessaire
    }

    function showToast(msg) {
        const toast = $('#toast');
        toast.textContent = msg;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 2500);
    }

    // Stockage
    function saveProducts() {
        localStorage.setItem('magic_fac_products', JSON.stringify(products));
    }
    function saveSales() {
        localStorage.setItem('magic_fac_sales', JSON.stringify(dailySales));
    }

    // Navigation
    function setActiveView(viewId) {
        $$('.view').forEach(v => v.classList.remove('active'));
        $(`#${viewId}View`).classList.add('active');
        $$('.drawer-item').forEach(i => i.classList.remove('active'));
        const navItem = document.querySelector(`.drawer-item[data-view="${viewId}"]`);
        if (navItem) navItem.classList.add('active');
        $('#drawer').classList.remove('open');
    }

    // Rendu produits POS
    function renderPOSProducts(filter = '') {
        const grid = $('#productGridContainer');
        const filtered = products.filter(p => {
            const term = filter.toLowerCase();
            return (p.nameFr?.toLowerCase().includes(term) || p.nameAr?.includes(term) || p.barcode?.includes(term));
        });
        if (filtered.length === 0) {
            grid.innerHTML = `<div class="empty-state"><div class="empty-icon">🔍</div><p>${translate('noProducts')}</p></div>`;
        } else {
            grid.innerHTML = filtered.map(p => `
                <div class="product-card" data-id="${p.id}">
                    <div class="product-avatar">${(p.nameFr || p.nameAr || 'P')[0].toUpperCase()}</div>
                    <div class="product-name">${currentLang==='ar' ? p.nameAr : p.nameFr}</div>
                    <div class="product-price">${p.price} DZD</div>
                </div>
            `).join('');
        }
    }

    // Ajout au panier
    function addToCart(productId) {
        const product = products.find(p => p.id === productId);
        if (!product) return;
        const existing = cart.find(item => item.id === productId);
        if (existing) {
            existing.qty += 1;
        } else {
            cart.push({ ...product, qty: 1 });
        }
        renderCart();
    }

    function renderCart() {
        const container = $('#cartItemsContainer');
        const emptyHint = $('#cartEmptyHint');
        const count = $('#cartItemCount');
        const totalDisplay = $('#cartTotalDisplay');
        const checkoutBtn = $('#checkoutButton');

        if (cart.length === 0) {
            container.innerHTML = '';
            emptyHint.classList.remove('hidden');
            checkoutBtn.disabled = true;
        } else {
            emptyHint.classList.add('hidden');
            container.innerHTML = cart.map(item => `
                <div class="cart-item">
                    <span class="cart-item-name">${currentLang==='ar' ? item.nameAr : item.nameFr}</span>
                    <div class="cart-item-qty">
                        <button class="qty-btn" data-action="dec" data-id="${item.id}">−</button>
                        <span>${item.qty}</span>
                        <button class="qty-btn" data-action="inc" data-id="${item.id}">+</button>
                    </div>
                    <span class="cart-item-price">${(item.price * item.qty)} DZD</span>
                    <button class="qty-btn" data-action="remove" data-id="${item.id}">🗑️</button>
                </div>
            `).join('');
            checkoutBtn.disabled = false;
        }

        const total = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
        totalDisplay.textContent = `${total} DZD`;
        count.textContent = cart.length;
    }

    function updateCartItem(id, action) {
        if (action === 'inc') {
            const item = cart.find(i => i.id === id);
            if (item) item.qty += 1;
        } else if (action === 'dec') {
            const item = cart.find(i => i.id === id);
            if (item && item.qty > 1) item.qty -= 1;
            else cart = cart.filter(i => i.id !== id);
        } else if (action === 'remove') {
            cart = cart.filter(i => i.id !== id);
        }
        renderCart();
    }

    function checkout() {
        if (cart.length === 0) return;
        const total = cart.reduce((sum, i) => sum + (i.price * i.qty), 0);
        const now = new Date();
        const dateKey = now.toISOString().split('T')[0];
        const transaction = {
            id: Date.now(),
            items: [...cart],
            total,
            timestamp: now.toISOString()
        };

        if (!dailySales[dateKey]) dailySales[dateKey] = [];
        dailySales[dateKey].push(transaction);
        saveSales();

        // Afficher reçu
        showReceipt(transaction);
        cart = [];
        renderCart();
        showToast('✅ Vente enregistrée');
    }

    function showReceipt(transaction) {
        const content = $('#receiptContent');
        const date = new Date(transaction.timestamp).toLocaleString(currentLang === 'ar' ? 'ar-DZ' : 'fr-DZ');
        content.innerHTML = `
            <div style="text-align: center; font-weight: bold; margin-bottom: 0.5rem;">Magic Fac</div>
            <div style="text-align: center; font-size: 0.9rem;">${date}</div>
            <hr>
            ${transaction.items.map(i => `<div>${i.nameFr} x${i.qty} - ${i.price * i.qty} DZD</div>`).join('')}
            <hr>
            <div style="font-weight: bold; text-align: right;">Total: ${transaction.total} DZD</div>
        `;
        $('#receiptModal').classList.add('active');
    }

    // Gestion produits
    function openProductForm(product = null) {
        $('#productForm').reset();
        $('#editProductId').value = product ? product.id : '';
        $('#nameFrInput').value = product ? product.nameFr : '';
        $('#nameArInput').value = product ? product.nameAr : '';
        $('#priceInput').value = product ? product.price : '';
        $('#barcodeInput').value = product ? product.barcode : '';
        $('#productFormTitle').textContent = product ? (currentLang === 'ar' ? 'تعديل منتج' : 'Modifier un produit') : translate('addProduct');
        $('#deleteProductBtn').classList.toggle('hidden', !product);
        $('#productFormModal').classList.add('active');
    }

    function saveProduct(e) {
        e.preventDefault();
        const id = $('#editProductId').value || Date.now().toString();
        const nameFr = $('#nameFrInput').value.trim();
        const nameAr = $('#nameArInput').value.trim();
        const price = parseFloat($('#priceInput').value);
        const barcode = $('#barcodeInput').value.trim();

        if (!nameFr || !nameAr || isNaN(price)) return;

        const existingIndex = products.findIndex(p => p.id === id);
        const product = { id, nameFr, nameAr, price, barcode };
        if (existingIndex >= 0) products[existingIndex] = product;
        else products.push(product);
        saveProducts();
        closeModal('productFormModal');
        renderPOSProducts();
        renderProductList();
        showToast('✅ Produit enregistré');
    }

    function deleteProduct() {
        const id = $('#editProductId').value;
        if (!id) return;
        products = products.filter(p => p.id !== id);
        saveProducts();
        closeModal('productFormModal');
        renderPOSProducts();
        renderProductList();
        showToast('🗑️ Produit supprimé');
    }

    function renderProductList(filter = '') {
        const container = $('#productsListContainer');
        const term = filter.toLowerCase();
        const filtered = products.filter(p => p.nameFr.toLowerCase().includes(term) || p.nameAr.includes(term));
        if (filtered.length === 0) {
            container.innerHTML = `<div class="empty-state"><div class="empty-icon">📦</div><p>${translate('noProducts')}</p></div>`;
        } else {
            container.innerHTML = filtered.map(p => `
                <div class="product-list-item">
                    <div class="product-list-info">
                        <strong>${currentLang==='ar' ? p.nameAr : p.nameFr}</strong>
                        <div>${p.price} DZD</div>
                        ${p.barcode ? `<small>${p.barcode}</small>` : ''}
                    </div>
                    <div class="product-list-actions">
                        <button class="btn-primary edit-product" data-id="${p.id}">✏️</button>
                        <button class="btn-danger delete-product-direct" data-id="${p.id}">🗑️</button>
                    </div>
                </div>
            `).join('');
        }
    }

    // Rapports
    function renderReport() {
        const dateInput = $('#reportDateInput');
        const date = dateInput.value || new Date().toISOString().split('T')[0];
        dateInput.value = date;
        const salesOfDay = dailySales[date] || [];
        $('#reportTransactionCount').textContent = salesOfDay.length;
        const total = salesOfDay.reduce((s, t) => s + t.total, 0);
        $('#reportTotalRevenue').textContent = `${total} DZD`;

        const list = $('#reportTransactionsList');
        if (salesOfDay.length === 0) {
            list.innerHTML = `<div class="empty-state"><p>${translate('noSales')}</p></div>`;
        } else {
            list.innerHTML = salesOfDay.map(t => `
                <div class="report-item">
                    <div>${new Date(t.timestamp).toLocaleTimeString()}</div>
                    <div>${t.items.length} articles - ${t.total} DZD</div>
                </div>
            `).join('');
        }
    }

    // Scanner
    function startScanner() {
        const readerEl = $('#reader');
        readerEl.innerHTML = '';
        html5QrScanner = new Html5Qrcode("reader");
        html5QrScanner.start(
            { facingMode: "environment" },
            { fps: 10, qrbox: 250 },
            (decodedText) => {
                handleBarcodeScanned(decodedText);
                stopScanner();
                closeModal('scannerModal');
            },
            (error) => {}
        ).catch(err => {
            showToast("Erreur caméra: " + err.message);
        });
    }

    function stopScanner() {
        if (html5QrScanner) {
            html5QrScanner.stop().catch(()=>{});
            html5QrScanner = null;
        }
    }

    function handleBarcodeScanned(code) {
        const product = products.find(p => p.barcode === code);
        if (product) {
            addToCart(product.id);
            showToast(`🛒 ${product.nameFr} ajouté`);
        } else {
            showToast("❌ Produit non trouvé avec ce code");
        }
    }

    function closeModal(modalId) {
        $(`#${modalId}`).classList.remove('active');
        if (modalId === 'scannerModal') stopScanner();
    }

    function openModal(modalId) {
        $(`#${modalId}`).classList.add('active');
    }

    // Initialisation
    function init() {
        updateUITranslations();
        renderPOSProducts();
        renderCart();
        renderProductList();
        renderReport();
        $('#reportDateInput').valueAsDate = new Date();

        // Langue
        $('#langToggle').addEventListener('click', () => {
            currentLang = currentLang === 'fr' ? 'ar' : 'fr';
            localStorage.setItem('lang', currentLang);
            updateUITranslations();
            renderPOSProducts($('#productSearchInput').value);
            renderProductList($('#productListSearch').value);
            renderReport();
            $('#langDisplay').textContent = currentLang === 'fr' ? 'AR' : 'FR';
        });

        // Drawer
        $('#menuToggle').addEventListener('click', () => $('#drawer').classList.add('open'));
        $('#closeDrawer, #drawerBackdrop').addEventListener('click', () => $('#drawer').classList.remove('open'));

        // Navigation
        $$('.drawer-item').forEach(item => {
            item.addEventListener('click', () => setActiveView(item.dataset.view));
        });

        // POS search
        $('#productSearchInput').addEventListener('input', (e) => renderPOSProducts(e.target.value));
        $('#clearSearchBtn').addEventListener('click', () => {
            $('#productSearchInput').value = '';
            renderPOSProducts();
        });

        // Clic produit POS
        $('#productGridContainer').addEventListener('click', (e) => {
            const card = e.target.closest('.product-card');
            if (card) addToCart(card.dataset.id);
        });

        // Cart actions
        $('#cartItemsContainer').addEventListener('click', (e) => {
            const btn = e.target.closest('button');
            if (!btn) return;
            const action = btn.dataset.action;
            const id = btn.dataset.id;
            updateCartItem(id, action);
        });

        $('#checkoutButton').addEventListener('click', checkout);

        // Scanner modal
        $('#openScannerBtn').addEventListener('click', () => {
            openModal('scannerModal');
            startScanner();
        });
        $('#scannerModal .close-modal').addEventListener('click', () => closeModal('scannerModal'));
        $('#submitManualBarcode').addEventListener('click', () => {
            handleBarcodeScanned($('#manualBarcodeInput').value.trim());
            closeModal('scannerModal');
        });

        // Product form
        $('#addProductBtn').addEventListener('click', () => openProductForm());
        $('#productForm').addEventListener('submit', saveProduct);
        $('#cancelProductBtn').addEventListener('click', () => closeModal('productFormModal'));
        $('#deleteProductBtn').addEventListener('click', deleteProduct);
        $('#productFormModal .close-modal').addEventListener('click', () => closeModal('productFormModal'));

        // Product list actions
        $('#productsListContainer').addEventListener('click', (e) => {
            const editBtn = e.target.closest('.edit-product');
            const deleteBtn = e.target.closest('.delete-product-direct');
            if (editBtn) {
                const product = products.find(p => p.id === editBtn.dataset.id);
                if (product) openProductForm(product);
            }
            if (deleteBtn) {
                products = products.filter(p => p.id !== deleteBtn.dataset.id);
                saveProducts();
                renderProductList();
                renderPOSProducts();
                showToast('🗑️ Produit supprimé');
            }
        });

        $('#productListSearch').addEventListener('input', (e) => renderProductList(e.target.value));

        // Reports
        $('#refreshReportBtn').addEventListener('click', renderReport);
        $('#reportDateInput').addEventListener('change', renderReport);

        // Receipt
        $('#printReceiptBtn').addEventListener('click', () => window.print());
        $('#receiptModal .close-modal').addEventListener('click', () => closeModal('receiptModal'));
        $('#closeReceiptAfterBtn').addEventListener('click', () => closeModal('receiptModal'));

        // Fermer modales backdrop
        document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
            backdrop.addEventListener('click', () => {
                const modal = backdrop.closest('.modal');
                if (modal) modal.classList.remove('active');
                stopScanner();
            });
        });

        // Enregistrement Service Worker
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('service-worker.js');
        }
    }

    return { init };
})();

document.addEventListener('DOMContentLoaded', APP.init);