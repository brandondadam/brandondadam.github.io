// Modal open/close — fade + slide transitions
// Reuses the same GSAP setup as the project overlay transitions
// (view-projects.js sets the "osmo-ease" custom ease and 0.725s default
// duration), so the modal opens/closes with the same feel: content slides
// in/out while fading via autoAlpha.

function initModalBasic() {
    const modalGroup = document.querySelector('[data-modal-group-status]');
    const modalDark = modalGroup ? modalGroup.querySelector('.modal__dark') : null;
    const modalTargets = document.querySelectorAll('[data-modal-target]');
    const modals = document.querySelectorAll('[data-modal-name]');

    let activeTimeline = null;

    // ── Page scroll lock while a drawer is open ──────────────────────────────
    // The .is-drawer-open class (styles.css) sets overflow: hidden on the page.
    // Some browsers still let wheel/touch input move the page or bounce it, so the
    // input itself is blocked too: anywhere outside the drawer's text, and inside
    // it once the text can't scroll any further that way.
    const pageScrollLock = (() => {
        const root = document.documentElement;
        let locked = false;
        let lastTouchY = 0;

        // Can the drawer's scroll area under `target` still scroll by `deltaY`?
        function drawerCanScroll(target, deltaY) {
            const scroller = target instanceof Element ? target.closest('.modal__scroll') : null;
            if (!scroller || deltaY === 0) return false;
            if (deltaY > 0) return scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 1;
            return scroller.scrollTop > 0;
        }

        function onWheel(event) {
            const deltaY = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : 0;
            if (!drawerCanScroll(event.target, deltaY)) event.preventDefault();
        }

        function onTouchStart(event) {
            lastTouchY = event.touches[0].clientY;
        }

        function onTouchMove(event) {
            if (event.touches.length > 1) return; // leave pinch-zoom alone
            const y = event.touches[0].clientY;
            const deltaY = lastTouchY - y; // finger moving up scrolls content down
            lastTouchY = y;
            if (event.cancelable && !drawerCanScroll(event.target, deltaY)) event.preventDefault();
        }

        return {
            lock() {
                if (locked) return;
                locked = true;
                root.classList.add('is-drawer-open');
                document.addEventListener('wheel', onWheel, { passive: false, capture: true });
                document.addEventListener('touchstart', onTouchStart, { passive: true, capture: true });
                document.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
            },
            unlock() {
                if (!locked) return;
                locked = false;
                root.classList.remove('is-drawer-open');
                document.removeEventListener('wheel', onWheel, { capture: true });
                document.removeEventListener('touchstart', onTouchStart, { capture: true });
                document.removeEventListener('touchmove', onTouchMove, { capture: true });
            },
        };
    })();

    function openModal(modalTargetName) {
        const targetTrigger = document.querySelector(`[data-modal-target="${modalTargetName}"]`);
        const targetCard = document.querySelector(`[data-modal-name="${modalTargetName}"]`);
        if (!targetTrigger || !targetCard) return;

        if (activeTimeline) activeTimeline.kill();

        // Close all, then activate the target
        modalTargets.forEach((target) => target.setAttribute('data-modal-status', 'not-active'));
        modals.forEach((modal) => modal.setAttribute('data-modal-status', 'not-active'));
        targetTrigger.setAttribute('data-modal-status', 'active');
        targetCard.setAttribute('data-modal-status', 'active');
        if (modalGroup) {
            modalGroup.setAttribute('data-modal-group-status', 'active');
        }
        pageScrollLock.lock();

        // Reset scroll position — the card's internal scroll container
        // persists in the DOM between opens, so it keeps whatever
        // scrollTop it had last time unless we reset it here.
        const scrollContainer = targetCard.querySelector('.modal__scroll');
        if (scrollContainer) scrollContainer.scrollTop = 0;

        const tl = gsap.timeline();
        if (modalDark) {
            tl.fromTo(modalDark, { autoAlpha: 0 }, { autoAlpha: 1 }, 0);
        }
        tl.fromTo(targetCard, { autoAlpha: 0, xPercent: 100 }, { autoAlpha: 1, xPercent: 0 }, 0);

        activeTimeline = tl;
    }

    function closeAllModals() {
        const activeCard = document.querySelector('[data-modal-name][data-modal-status="active"]');
        if (activeTimeline) activeTimeline.kill();

        const tl = gsap.timeline({
            onComplete: () => {
                modalTargets.forEach((target) => target.setAttribute('data-modal-status', 'not-active'));
                modals.forEach((modal) => modal.setAttribute('data-modal-status', 'not-active'));
                if (modalGroup) {
                    modalGroup.setAttribute('data-modal-group-status', 'not-active');
                }
                pageScrollLock.unlock();
            }
        });

        if (activeCard) {
            tl.to(activeCard, { autoAlpha: 0, xPercent: 100 }, 0);
        }
        if (modalDark) {
            tl.to(modalDark, { autoAlpha: 0 }, 0);
        }

        activeTimeline = tl;
    }

    // Open modal
    modalTargets.forEach((modalTarget) => {
        modalTarget.addEventListener('click', function (event) {
            // The triggers are <a href="#">. Following the link would clear the URL
            // hash, and view-projects.js closes the open project when the hash clears,
            // so the drawer must open over the project without navigating.
            event.preventDefault();
            openModal(this.getAttribute('data-modal-target'));
        });
    });

    // Close modal
    document.querySelectorAll('[data-modal-close]').forEach((closeBtn) => {
        closeBtn.addEventListener('click', closeAllModals);
    });

    // Close modal on `Escape` key
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
            closeAllModals();
        }
    });
}

// Initialize Basic Modal
document.addEventListener('DOMContentLoaded', () => {
    initModalBasic();
});
