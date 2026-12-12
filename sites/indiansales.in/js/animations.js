document.addEventListener('DOMContentLoaded', () => {
    // 1. Header Scroll Effect
    const header = document.querySelector('.header');
    if (header) {
        window.addEventListener('scroll', () => {
            if (window.scrollY > 50) {
                header.classList.add('header-scrolled');
            } else {
                header.classList.remove('header-scrolled');
            }
        });
    }

    // 2. Intersection Observer for fade-in animations
    const observerOptions = {
        root: null,
        rootMargin: '0px',
        threshold: 0.15
    };

    const observer = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                // stop observing once it's visible if we only want it to animate once
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);

    // Observe all elements with .animate-on-scroll
    const animatedElements = document.querySelectorAll('.animate-on-scroll');
    animatedElements.forEach(el => observer.observe(el));

    // 3. Subtle 3D tilt on Hero Showcase Card (desktop pointer devices)
    const heroCard = document.querySelector('.hero-glass-card');
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const supportsHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    if (heroCard && !prefersReducedMotion && supportsHover) {
        heroCard.addEventListener('mousemove', (e) => {
            const rect = heroCard.getBoundingClientRect();
            const x = (e.clientX - rect.left) / rect.width - 0.5;
            const y = (e.clientY - rect.top) / rect.height - 0.5;
            const rotateY = (x * 8).toFixed(2);
            const rotateX = (-y * 8).toFixed(2);
            heroCard.style.animation = 'none';
            heroCard.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`;
        });

        heroCard.addEventListener('mouseleave', () => {
            heroCard.style.transform = '';
            heroCard.style.animation = '';
        });
    }

    // 4. Interactive 3D tilt on Industries & Brands cards (desktop & mobile)
    const tiltCards = document.querySelectorAll('.industries-grid .card, .brands-grid .card');
    if (tiltCards.length && !prefersReducedMotion) {
        tiltCards.forEach((card) => {
            const applyTilt = (clientX, clientY) => {
                const rect = card.getBoundingClientRect();
                const x = (clientX - rect.left) / rect.width - 0.5;
                const y = (clientY - rect.top) / rect.height - 0.5;
                const rotateY = (x * 12).toFixed(2);
                const rotateX = (-y * 12).toFixed(2);
                card.style.transform = `perspective(800px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`;
            };
            const resetTilt = () => {
                card.style.transform = '';
            };

            card.addEventListener('mousemove', (e) => applyTilt(e.clientX, e.clientY));
            card.addEventListener('mouseleave', resetTilt);
            card.addEventListener('touchmove', (e) => {
                if (e.touches[0]) applyTilt(e.touches[0].clientX, e.touches[0].clientY);
            }, { passive: true });
            card.addEventListener('touchend', resetTilt);
        });
    }
});
