document.addEventListener('DOMContentLoaded', () => {
    let allBearings = [];
    let filteredBearings = [];
    let currentPage = 1;
    const itemsPerPage = 50;

    // DOM Elements
    const tbody = document.getElementById('catalogTbody');
    const mobileList = document.getElementById('mobileCardList');

    // Base URL resolution helper to prevent pushState URL mutation from breaking image sources
    let initialBaseUrl = window.location.href;
    if (initialBaseUrl.includes('/products/')) {
        initialBaseUrl = initialBaseUrl.split('/products/')[0];
        if (!initialBaseUrl.endsWith('/')) initialBaseUrl += '/';
    } else {
        initialBaseUrl = initialBaseUrl.substring(0, initialBaseUrl.lastIndexOf('/') + 1);
    }

    function getAssetUrl(relativePath) {
        const cleanPath = relativePath.replace(/^(\.\/|\/)+/, '');
        try {
            return new URL(cleanPath, initialBaseUrl).href;
        } catch (e) {
            return './' + cleanPath;
        }
    }
    const resultCount = document.getElementById('resultCount');
    const searchInput = document.getElementById('searchInput');
    const brandButtons = document.querySelectorAll('.brand-filter-btn');
    const modal = document.getElementById('detailsModal');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const paginationContainers = document.querySelectorAll('.pagination');
    const categoryFilterGroup = document.getElementById('categoryFilterGroup');
    const categoryDropdown = document.getElementById('categoryDropdown');
    const categoryDropdownBtn = document.getElementById('categoryDropdownBtn');
    const categoryDropdownText = document.getElementById('categoryDropdownText');
    const categoryFilterList = document.getElementById('categoryFilterList');

    // Close Modal Listeners
    if (closeModalBtn) {
        closeModalBtn.addEventListener('click', () => {
            if (modal) modal.classList.remove('active');
            document.body.style.overflow = '';
        });
    }

    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('active');
                document.body.style.overflow = '';
            }
        });
    }

    // Initial Skeleton Loader
    showSkeletons();

    // 2-Tier High-Performance Loading Strategy
    let isFullDataLoaded = false;
    let fullDataPromise = null;

    function checkSlugRoute() {
        if (window.location.pathname.includes('/products/')) {
            const pathParts = window.location.pathname.split('/products/');
            if (pathParts.length > 1) {
                const targetSlug = pathParts[1].replace(/\/+$/, '').toLowerCase();
                if (targetSlug) {
                    const matchedProd = allBearings.find(x => x.slug === targetSlug || x.oldSlug === targetSlug);
                    if (matchedProd) {
                        openModal(matchedProd);
                        if (targetSlug !== matchedProd.slug && window.location.protocol !== 'file:') {
                            try {
                                history.replaceState(null, '', '/products/' + matchedProd.slug);
                            } catch(e) {}
                        }
                    } else if (!isFullDataLoaded) {
                        loadFullCatalog().then(() => {
                            const found = allBearings.find(x => x.slug === targetSlug || x.oldSlug === targetSlug);
                            if (found) {
                                openModal(found);
                            }
                        });
                    }
                }
            }
        }
    }

    function loadFullCatalog() {
        if (fullDataPromise) return fullDataPromise;
        fullDataPromise = fetch('./data/catalog_search.json?v=2.4')
            .then(res => res.json())
            .then(fullData => {
                isFullDataLoaded = true;
                allBearings = fullData;
                updateCategoryFilter();
                applyFilters();
                checkSlugRoute();
                return fullData;
            })
            .catch(err => {
                console.error('Full catalog load error:', err);
            });
        return fullDataPromise;
    }

    // Tier 1: Instant load of top 100 pre-normalized items (21 KB raw, 1.4 KB gzipped)
    fetch('./data/catalog_initial.json?v=2.4')
        .then(response => response.ok ? response.json() : [])
        .then(initialData => {
            if (!isFullDataLoaded) {
                allBearings = initialData;

                // Handle URL Param
                const urlParams = new URLSearchParams(window.location.search);
                const brandParam = urlParams.get('brand');
                if (brandParam) {
                    brandButtons.forEach(btn => {
                        if (btn.getAttribute('data-brand').toLowerCase() === brandParam.toLowerCase()) {
                            setActiveBrand(btn);
                        }
                    });
                }

                updateCategoryFilter();
                applyFilters();
                checkSlugRoute();
            }
        })
        .catch(err => {
            console.error('Initial data load error:', err);
        });

    // Tier 2: Non-blocking background fetch of complete 69,769 products
    if ('requestIdleCallback' in window) {
        requestIdleCallback(() => { loadFullCatalog(); }, { timeout: 1500 });
    } else {
        setTimeout(loadFullCatalog, 300);
    }

    // Trigger full data load immediately on user interaction
    if (searchInput) {
        searchInput.addEventListener('focus', loadFullCatalog, { once: true });
        searchInput.addEventListener('input', loadFullCatalog, { once: true });
    }
    brandButtons.forEach(btn => {
        btn.addEventListener('mouseenter', loadFullCatalog, { once: true });
        btn.addEventListener('click', loadFullCatalog, { once: true });
    });
    if (categoryDropdownBtn) {
        categoryDropdownBtn.addEventListener('click', loadFullCatalog, { once: true });
    }

    // Event Listeners
    let searchTimeout;
    if (searchInput) {
        searchInput.addEventListener('input', () => {
            // Client-Side Search Rate Limiting check
            let searchHistory = JSON.parse(sessionStorage.getItem('is_searches') || '[]');
            const now = Date.now();
            searchHistory = searchHistory.filter(timestamp => now - timestamp < 60000);
            searchHistory.push(now);
            sessionStorage.setItem('is_searches', JSON.stringify(searchHistory));

            if (searchHistory.length > 20) {
                // Trigger CAPTCHA-like rate limiting warning
                let securityLogs = JSON.parse(localStorage.getItem('is_security_logs') || '[]');
                const alreadyLogged = securityLogs.some(log => log.type === 'Rate Limit Exceeded' && (now - new Date(log.timestamp).getTime() < 10000));
                if (!alreadyLogged) {
                    let logs = JSON.parse(localStorage.getItem('is_security_logs') || '[]');
                    logs.push({
                        timestamp: new Date().toISOString(),
                        type: 'Rate Limit Exceeded',
                        detail: 'Too many search requests per minute',
                        userAgent: navigator.userAgent
                    });
                    localStorage.setItem('is_security_logs', JSON.stringify(logs));
                }
                alert('Rate limit exceeded: Please wait a moment before searching again.');
                return;
            }

            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                currentPage = 1;
                applyFilters();
            }, 150);
        });

        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                performExactSearchRedirect();
            }
        });
    }

    function performExactSearchRedirect() {
        const query = searchInput.value.trim();
        if (!query) return;

        const brands = ['timken', 'dodge', 'rexnord', 'gamet', 'ntn'];
        let detectedBrand = '';
        let cleanQuery = query.toLowerCase();

        brands.forEach(b => {
            if (cleanQuery.includes(b)) {
                detectedBrand = b;
                cleanQuery = cleanQuery.replace(b, '');
            }
        });

        cleanQuery = cleanQuery.replace(/\bbearing\b/g, '')
                               .replace(/\bbearings\b/g, '')
                               .replace(/\bcoupling\b/g, '')
                               .replace(/\bcouplings\b/g, '')
                               .replace(/\bseal\b/g, '')
                               .replace(/\bseals\b/g, '')
                               .trim();

        const normalizedQuery = cleanQuery.replace(/[^a-z0-9]/g, '');
        if (!normalizedQuery) return;

        const match = allBearings.find(b => {
            const matchesPart = b.partNo.toLowerCase().replace(/[^a-z0-9]/g, '') === normalizedQuery;
            if (detectedBrand) {
                return matchesPart && b.brand.toLowerCase() === detectedBrand;
            }
            return matchesPart;
        });

        if (match) {
            window.location.href = `/${match.brand.toLowerCase()}/${encodeURIComponent(match.partNo)}`;
        } else {
            applyFilters();
        }
    }

    brandButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            setActiveBrand(btn);
            currentPage = 1;
            showSkeletons();
            
            // Mobile Specific Behavior
            if (window.innerWidth < 768) {
                const selectedBrand = btn.getAttribute('data-brand');
                if (selectedBrand !== 'All') {
                    // Open the category popover
                    if (categoryDropdown && !categoryDropdown.classList.contains('open')) {
                        categoryDropdown.classList.add('open');
                        if (categoryDropdownBtn) categoryDropdownBtn.setAttribute('aria-expanded', 'true');
                        const icon = categoryDropdownBtn ? categoryDropdownBtn.querySelector('i') : null;
                        if (icon) icon.style.transform = 'rotate(180deg)';
                    }
                    
                    // Gently ensure category popover is in view only if offscreen
                    if (categoryFilterGroup) {
                        const rect = categoryFilterGroup.getBoundingClientRect();
                        if (rect.top < 68 || rect.bottom > window.innerHeight - 140) {
                            setTimeout(() => {
                                categoryFilterGroup.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                            }, 80);
                        }
                    }
                } else {
                    // Close if "All Brands" is selected
                     if (categoryDropdown && categoryDropdown.classList.contains('open')) {
                        categoryDropdown.classList.remove('open');
                        if (categoryDropdownBtn) categoryDropdownBtn.setAttribute('aria-expanded', 'false');
                        const icon = categoryDropdownBtn ? categoryDropdownBtn.querySelector('i') : null;
                        if (icon) icon.style.transform = 'rotate(0deg)';
                    }
                }
            }

            setTimeout(applyFilters, 300); // Small delay for UX feel
        });
    });

    function closeModalAction() {
        if (modal) {
            modal.classList.remove('active');
            document.body.style.overflow = '';
            if (window.location.protocol !== 'file:') {
                try {
                    history.pushState(null, '', window.location.pathname.includes('products.html') ? window.location.pathname + window.location.search : '/products.html');
                } catch(e) {}
            }
        }
    }

    window.addEventListener('popstate', () => {
        if (modal && modal.classList.contains('active')) {
            modal.classList.remove('active');
            document.body.style.overflow = '';
        }
    });

    if (closeModalBtn) {
        closeModalBtn.addEventListener('click', closeModalAction);
    }

    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeModalAction();
            }
        });
    }

    if (categoryDropdownBtn) {
        categoryDropdownBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = categoryDropdown.classList.toggle('open');
            categoryDropdownBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
            const icon = categoryDropdownBtn.querySelector('i');
            if (icon) {
                icon.style.transform = isOpen ? 'rotate(180deg)' : 'rotate(0deg)';
            }
        });
    }

    // Close dropdown on click outside
    document.addEventListener('click', (e) => {
        if (categoryDropdown && categoryDropdown.classList.contains('open') && !categoryDropdown.contains(e.target)) {
            categoryDropdown.classList.remove('open');
            if (categoryDropdownBtn) categoryDropdownBtn.setAttribute('aria-expanded', 'false');
            const icon = categoryDropdownBtn ? categoryDropdownBtn.querySelector('i') : null;
            if (icon) icon.style.transform = 'rotate(0deg)';
        }
    });

    // Window resize handler to switch views
    window.addEventListener('resize', () => {
        renderResults();
    });

    // Helper Functions
    function setActiveBrand(targetBtn) {
        brandButtons.forEach(btn => btn.classList.remove('active'));
        targetBtn.classList.add('active');
        updateCategoryFilter();
    }

    function showSkeletons() {
        if (tbody) {
            tbody.innerHTML = '';
            for (let i = 0; i < 7; i++) {
                const tr = document.createElement('tr');
                tr.className = 'skeleton-row';
                tr.innerHTML = '<td colspan="5"></td>';
                tbody.appendChild(tr);
            }
        }
        if (mobileList) {
            mobileList.innerHTML = '';
            for (let i = 0; i < 6; i++) {
                const div = document.createElement('div');
                div.className = 'skeleton-card skeleton-card-catalog';
                mobileList.appendChild(div);
            }
        }
    }

    function updateDropdownText() {
        if (!categoryFilterList || !categoryDropdownText) return;
        const checkedCount = categoryFilterList.querySelectorAll('input[type="checkbox"]:checked').length;
        if (checkedCount === 0) {
            categoryDropdownText.textContent = 'Select Categories...';
        } else if (checkedCount === 1) {
            categoryDropdownText.textContent = '1 Category Selected';
        } else {
            categoryDropdownText.textContent = `${checkedCount} Categories Selected`;
        }
    }

    function updateCategoryFilter() {
        const activeBtn = document.querySelector('.brand-filter-btn.active');
        const selectedBrand = activeBtn ? activeBtn.getAttribute('data-brand') : 'All';

        let availableBearings = allBearings;
        if (selectedBrand !== 'All') {
            availableBearings = allBearings.filter(b => b.brand === selectedBrand);
        }

        // Extract categories and counts
        const categoryCounts = {};
        let hasCategories = false;
        availableBearings.forEach(b => {
            if (b.category) {
                hasCategories = true;
                categoryCounts[b.category] = (categoryCounts[b.category] || 0) + 1;
            }
        });

        if (!hasCategories || Object.keys(categoryCounts).length === 0) {
            if (categoryFilterGroup) categoryFilterGroup.style.display = 'none';
            return;
        }

        if (categoryFilterGroup) {
            categoryFilterGroup.style.display = 'block';
            // if (activeBtn) {
            //     activeBtn.after(categoryFilterGroup);
            // }
        }

        if (categoryFilterList) {
            categoryFilterList.innerHTML = '';
            
            // Sort categories alphabetically
            const sortedCategories = Object.keys(categoryCounts).sort();
            
            sortedCategories.forEach((cat, idx) => {
                const count = categoryCounts[cat];
                const cbId = `cat-cb-${idx}-${cat.replace(/[^a-z0-9]/gi, '-').toLowerCase()}`;
                const label = document.createElement('label');
                label.className = 'checkbox-item';
                label.setAttribute('for', cbId);
                
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.id = cbId;
                checkbox.value = cat;
                checkbox.setAttribute('aria-label', `${cat} (${count} products)`);
                checkbox.addEventListener('change', () => {
                    updateDropdownText();
                    currentPage = 1;
                    applyFilters();
                });
                
                const textSpan = document.createElement('span');
                textSpan.style.flex = '1';
                textSpan.style.paddingTop = '1px';
                textSpan.textContent = cat;
                
                const countSpan = document.createElement('span');
                countSpan.className = 'checkbox-count';
                countSpan.textContent = `(${count})`;
                countSpan.style.whiteSpace = 'nowrap';
                countSpan.style.paddingTop = '2px';
                
                label.appendChild(checkbox);
                label.appendChild(textSpan);
                label.appendChild(countSpan);
                
                categoryFilterList.appendChild(label);
            });
            updateDropdownText();
        }
    }

    function applyFilters() {
        const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
        const activeBtn = document.querySelector('.brand-filter-btn.active');
        const selectedBrand = activeBtn ? activeBtn.getAttribute('data-brand') : 'All';

        // Get selected categories
        const selectedCategories = [];
        if (categoryFilterList) {
            const checkboxes = categoryFilterList.querySelectorAll('input[type="checkbox"]:checked');
            checkboxes.forEach(cb => selectedCategories.push(cb.value));
        }

        // Dimension Search Regex
        const dimMatch = query.match(/(\d+\.?\d*)\s*[x\*×]\s*(\d+\.?\d*)\s*(?:[x\*×]\s*(\d+\.?\d*))?/);

        filteredBearings = allBearings.filter(b => {
            if (selectedBrand !== 'All' && b.brand !== selectedBrand) return false;

            if (selectedCategories.length > 0) {
                if (!b.category || !selectedCategories.includes(b.category)) return false;
            }

            if (!query) return true;

            if (dimMatch) {
                const bBore = String(b.bore);
                const bOd = String(b.od);
                const bWidth = String(b.width);
                if (dimMatch[1] && !bBore.startsWith(dimMatch[1])) return false;
                if (dimMatch[2] && !bOd.startsWith(dimMatch[2])) return false;
                if (dimMatch[3] && !bWidth.startsWith(dimMatch[3])) return false;
                return true;
            }

            // Check Part Number and Type first
            const matchesText = String(b.partNo).toLowerCase().includes(query) || 
                               String(b.type).toLowerCase().includes(query);
            
            if (matchesText) return true;

            // If numeric, also check dimensions and other numeric fields
            if (!isNaN(query)) {
                const n = parseFloat(query);
                return parseFloat(b.bore) === n || 
                       parseFloat(b.od) === n || 
                       parseFloat(b.width) === n || 
                       parseFloat(b.cLoad) === n || 
                       parseFloat(b.weight) === n;
            }

            return false;
        });

        renderResults();
    }

    function renderResults() {
        renderTable();
        renderMobileCards();
    }

    function getExtraSpecs(b) {
        const excluded = ['partNo', 'brand', 'subBrand', 'Brand Line', 'bore', 'od', 'width', 'cLoad', 'c0Load', 'weight', 'category', 'type', 'slug', 'oldSlug', 'img', 'title', 'Image URL', 'Part Number', 'Brand', 'Housing Type', 'Product Family', 'Shaft Diameter (mm)', 'Catalog Page', 'Catalog Page(s)', 'CATALOG PAGE', 'CATALOG PAGE(S)'];
        const specs = [];
        
        const priorityKeys = [
            'Housing Style', 
            'Housing Material', 
            'Sealing', 
            'Misalignment Capability',
            'Relubricatable',
            'Frame Bolt Hole Spacing',
            'Base to Centerline Height',
            'Adjust.'
        ];

        priorityKeys.forEach(k => {
            if (b[k] && b[k] !== '-' && b[k] !== 'None') {
                specs.push({ key: k, val: b[k] });
            }
        });

        Object.keys(b).forEach(k => {
            if (!excluded.includes(k) && !priorityKeys.includes(k) && b[k] && b[k] !== '-' && b[k] !== 'None' && typeof b[k] !== 'object') {
                specs.push({ key: k, val: b[k] });
            }
        });

        return specs;
    }

    function buildProductDisplayInfo(b) {
        const productName = (b.type && b.type !== '-')
            ? b.type
            : ((b.category && b.category !== '-') ? b.category : 'Industrial Bearing');
        const brandName = (b.brand && b.brand !== '-') ? b.brand : 'Indian Sales';
        const subBrandName = (b.subBrand && b.subBrand !== '-' && b.subBrand !== brandName) ? b.subBrand : '';
        const categoryName = (b.category && b.category !== '-') ? b.category : '';

        const metaParts = [brandName];
        if (subBrandName) metaParts.push(subBrandName);
        if (categoryName) metaParts.push(categoryName);

        return {
            productName,
            brandName,
            categoryName,
            metaText: metaParts.join(' · ')
        };
    }

    function renderTable() {
        if (!tbody) return;
        tbody.innerHTML = '';

        const thDim = document.getElementById('thDim');
        const thLoad = document.getElementById('thLoad');
        const thWeight = document.getElementById('thWeight');

        const activeBtn = document.querySelector('.brand-filter-btn.active');
        const selectedBrand = activeBtn ? activeBtn.getAttribute('data-brand') : 'All';

        if (thDim && thLoad && thWeight) {
            if (selectedBrand === 'Rexnord') {
                thDim.innerHTML = 'SPECIFICATION';
                thLoad.innerHTML = 'MATERIAL / DETAILS';
                thWeight.innerHTML = 'SUB BRAND';
            } else {
                thDim.innerHTML = 'DIMENSIONS <small>(MM)</small>';
                thLoad.innerHTML = 'LOAD <small>(KN)</small>';
                thWeight.innerHTML = 'SUB BRAND / WEIGHT';
            }
        }

        const totalItems = filteredBearings.length;
        if (resultCount) resultCount.textContent = totalItems.toLocaleString();

        if (totalItems === 0) {
            tbody.innerHTML = `<tr><td colspan="5" class="text-center" style="padding: 40px;">No products found matching your search criteria.</td></tr>`;
            renderPagination(0);
            return;
        }

        const totalPages = Math.ceil(totalItems / itemsPerPage);
        if (currentPage > totalPages) currentPage = totalPages || 1;
        
        const start = (currentPage - 1) * itemsPerPage;
        const pageData = filteredBearings.slice(start, start + itemsPerPage);

        pageData.forEach((b, i) => {
            const tr = document.createElement('tr');
            
            const hasDims = (b.bore && b.bore !== '-') || (b.od && b.od !== '-') || (b.width && b.width !== '-');
            const displayCLoad = formatLoad(b.cLoad, b.brand);
            const displayC0Load = formatLoad(b.c0Load, b.brand);
            const hasLoad = (displayCLoad && displayCLoad !== '-') || (displayC0Load && displayC0Load !== '-');
            const displayWeight = (b.weight && b.weight !== '-') ? `${b.weight} kg` : null;

            const extraSpecs = getExtraSpecs(b);

            // Column 2: Dimensions or Primary Spec
            let dimCellHtml = '';
            if (hasDims) {
                dimCellHtml = `
                    <strong>${b.bore} × ${b.od} × ${b.width}</strong>
                    <span class="cell-sub">Bore × OD × Width</span>
                `;
            } else if (extraSpecs.length > 0) {
                dimCellHtml = `
                    <strong>${extraSpecs[0].val}</strong>
                    <span class="cell-sub">${extraSpecs[0].key}</span>
                `;
            } else {
                dimCellHtml = `
                    <strong>${b.type || b.category || 'Standard Product'}</strong>
                    <span class="cell-sub">Product Type</span>
                `;
            }

            // Column 3: Dynamic/Static Load or Secondary Spec
            let loadCellHtml = '';
            if (hasLoad) {
                loadCellHtml = `
                    <div class="load-container">
                        <div class="load-badge">
                            <span class="load-num">${displayCLoad}</span>
                            <span class="load-lbl">DYNAMIC</span>
                        </div>
                        <div class="load-badge">
                            <span class="load-num">${displayC0Load}</span>
                            <span class="load-lbl">STATIC</span>
                        </div>
                    </div>
                `;
            } else {
                const secSpec = !hasDims ? extraSpecs[1] : extraSpecs[0];
                if (secSpec) {
                    loadCellHtml = `
                        <div class="load-badge" style="background: rgba(0, 75, 141, 0.05); border: 1px solid rgba(0, 75, 141, 0.12); padding: 5px 10px; border-radius: 6px; display: inline-block;">
                            <span style="font-weight: 600; color: #004b8d; display: block; font-size: 13px; font-family: var(--font-heading);">${secSpec.val}</span>
                            <span style="font-size: 10px; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px;">${secSpec.key}</span>
                        </div>
                    `;
                } else if (b.type && b.type !== '-') {
                    loadCellHtml = `
                        <span class="cell-sub" style="font-size: 12px; color: #475569; font-weight: 500;">${b.type}</span>
                    `;
                } else {
                    loadCellHtml = `
                        <span class="cell-sub" style="font-size: 12px; color: #94a3b8;">-</span>
                    `;
                }
            }

            // Column 4: Sub Brand or Weight
            let weightCellHtml = '';
            if (b.subBrand && b.subBrand !== '-' && b.subBrand !== b.brand) {
                weightCellHtml = `<strong style="color: #0f172a; font-size: 13px; font-weight: 600;">${b.subBrand}</strong><br><span class="cell-sub" style="font-size: 10px;">Sub Brand</span>`;
            } else if (displayWeight) {
                weightCellHtml = displayWeight;
            } else {
                weightCellHtml = `<span style="font-size: 13px; color: #64748b;">${b.subBrand || '-'}</span>`;
            }

            const info = buildProductDisplayInfo(b);

            tr.innerHTML = `
                <td class="col-part">
                    <strong class="part-number">${b.partNo}</strong>
                    <span class="cell-product-name">${info.productName}</span>
                    <span class="cell-sub">${info.metaText}</span>
                </td>
                <td class="col-dim">
                    ${dimCellHtml}
                </td>
                <td class="col-load">
                    ${loadCellHtml}
                </td>
                <td class="col-weight">${weightCellHtml}</td>
                <td class="col-action">
                    <a href="/products/${generateSlug(b)}" class="btn btn-secondary btn-full view-details" data-index="${start + i}">View Details</a>
                </td>
            `;
            tbody.appendChild(tr);
        });

        tbody.querySelectorAll('.view-details').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                openModal(filteredBearings[btn.getAttribute('data-index')]);
            });
        });

        renderPagination(totalPages);
    }

    function renderMobileCards() {
        if (!mobileList) return;
        mobileList.innerHTML = '';

        const totalItems = filteredBearings.length;
        if (resultCount) resultCount.textContent = totalItems.toLocaleString();

        if (totalItems === 0) {
            mobileList.innerHTML = `<div class="text-center" style="padding: 30px; color: var(--color-text-muted); font-size: 13px;">No products found.</div>`;
            renderPagination(0);
            return;
        }

        const totalPages = Math.ceil(totalItems / itemsPerPage);
        if (currentPage > totalPages) currentPage = totalPages || 1;
        
        const start = (currentPage - 1) * itemsPerPage;
        const pageData = filteredBearings.slice(start, start + itemsPerPage);

        pageData.forEach((b, i) => {
            const div = document.createElement('div');
            div.className = 'product-card product-card-catalog';
            
            const info = buildProductDisplayInfo(b);

            div.innerHTML = `
                <div class="card-body">
                    <div class="card-part-no">${b.partNo}</div>
                    <div class="card-product-name">${info.productName}</div>
                    <div class="card-meta">${info.metaText}</div>
                </div>
                <div class="card-actions">
                    <a href="/products/${generateSlug(b)}" class="btn btn-secondary view-details" data-index="${start + i}">View Details</a>
                </div>
            `;
            mobileList.appendChild(div);
        });

        mobileList.querySelectorAll('.view-details').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                openModal(filteredBearings[btn.getAttribute('data-index')]);
            });
        });

        if (window.indianSalesMotion) {
            window.indianSalesMotion.revealList(mobileList);
        }

        renderPagination(totalPages);
    }

    function generateSlug(b) {
        if (!b) return '';
        if (b.slug) return b.slug;
        const partNo = String(b.partNo || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        const brand = String(b.brand || 'premium').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        return `${partNo}-${brand}`;
    }

    function formatLoad(val, brand) {
        if (val === '-' || val === undefined || val === null || val === '') return '-';
        let num = parseFloat(val);
        if (isNaN(num)) return val;
        
        // Normalize: if num > 500, it's likely N, convert to kN
        // Prompt says: "Dodge JSON stores cLoad in kN, others in N. Normalize display: convert N to kN"
        if (brand === 'Dodge') return num.toFixed(1);
        
        // Timken Ball is also likely in kN already based on previous inspection
        if (num > 500) {
            return (num / 1000).toFixed(1);
        }
        return num.toFixed(1);
    }

    function renderPagination(totalPages) {
        paginationContainers.forEach(container => {
            container.innerHTML = '';
            if (totalPages <= 1) return;

            const prev = document.createElement('button');
            prev.className = 'pagination-btn';
            prev.setAttribute('aria-label', 'Previous Page');
            prev.innerHTML = '<i class="fa-solid fa-chevron-left" aria-hidden="true"></i>';
            prev.disabled = currentPage === 1;
            prev.onclick = () => { currentPage--; applyFilters(); window.scrollTo({top: 0}); };

            const info = document.createElement('span');
            info.className = 'pagination-info';
            info.textContent = `Page ${currentPage} of ${totalPages}`;

            const next = document.createElement('button');
            next.className = 'pagination-btn';
            next.setAttribute('aria-label', 'Next Page');
            next.innerHTML = '<i class="fa-solid fa-chevron-right" aria-hidden="true"></i>';
            next.disabled = currentPage === totalPages;
            next.onclick = () => { currentPage++; applyFilters(); window.scrollTo({top: 0}); };

            container.appendChild(prev);
            container.appendChild(info);
            container.appendChild(next);
        });
    }

    const rexnordSpecCache = new Map();

    function getRexnordSpecBucket(partNo) {
        let h = 2166136261;
        const s = String(partNo || '').trim().toUpperCase();
        for (let i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return ((h >>> 0) & 0xff).toString(16).padStart(2, '0');
    }

    async function fetchRexnordSpecs(partNo) {
        const key = String(partNo || '').trim();
        if (!key) return null;
        const bucket = getRexnordSpecBucket(key);
        if (!rexnordSpecCache.has(bucket)) {
            const p = fetch(getAssetUrl(`data/rexnord_specs/${bucket}.json?v=2.4`))
                .then(res => (res.ok ? res.json() : {}))
                .catch(() => ({}));
            rexnordSpecCache.set(bucket, p);
        }
        const map = await rexnordSpecCache.get(bucket);
        if (!map) return null;
        return map[key] || map[key.toUpperCase()] || null;
    }

    function openModal(b) {
        if (!modal) return;
        
        if (window.location.protocol !== 'file:') {
            try {
                history.pushState(null, '', '/products/' + generateSlug(b));
            } catch(e) {}
        }
        
        document.getElementById('modalPartNo').textContent = b.partNo;
        if (b.brand.toLowerCase() === 'rexnord') {
            document.getElementById('modalType').textContent = (b.subBrand && b.subBrand !== b.brand && b.subBrand !== '-') ? `${b.brand} ${b.subBrand} — ${b.type}` : `${b.brand} — ${b.type}`;
        } else {
            document.getElementById('modalType').textContent = (b.subBrand && b.subBrand !== b.brand && b.subBrand !== '-') ? `${b.brand} (${b.subBrand}) — ${b.type}` : `${b.brand} — ${b.type}`;
        }

        // Handle Product Image
        const imgContainer = document.getElementById('modalImageContainer');
        const productImg = document.getElementById('modalProductImage');
        
        if (imgContainer && productImg) {
            const catLower = (b.category || '').toLowerCase();
            const typeLower = (b.type || '').toLowerCase();
            
            // Timken
            const isTimkenBall = b.brand === 'Timken' && (catLower.includes('ball bearing') || typeLower.includes('ball bearing'));
            const isTimkenAP = b.brand === 'Timken' && (catLower.includes('ap bearing') || typeLower.includes('ap bearing'));
            const isTimkenAdapt = b.brand === 'Timken' && (catLower.includes('adapt bearing') || typeLower.includes('adapt bearing'));
            const isTimkenSpherical = b.brand === 'Timken' && (catLower.includes('spherical bearing') || typeLower.includes('spherical bearing') || typeLower.includes('spherical roller'));
            const isTimkenCylindrical = b.brand === 'Timken' && (catLower.includes('cylindrical') || typeLower.includes('cylindrical'));
            const isTimkenThrust = b.brand === 'Timken' && (catLower.includes('thrust bearing') || typeLower.includes('thrust bearing'));
            const isTimkenTapered = b.brand === 'Timken' && (catLower.includes('tapered') || typeLower.includes('tapered'));
            const isTimkenOil = b.brand === 'Timken' && (catLower.includes('oil seal') || typeLower.includes('oil seal') || typeLower.includes('seal'));
            
            // Dodge
            const isDodgeS2000 = b.brand === 'Dodge' && (catLower.includes('s2000') || typeLower.includes('s2000'));
            const isDodgeIP = b.brand === 'Dodge' && (catLower.includes('ip bearing') || typeLower.includes('ip bearing'));
            const isDodgeCoupling = b.brand === 'Dodge' && (catLower.includes('coupling') || typeLower.includes('coupling'));
            const isDodgeBall = b.brand === 'Dodge' && (catLower.includes('ball bearing') || typeLower.includes('ball bearing'));

            // Gamet
            const isGametSingle = b.brand === 'Gamet' && (catLower.includes('single row') || typeLower.includes('single row'));
            const isGametDoubleG = b.brand === 'Gamet' && (catLower.includes('double row g') || typeLower.includes('double row g'));
            const isGametDoubleH = b.brand === 'Gamet' && (catLower.includes('double row h') || typeLower.includes('double row h'));
            const isGametTypeP = b.brand === 'Gamet' && (catLower.includes('type p') || typeLower.includes('p type') || typeLower.includes('p-type') || typeLower.includes('type-p') || typeLower.includes('type p') || typeLower.includes('p type'));
            
            // Rexnord
            const isRexnordBall = b.brand === 'Rexnord' && (catLower.includes('ball bearing') || typeLower.includes('ball bearing'));
            const isRexnordCylindrical = b.brand === 'Rexnord' && (catLower.includes('cylindrical') || typeLower.includes('cylindrical'));
            const isRexnordSleeve = b.brand === 'Rexnord' && (catLower.includes('sleeve') || typeLower.includes('sleeve'));
            const isRexnordFilament = b.brand === 'Rexnord' && (catLower.includes('filament') || typeLower.includes('filament'));
            const isRexnordSpherical = b.brand === 'Rexnord' && (catLower.includes('spherical') || typeLower.includes('spherical'));
            const isRexnordCoupling = b.brand === 'Rexnord' && (catLower.includes('coupling') || typeLower.includes('coupling'));
            
            if (b.brand === 'Rexnord' && b.img) {
                productImg.onerror = () => {
                    productImg.onerror = null;
                    productImg.src = getAssetUrl('assets/rexnord/rexnord_default_product.webp');
                };
                productImg.src = getAssetUrl(b.img);
                imgContainer.style.display = 'flex';
            } else if (isTimkenBall) {
                productImg.src = getAssetUrl('assets/timken_ball_bearing.webp?v=1.1');
                imgContainer.style.display = 'flex';
            } else if (isTimkenAP) {
                productImg.src = getAssetUrl('assets/timken_ap_bearing.webp');
                imgContainer.style.display = 'flex';
            } else if (isTimkenAdapt) {
                productImg.src = getAssetUrl('assets/timken_adapt_bearing.webp');
                imgContainer.style.display = 'flex';
            } else if (isTimkenSpherical) {
                productImg.src = getAssetUrl('assets/timken_spherical_bearing.webp');
                imgContainer.style.display = 'flex';
            } else if (isTimkenCylindrical) {
                productImg.src = getAssetUrl('assets/timken_cylindrical_bearing.webp');
                imgContainer.style.display = 'flex';
            } else if (isTimkenThrust) {
                productImg.src = getAssetUrl('assets/timken_thrust_bearing.webp');
                imgContainer.style.display = 'flex';
            } else if (isTimkenTapered) {
                productImg.src = getAssetUrl('assets/timken_tapered_bearing.webp');
                imgContainer.style.display = 'flex';
            } else if (isTimkenOil) {
                productImg.src = getAssetUrl('assets/timken_oil_seal.webp');
                imgContainer.style.display = 'flex';
            } else if (isDodgeS2000) {
                productImg.src = getAssetUrl('assets/product img/Dodge_S2000_bering.png');
                imgContainer.style.display = 'flex';
            } else if (isDodgeIP) {
                productImg.src = getAssetUrl('assets/product img/dodge_IP_bearing.png');
                imgContainer.style.display = 'flex';
            } else if (isDodgeCoupling) {
                productImg.src = getAssetUrl('assets/product img/dodge_couplings.png');
                imgContainer.style.display = 'flex';
            } else if (isDodgeBall) {
                productImg.src = getAssetUrl('assets/product img/dodge-mounted-ball-bearings.png');
                imgContainer.style.display = 'flex';
            } else if (isGametTypeP) {
                productImg.src = getAssetUrl('assets/product img/P_type_gamet.png');
                imgContainer.style.display = 'flex';
            } else if (isGametDoubleG) {
                productImg.src = getAssetUrl('assets/product img/double_row_G gamet.png');
                imgContainer.style.display = 'flex';
            } else if (isGametDoubleH) {
                productImg.src = getAssetUrl('assets/product img/double_row_H gamet.png');
                imgContainer.style.display = 'flex';
            } else if (isGametSingle) {
                productImg.src = getAssetUrl('assets/product img/single_row_gamet.png');
                imgContainer.style.display = 'flex';
            } else if (isRexnordBall) {
                productImg.src = getAssetUrl('assets/product img/PRODUCT IMG/ball bearing rexnord.webp');
                imgContainer.style.display = 'flex';
            } else if (isRexnordCylindrical) {
                productImg.src = getAssetUrl('assets/product img/PRODUCT IMG/Cylindrical roller bearing rexnord.webp');
                imgContainer.style.display = 'flex';
            } else if (isRexnordSleeve) {
                productImg.src = getAssetUrl('assets/product img/PRODUCT IMG/Sleeve bearing.webp');
                imgContainer.style.display = 'flex';
            } else if (isRexnordFilament) {
                productImg.src = getAssetUrl('assets/product img/PRODUCT IMG/Filament bearing.webp');
                imgContainer.style.display = 'flex';
            } else if (isRexnordSpherical) {
                productImg.src = getAssetUrl('assets/product img/PRODUCT IMG/spherical roller bearing.webp');
                imgContainer.style.display = 'flex';
            } else if (isRexnordCoupling) {
                productImg.src = getAssetUrl('assets/product img/PRODUCT IMG/Couplings Rexnord.webp');
                imgContainer.style.display = 'flex';
            } else if (b.brand === 'Timken') {
                productImg.src = getAssetUrl('assets/timken_ball_bearing.webp?v=1.1');
                imgContainer.style.display = 'flex';
            } else if (b.brand === 'Dodge') {
                productImg.src = getAssetUrl('assets/dodge_mounted_bearing.webp');
                imgContainer.style.display = 'flex';
            } else if (b.brand === 'Gamet') {
                productImg.src = getAssetUrl('assets/gamet_bearing.webp');
                imgContainer.style.display = 'flex';
            } else if (b.brand === 'Rexnord') {
                productImg.src = getAssetUrl('assets/rexnord/rexnord_default_product.webp');
                imgContainer.style.display = 'flex';
            } else {
                imgContainer.style.display = 'none';
            }
        }
        
        const specList = modal.querySelector('.spec-list');
        if (specList) {
            specList.innerHTML = ''; // Clear existing
            
            let titleEl = document.getElementById('specsTitle');
            if (!titleEl) {
                titleEl = document.createElement('h3');
                titleEl.id = 'specsTitle';
                titleEl.style.marginTop = '20px';
                titleEl.style.marginBottom = '12px';
                titleEl.style.fontSize = '16px';
                titleEl.style.color = 'var(--color-primary)';
                titleEl.style.fontWeight = '600';
                specList.parentNode.insertBefore(titleEl, specList);
            }
            if (b.brand.toLowerCase() === 'rexnord') {
                titleEl.textContent = 'Specifications';
                titleEl.style.display = 'block';
            } else {
                titleEl.style.display = 'none';
            }
            
            // Define main attributes to show first
            const mainSpecs = [
                { label: 'Inner Ø (Bore d)', value: b.bore, unit: 'mm' },
                { label: 'Outer Ø (OD D)', value: b.od, unit: 'mm' },
                { label: 'Width', value: b.width, unit: 'mm' },
                { label: 'Weight', value: b.weight, unit: 'kg' },
                { label: 'Dynamic Load (C)', value: formatLoad(b.cLoad, b.brand), unit: 'kN' },
                { label: 'Static Load (C₀)', value: formatLoad(b.c0Load, b.brand), unit: 'kN' }
            ];
            
            mainSpecs.forEach(spec => {
                if (spec.value && spec.value !== '-' && spec.value !== '0' && spec.value !== 0) {
                    const row = document.createElement('div');
                    row.className = 'spec-row';
                    row.innerHTML = `
                        <span class="spec-label">${spec.label}</span>
                        <span class="spec-value">${spec.value} ${spec.unit}</span>
                    `;
                    specList.appendChild(row);
                }
            });
            
            // Add any other attributes dynamically
            const excludedKeys = ['partNo', 'type', 'bore', 'od', 'width', 'weight', 'cLoad', 'c0Load', 'brand', 'subBrand', 'category', 'slug', 'oldSlug', 'img', 'title', 'Image URL', 'Part Number', 'Brand', 'Housing Type', 'Product Family', 'Shaft Diameter (mm)', 'Catalog Page', 'Catalog Page(s)', 'CATALOG PAGE', 'CATALOG PAGE(S)'];
            
            Object.keys(b).forEach(key => {
                if (!excludedKeys.includes(key) && b[key] && b[key] !== '-' && b[key] !== 'None' && typeof b[key] !== 'object') {
                    const row = document.createElement('div');
                    row.className = 'spec-row';
                    const lbl = document.createElement('span');
                    lbl.className = 'spec-label';
                    lbl.textContent = key;
                    const val = document.createElement('span');
                    val.className = 'spec-value';
                    val.textContent = b[key];
                    row.appendChild(lbl);
                    row.appendChild(val);
                    specList.appendChild(row);
                }
            });

            // Lazy-load complete Rexnord specifications from data/rexnord_specs/<bucket>.json
            if (b.brand && b.brand.toLowerCase() === 'rexnord') {
                const currentPn = b.partNo;
                fetchRexnordSpecs(currentPn).then(detail => {
                    const activePnEl = document.getElementById('modalPartNo');
                    if (!detail || !activePnEl || activePnEl.textContent !== currentPn) return;

                    if (detail.img) {
                        productImg.src = getAssetUrl(detail.img);
                        imgContainer.style.display = 'flex';
                    }
                    if (detail.specs && typeof detail.specs === 'object') {
                        const existingLabels = new Set(
                            Array.from(specList.querySelectorAll('.spec-label')).map(el => el.textContent.trim().toLowerCase())
                        );
                        Object.entries(detail.specs).forEach(([specKey, specVal]) => {
                            if (!specVal || specVal === '-' || specVal === 'None') return;
                            if (existingLabels.has(specKey.trim().toLowerCase())) return;
                            existingLabels.add(specKey.trim().toLowerCase());
                            const row = document.createElement('div');
                            row.className = 'spec-row';
                            const lbl = document.createElement('span');
                            lbl.className = 'spec-label';
                            lbl.textContent = specKey;
                            const val = document.createElement('span');
                            val.className = 'spec-value';
                            val.textContent = specVal;
                            row.appendChild(lbl);
                            row.appendChild(val);
                            specList.appendChild(row);
                        });
                    }
                });
            }
        }

        // --- Reset Modal Views ---
        showView('specs');

        // Setup Buttons
        const inquiryBtn = document.getElementById('modalInquiryBtn');
        if (inquiryBtn) {
            inquiryBtn.onclick = () => showView('form');
        }

        const backBtn = document.getElementById('backToSpecsBtn');
        if (backBtn) {
            backBtn.onclick = () => showView('specs');
        }

        const quoteForm = document.getElementById('modalQuoteForm');
        // NOTE: Replace this with your deployed Google Apps Script Web App URL from google_apps_script.gs
        const GAS_URL = 'https://script.google.com/macros/s/AKfycbyg5zyTfbOPRbBfz-ITOWbrgMoXNhIjbJBtuqvKggPI4j7prKzWjiPlu1eeKFyPpREl9A/exec'; 

        if (quoteForm) {
            quoteForm.onsubmit = async (e) => {
                e.preventDefault();
                const submitBtn = quoteForm.querySelector('button[type="submit"]');
                const originalText = submitBtn.innerHTML;
                
                // Loading UI
                submitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Processing...';
                submitBtn.disabled = true;
                submitBtn.style.opacity = '0.9';

                const qty = quoteForm.querySelector('[name="quantity"]').value;
                const formData = new FormData(quoteForm);
                const data = Object.fromEntries(formData.entries());
                
                // Add product details to data for email backend
                data.partNo = b.partNo;
                data.brand = b.brand;
                data.type = b.type;
                data.category = b.category;
                
                try {
                    if (GAS_URL) {
                        await fetch(GAS_URL, {
                            method: 'POST',
                            body: JSON.stringify(data)
                        });
                    } else {
                        // Simulate network delay
                        await new Promise(resolve => setTimeout(resolve, 1500));
                    }
                    
                    // Populate Success View
                    document.getElementById('quoteProdName').textContent = b.partNo;
                    document.getElementById('quoteProdType').textContent = `${b.brand} — ${b.type}`;
                    document.getElementById('quoteProdImg').src = productImg ? productImg.src : './assets/placeholder_bearing.png';
                    document.getElementById('quoteQty').textContent = qty;
                    document.getElementById('quoteId').textContent = Math.floor(1000 + Math.random() * 9000);
                    
                    showView('success');
                    quoteForm.reset();
                    
                } catch (error) {
                    submitBtn.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> Error';
                    submitBtn.style.backgroundColor = '#ef4444';
                    submitBtn.style.borderColor = '#ef4444';
                } finally {
                    setTimeout(() => {
                        submitBtn.innerHTML = originalText;
                        submitBtn.disabled = false;
                        submitBtn.style.opacity = '1';
                        submitBtn.style.backgroundColor = '';
                        submitBtn.style.borderColor = '';
                    }, 3000);
                }
            };
        }

        const closeSuccessBtn = document.getElementById('closeSuccessBtn');
        if (closeSuccessBtn) {
            closeSuccessBtn.onclick = () => {
                modal.classList.remove('active');
                document.body.style.overflow = '';
            };
        }

        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function showView(viewName) {
        const specs = document.getElementById('modalSpecsView');
        const form = document.getElementById('modalFormView');
        const success = document.getElementById('modalSuccessView');
        const header = document.querySelector('.modal-header-container');

        if (specs) specs.style.display = viewName === 'specs' ? 'block' : 'none';
        if (form) form.style.display = viewName === 'form' ? 'block' : 'none';
        if (success) success.style.display = viewName === 'success' ? 'block' : 'none';
        
        // Hide header on form and success views to save space and focus on the action
        if (header) {
            header.style.display = (viewName === 'form' || viewName === 'success') ? 'none' : 'flex';
        }
    }
});
