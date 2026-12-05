/**
 * Indian Sales - Apple HIG Fluid Motion & Animation Engine
 * Optimized for low-memory devices (200MB RAM compatible)
 * Pure GPU compositor transforms, passive observers, zero memory leaks.
 */

(function () {
    'use strict';

    // 1. Accessibility Check: Respect user's motion preferences
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    document.addEventListener('DOMContentLoaded', () => {
        initScrollAnimations();
        initNumberCounters();
        initInteractiveFeedback();
        initAppleHeaderBlur();
    });

    /**
     * 2. IntersectionObserver Scroll Reveal System
     * Hardware-accelerated (opacity + translateY) with immediate unobserve for zero idle overhead.
     */
    function initScrollAnimations() {
        // Collect animatable candidates across every page
        const targets = document.querySelectorAll(
            '.animate-on-scroll, .export-card-v2, .process-step-card, .process-step, .why-choose-grid > div, ' +
            '.home-industries-grid .card, .industries-grid .card, .industries-cta-banner, .brands-grid .card, ' +
            '.testimonial-card, .feature-card, .stat-item, .brand-card, .contact-info-item, .form-card, .card, ' +
            '.trust-strip-grid > div'
        );

        if (targets.length === 0) return;

        if (prefersReducedMotion || !('IntersectionObserver' in window)) {
            targets.forEach(el => el.classList.add('is-visible'));
            return;
        }

        // Fast bounded stagger inside grids (capped at 3 steps for zero lag on 200MB devices)
        document.querySelectorAll(
            '.export-cards-grid, .home-industries-grid, .industries-grid, .brands-grid, .process-steps-grid, .trust-strip-grid, .contact-info-list'
        ).forEach(grid => {
            Array.from(grid.children).forEach((child, idx) => {
                child.style.setProperty('--stagger-index', Math.min(idx % 4, 3));
                child.classList.add('animate-on-scroll');
            });
        });

        const revealElement = (el) => {
            el.classList.add('is-visible');
            // Free compositor layer memory immediately after animation completes
            el.addEventListener('transitionend', () => {
                el.style.willChange = 'auto';
            }, { once: true });
        };

        const observerOptions = {
            root: null,
            rootMargin: '0px 0px -24px 0px',
            threshold: 0.04
        };

        const revealObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    revealElement(entry.target);
                    observer.unobserve(entry.target);
                }
            });
        }, observerOptions);

        const vh = window.innerHeight || document.documentElement.clientHeight || 800;

        targets.forEach(el => {
            if (!el.classList.contains('animate-on-scroll')) {
                el.classList.add('animate-on-scroll');
            }
            const rect = el.getBoundingClientRect();
            if (rect.top < vh * 0.96 && rect.bottom > 0) {
                // Immediately visible above/in initial fold so nothing ever appears invisible
                requestAnimationFrame(() => revealElement(el));
            } else {
                revealObserver.observe(el);
            }
        });
    }

    /**
     * Dynamic reveal helper for paginated catalog cards (200MB RAM safe)
     */
    window.indianSalesMotion = {
        revealList(container) {
            if (!container || prefersReducedMotion) return;
            const cards = container.children;
            const limit = Math.min(cards.length, 6);
            for (let i = 0; i < limit; i++) {
                const card = cards[i];
                card.style.setProperty('--stagger-index', i);
                card.classList.add('card-motion-enter');
                requestAnimationFrame(() => {
                    card.classList.add('is-visible');
                });
            }
        }
    };

    /**
     * 3. Tactile Micro-Interactions & Button Feedback
     */
    function initInteractiveFeedback() {
        const selector = '.btn, .btn-pill-orange, .btn-pill-outline, .card, .brand-filter-btn, .contact-info-item, .process-step-card, .export-card-v2';
        document.addEventListener('touchstart', (e) => {
            const el = e.target.closest(selector);
            if (el) el.classList.add('touch-active');
        }, { passive: true });

        const clearTouch = (e) => {
            const el = e.target.closest(selector);
            if (el) el.classList.remove('touch-active');
        };
        document.addEventListener('touchend', clearTouch, { passive: true });
        document.addEventListener('touchcancel', clearTouch, { passive: true });
    }

    /**
     * 4. Apple Glass Header Scroll Response
     * 60fps / 120fps requestAnimationFrame ticking
     */
    function initAppleHeaderBlur() {
        const header = document.querySelector('.header');
        if (!header) return;

        let ticking = false;
        let lastScrollY = window.scrollY;

        const onScroll = () => {
            lastScrollY = window.scrollY;
            if (!ticking) {
                window.requestAnimationFrame(() => {
                    if (lastScrollY > 24) {
                        header.classList.add('header-scrolled');
                        document.body.classList.add('scrolled');
                    } else {
                        header.classList.remove('header-scrolled');
                        document.body.classList.remove('scrolled');
                    }
                    ticking = false;
                });
                ticking = true;
            }
        };

        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll(); // Initial check
    }

    /**
     * 5. Lightweight Eased Number Counters
     * Smooth ease-out cubic interpolation
     */
    function initNumberCounters() {
        const counters = document.querySelectorAll('.stat-counter');
        if (counters.length === 0) return;

        if (prefersReducedMotion || !('IntersectionObserver' in window)) {
            counters.forEach(c => {
                c.textContent = c.getAttribute('data-target') || c.textContent;
            });
            return;
        }

        const counterObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const counter = entry.target;
                    const target = parseInt(counter.getAttribute('data-target'), 10);
                    if (isNaN(target)) return;

                    const duration = 1600; // ms
                    const startTime = performance.now();

                    const easeOutQuad = (t) => t * (2 - t);

                    const tick = (now) => {
                        const elapsed = now - startTime;
                        const progress = Math.min(elapsed / duration, 1);
                        const easedProgress = easeOutQuad(progress);
                        const current = Math.floor(easedProgress * target);

                        counter.textContent = current.toLocaleString();

                        if (progress < 1) {
                            requestAnimationFrame(tick);
                        } else {
                            counter.textContent = target.toLocaleString();
                        }
                    };

                    requestAnimationFrame(tick);
                    observer.unobserve(counter);
                }
            });
        }, { threshold: 0.2 });

        counters.forEach(c => counterObserver.observe(c));
    }
})();
