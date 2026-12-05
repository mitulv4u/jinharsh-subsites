document.addEventListener('DOMContentLoaded', () => {
    // 1. Sticky Header & Safari-Style Scroll Response
    const headerEl = document.querySelector('.header');
    const handleScroll = () => {
        if (window.scrollY > 40) {
            document.body.classList.add('scrolled');
            if (headerEl) headerEl.classList.add('header-scrolled');
        } else {
            document.body.classList.remove('scrolled');
            if (headerEl) headerEl.classList.remove('header-scrolled');
        }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    // 2. Mobile Menu Toggle & Backdrop Blur Control
    const mobileBtn = document.querySelector('.mobile-menu-btn');
    const closeBtn = document.querySelector('.close-menu-btn');
    const navDrawer = document.querySelector('.nav-drawer');

    // Create drawer backdrop overlay element dynamically
    let backdrop = document.querySelector('.drawer-backdrop');
    if (!backdrop) {
        backdrop = document.createElement('div');
        backdrop.className = 'drawer-backdrop';
        document.body.appendChild(backdrop);
    }

    const openDrawer = (e) => {
        if (e) e.preventDefault();
        if (navDrawer) {
            navDrawer.classList.add('active');
            backdrop.classList.add('active');
            document.body.classList.add('drawer-open');
            document.body.style.overflow = 'hidden'; // Disable background scroll
        }
    };

    const closeDrawer = (e) => {
        if (navDrawer) {
            navDrawer.classList.remove('active');
            backdrop.classList.remove('active');
            document.body.classList.remove('drawer-open');
            document.body.style.overflow = '';
        }
    };

    if (mobileBtn) {
        mobileBtn.addEventListener('click', openDrawer);
    }

    if (closeBtn) {
        closeBtn.addEventListener('click', closeDrawer);
    }

    if (backdrop) {
        backdrop.addEventListener('click', closeDrawer);
    }

    // Close drawer when clicking a link
    const drawerLinks = document.querySelectorAll('.drawer-link');
    drawerLinks.forEach(link => {
        link.addEventListener('click', closeDrawer);
    });

    // 3. Determine active section cleanly across root and generated subpages
    const pathLower = (window.location.pathname || '/').toLowerCase();
    const activeKey = (() => {
        if (pathLower.includes('/products') || pathLower.includes('/categories')) return 'products';
        if (pathLower.includes('/brands')) return 'brands';
        if (pathLower.includes('/industries')) return 'industries';
        if (pathLower.includes('/about')) return 'about';
        if (pathLower.includes('/contact')) return 'contact';
        return 'home';
    })();

    const currentLocation = pathLower.split('/').pop() || 'index.html';
    const menuItems = document.querySelectorAll('.nav-link, .drawer-link');
    menuItems.forEach(item => {
        const itemHref = (item.getAttribute('href') || '').toLowerCase();
        const cleanHref = itemHref.split('?')[0].replace(/^\//, '');
        if (
            (cleanHref === 'index.html' && activeKey === 'home') ||
            (cleanHref === 'products.html' && activeKey === 'products') ||
            (cleanHref === 'brands.html' && activeKey === 'brands') ||
            (cleanHref === 'industries.html' && activeKey === 'industries') ||
            (cleanHref === 'about.html' && activeKey === 'about') ||
            (cleanHref === 'contact.html' && activeKey === 'contact') ||
            (cleanHref && currentLocation === cleanHref)
        ) {
            item.classList.add('active');
        }
    });

    // 4. iOS-Style Floating Bottom Navigation Bar (5 Fingertip Tabs) & Top Contact Pill
    const scriptTag = document.querySelector('script[src*="script.js"]');
    const rawSrc = scriptTag ? (scriptTag.getAttribute('src') || '') : '';
    let rootPrefix = '/';
    if (!window.location.protocol.startsWith('http')) {
        const match = rawSrc.match(/^(.*)js\/script\.js/);
        rootPrefix = match ? match[1] : '';
    }

    // Replace the 3-line mobile hamburger button with direct Contact link pill in header
    const navContainer = document.querySelector('.header .nav-container');
    if (navContainer && !navContainer.querySelector('.mobile-top-contact-btn')) {
        const contactBtn = document.createElement('a');
        contactBtn.href = `${rootPrefix}contact.html`;
        contactBtn.className = `mobile-top-contact-btn${activeKey === 'contact' ? ' active' : ''}`;
        if (activeKey === 'contact') contactBtn.setAttribute('aria-current', 'page');
        contactBtn.innerHTML = '<i class="fas fa-phone" aria-hidden="true"></i><span>Contact</span>';
        navContainer.appendChild(contactBtn);
    }

    if (!document.querySelector('.mobile-bottom-nav')) {
        const bottomNavItems = [
            { key: 'home', href: `${rootPrefix}index.html`, icon: 'fa-house', label: 'Home' },
            { key: 'about', href: `${rootPrefix}about.html`, icon: 'fa-circle-info', label: 'About' },
            { key: 'products', href: `${rootPrefix}products.html`, icon: 'fa-boxes-stacked', label: 'Products' },
            { key: 'brands', href: `${rootPrefix}brands.html`, icon: 'fa-award', label: 'Brands' },
            { key: 'industries', href: `${rootPrefix}industries.html`, icon: 'fa-industry', label: 'Industries' }
        ];

        const bottomNav = document.createElement('nav');
        bottomNav.className = 'mobile-bottom-nav';
        bottomNav.setAttribute('aria-label', 'Mobile Bottom Navigation');

        bottomNav.innerHTML = bottomNavItems.map((tab) => {
            const isActive = tab.key === activeKey;
            return `<a href="${tab.href}" class="mobile-bottom-tab${isActive ? ' active' : ''}"${isActive ? ' aria-current="page"' : ''}>` +
                `<i class="fas ${tab.icon}" aria-hidden="true"></i>` +
                `<span class="mobile-bottom-tab-label">${tab.label}</span>` +
                `</a>`;
        }).join('');

        document.body.appendChild(bottomNav);
    }

    // 4. Counter Animation for Trust Strip
    const counters = document.querySelectorAll('.stat-counter');
    if (counters.length > 0) {
        const animateCounters = (entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const counter = entry.target;
                    const target = +counter.getAttribute('data-target');
                    const duration = 2000;
                    const increment = target / (duration / 16);

                    let current = 0;
                    const updateCounter = () => {
                        current += increment;
                        if (current < target) {
                            counter.innerText = Math.ceil(current);
                            requestAnimationFrame(updateCounter);
                        } else {
                            counter.innerText = target;
                        }
                    };
                    updateCounter();
                    observer.unobserve(counter);
                }
            });
        };

        const counterObserver = new IntersectionObserver(animateCounters, {
            threshold: 0.5
        });

        counters.forEach(counter => {
            counterObserver.observe(counter);
        });
    }

    // 5. Force Glass Mode Always On
    document.body.classList.add('glass-mode');

    // 6. FormSubmit AJAX Form Handler with Feedback Transitions
    const mailtoForms = document.querySelectorAll('.mailto-form');
    mailtoForms.forEach(form => {
        form.addEventListener('submit', (e) => {
            e.preventDefault();

            const button = form.querySelector('button[type="submit"]');
            const originalBtnHtml = button.innerHTML;

            // Loading state
            button.disabled = true;
            button.className = 'btn btn-primary btn-full btn-loading';
            button.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending...';

            // Remove any existing status message
            const existingMsg = form.querySelector('.form-status-msg');
            if (existingMsg) existingMsg.remove();

            const formData = new FormData(form);
            const data = {};
            formData.forEach((value, key) => {
                data[key] = value;
            });

            // Set FormSubmit email subject and CC
            data['_subject'] = 'Website Inquiry from ' + (data['name'] || 'Customer');
            data['_cc'] = 'indiansales@gmail.com';
            data['_captcha'] = 'false';

            fetch('https://formsubmit.co/ajax/internationalteam@indiansales.in', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify(data)
            })
                .then(response => {
                    if (response.ok) {
                        return response.json();
                    }
                    throw new Error('Network response was not ok.');
                })
                .then(result => {
                    // Success state transition
                    button.className = 'btn btn-success btn-full';
                    button.innerHTML = '<i class="fa-solid fa-circle-check"></i> Sent Successfully!';

                    const successDiv = document.createElement('div');
                    successDiv.className = 'form-status-msg success';
                    successDiv.innerHTML = '<i class="fa-solid fa-circle-check"></i> Thank you for your inquiry. Our team will contact you shortly.';
                    form.appendChild(successDiv);

                    form.reset();

                    // Revert button styling after 3 seconds
                    setTimeout(() => {
                        button.disabled = false;
                        button.className = 'btn btn-primary btn-full';
                        button.innerHTML = originalBtnHtml;
                    }, 3000);
                })
                .catch(error => {
                    // Error state transition
                    button.className = 'btn btn-error btn-full';
                    button.innerHTML = '<i class="fa-solid fa-circle-xmark"></i> Submission Failed';

                    const errorDiv = document.createElement('div');
                    errorDiv.className = 'form-status-msg error';
                    errorDiv.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> Something went wrong. Please try again or email us directly.';
                    form.appendChild(errorDiv);

                    // Revert button styling after 3 seconds
                    setTimeout(() => {
                        button.disabled = false;
                        button.className = 'btn btn-primary btn-full';
                        button.innerHTML = originalBtnHtml;
                    }, 3000);
                });
        });
    });

    // 7. Security & Anti-Cloning UX Safeguards removed.
});
