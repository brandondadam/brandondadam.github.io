// Copies text to the clipboard. The Clipboard API only exists on secure pages (HTTPS
// or localhost), so a phone viewing the site over plain http (e.g. a local network
// address) has none. Falls back to the older select-and-copy method there, or if the
// API refuses.
function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).catch(() => legacyCopy(text));
    }
    return legacyCopy(text);
}

function legacyCopy(text) {
    return new Promise((resolve, reject) => {
        const previousFocus = document.activeElement;
        const field = document.createElement('textarea');
        field.value = text;
        field.setAttribute('readonly', ''); // no on-screen keyboard
        field.setAttribute('aria-hidden', 'true');
        // Off to the side and invisible; 16px stops iOS zooming in when it's selected.
        field.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0;font-size:16px;';
        document.body.appendChild(field);
        field.select();
        field.setSelectionRange(0, text.length); // iOS ignores select() alone
        let copied = false;
        try {
            copied = document.execCommand('copy');
        } catch (error) {
            copied = false;
        }
        field.remove();
        if (previousFocus && typeof previousFocus.focus === 'function') {
            previousFocus.focus({ preventScroll: true });
        }
        copied ? resolve() : reject(new Error('Copy command was refused'));
    });
}

function initCopyEmailClipboard() {
    const buttons = document.querySelectorAll('.copy-email-button');
    if (!buttons.length) return;
    const copyEmail = (button) => {
        // Email to copy to clipboard is taking from the button itself, or if that's empty,
        // from a text element inside the button
        const email =
            button.getAttribute('data-copy-email') ||
            button.querySelector('[data-copy-email-element]').textContent.trim();
        if (email) {
            copyToClipboard(email)
                .then(() => {
                    button.setAttribute('data-copy-button', 'copied');
                    button.setAttribute('aria-label', 'Email copied to clipboard!');
                })
                .catch((error) => {
                    console.warn('Could not copy the email address:', error);
                });
        }
    };
    const handleInteraction = (e) => {
        if (
            e.type === 'click' ||
            (e.type === 'keydown' && (e.key === 'Enter' || e.key === ' '))
        ) {
            e.preventDefault();
            copyEmail(e.currentTarget);
        }
    };
    buttons.forEach((button) => {
        button.addEventListener('click', handleInteraction);
        button.addEventListener('keydown', handleInteraction);
        button.addEventListener('mouseleave', () => {
            // Remove 'active' attribute to reset color and text transform
            button.removeAttribute('data-copy-button');
            // Remove focus on mouseleave to clear keyboard focus styling
            button.blur();
            button.setAttribute('aria-label', 'Copy email to clipboard');
        });
        button.addEventListener('blur', () => {
            button.removeAttribute('data-copy-button');
            button.setAttribute('aria-label', 'Copy email to clipboard');
        });
    });
}
// Initialize Copy Email to Clipboard Button
document.addEventListener('DOMContentLoaded', () => {
    initCopyEmailClipboard();
});