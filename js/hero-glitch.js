// Hero heading glitch: hovering the trigger word ("F***ing") glitches the other words
// of the heading and, at the peak of the glitch, swaps them for their alternates
// ("Designing stuff that / Doesn't F***ing Suck" → "Breaking rules that / Don't
// F***ing Matter"). Hovering off glitches them back.
//
// Uses the same Canvas UI Glitch (js/glitch.js), with the hero target's settings
// (CanvasGlitch.targets.hero in glitch-init.js, read at every swap so the tuning panel
// can change them), and each word glitches the way a hovered button does: only inside
// its own box, in cells spread over a spot sized to it (CanvasGlitch.radiusFor).
//
// The glitch can only read pixels from images, video or a canvas, so the words are
// drawn onto a hidden canvas that the glitch uses as its media. While a swap plays,
// the real words are hidden and the glitched canvas shows in their place; once it
// settles, the real words come back.
//
// Markup: a [data-hero-glitch] container holding .hero-word spans (data-alt = the
// word it turns into; no data-alt = same word, still glitched) and one
// [data-hero-glitch-trigger] element. Desktop only, like the other glitch effects.

(function () {
    const G = window.CanvasGlitch;
    if (!G || !G.targets || !G.radiusFor) return;
    const settings = () => G.targets.hero.config;

    // Keep in step with GLITCH_DESKTOP in js/glitch-init.js and the loader in index.html.
    const GLITCH_DESKTOP = "(min-width: 992px) and (hover: hover) and (pointer: fine)";

    // The swap happens this long into the first burst, while the tearing is near full
    // strength; a second burst starts at the same moment so the new words arrive torn.
    const SWAP_AT = 0.12; // s
    // The intro (load-animations.js) flickers these in; hovering waits until it's done.
    const INTRO_LINES = ".hero-top-line, .hero-bottom-line";
    // How far the glitch canvas reaches past the heading (CSS px), so torn slices
    // aren't cut off at its edge.
    const PAD_X = 48;
    const PAD_Y = 16;

    function init() {
        if (!window.matchMedia(GLITCH_DESKTOP).matches) return;
        const heading = document.querySelector("[data-hero-glitch]");
        const trigger = heading && heading.querySelector("[data-hero-glitch-trigger]");
        const words = heading ? Array.from(heading.querySelectorAll(".hero-word")) : [];
        if (!trigger || !words.length) return;

        words.forEach((word) => {
            word.dataset.text = word.textContent.trim();
            if (!word.dataset.alt) word.dataset.alt = word.dataset.text;
        });

        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
        // The core skips bursts under reduced motion, so the words just swap there.
        const swapOnly = () => reducedMotion.matches;

        const output = document.createElement("canvas");
        output.className = "hero-glitch-output";
        output.setAttribute("aria-hidden", "true");
        heading.classList.add("has-hero-glitch");
        heading.appendChild(output);

        // In live-HTML mode (glitch-init.js) the heading is drawn through the main
        // section's own glitch canvas, which doesn't pick up a WebGL canvas inside it.
        // There, this canvas goes in that region's wrapper instead, over the heading.
        // Placed again before every swap, so it follows layout changes.
        function place() {
            const anchor = heading.closest(".glitch-live") || heading;
            if (output.parentNode !== anchor) anchor.appendChild(output);
            const a = anchor.getBoundingClientRect();
            const h = heading.getBoundingClientRect();
            output.style.left = h.left - a.left - PAD_X + "px";
            output.style.top = h.top - a.top - PAD_Y + "px";
            output.style.width = h.width + PAD_X * 2 + "px";
            output.style.height = h.height + PAD_Y * 2 + "px";
        }
        place();

        const text = document.createElement("canvas"); // never in the page
        const instance = G.createGlitch(
            { output },
            { ...settings(), trigger: "manual", fit: "fill", media: text }
        );
        if (!instance) {
            // No WebGL2: leave the heading exactly as it was.
            output.remove();
            heading.classList.remove("has-hero-glitch");
            return;
        }

        function setWords(alt) {
            words.forEach((word) => {
                word.textContent = alt ? word.dataset.alt : word.dataset.text;
            });
        }

        // Words before the trigger get a fixed width (the wider of their two texts,
        // right-aligned) so the trigger doesn't slide out from under the cursor when
        // they change. Set in em so it follows the heading's font size.
        function lockWidths() {
            const lineOf = (el) => el.closest("h1, h2, p, div");
            words
                .filter((word) =>
                    lineOf(word) === lineOf(trigger) &&
                    word.compareDocumentPosition(trigger) & Node.DOCUMENT_POSITION_FOLLOWING
                )
                .forEach((word) => {
                    word.style.minWidth = "";
                    const widths = [word.dataset.text, word.dataset.alt].map((label) => {
                        word.textContent = label;
                        return word.getBoundingClientRect().width;
                    });
                    word.textContent = word.dataset.text;
                    const fontSize = parseFloat(getComputedStyle(word).fontSize) || 16;
                    word.style.minWidth = Math.max(...widths) / fontSize + "em";
                    word.classList.add("is-locked");
                });
        }

        // Draws the words, as currently set in the page, onto the glitch's media
        // canvas at the same spots they sit on screen.
        const range = document.createRange();
        function draw() {
            place();
            // Current settings, and one glitch spot per word, sized like a button's and
            // measured as the words are now.
            const config = settings();
            instance.setOptions({
                ...config,
                trigger: "manual",
                spots: words.map((el) => ({ el, radius: G.radiusFor(el, config) })),
            });
            const box = output.getBoundingClientRect();
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const width = Math.max(1, Math.round(box.width * dpr));
            const height = Math.max(1, Math.round(box.height * dpr));
            if (text.width !== width) text.width = width;
            if (text.height !== height) text.height = height;
            const ctx = text.getContext("2d");
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, width, height);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.textBaseline = "alphabetic";

            words.forEach((word) => {
                const style = getComputedStyle(word);
                ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
                if ("letterSpacing" in ctx) {
                    ctx.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
                }
                ctx.fillStyle = style.color;
                const label = style.textTransform === "uppercase"
                    ? word.textContent.toUpperCase()
                    : word.textContent;
                const metrics = ctx.measureText(label);
                // The text's own box (not the span's, which may be wider when locked).
                range.selectNodeContents(word);
                const rect = range.getBoundingClientRect();
                const ascent = metrics.fontBoundingBoxAscent;
                const descent = metrics.fontBoundingBoxDescent;
                const y = rect.top - box.top + (rect.height - (ascent + descent)) / 2 + ascent;
                ctx.fillText(label, rect.left - box.left, y);
            });
        }

        // State: `wanted` follows the pointer, `shown` is what the page says. One swap
        // plays at a time; when it ends, another runs if the pointer has moved since.
        let wanted = false;
        let shown = false;
        let busy = false;
        let retry = 0;

        function sync() {
            if (busy || wanted === shown) return;
            if (window.gsap && gsap.isTweening(INTRO_LINES)) {
                clearTimeout(retry);
                retry = setTimeout(sync, 150);
                return;
            }
            const toAlt = wanted;

            if (swapOnly()) {
                setWords(toAlt);
                shown = toAlt;
                return;
            }

            busy = true;
            const duration = settings().duration; // fixed for this swap
            draw();
            heading.classList.add("is-glitching");
            output.classList.add("is-active");
            instance.burst();

            setTimeout(() => {
                setWords(toAlt);
                shown = toAlt;
                draw();
                instance.burst();
            }, SWAP_AT * 1000);

            // The second burst lasts this swap's duration; show the real words once it has settled.
            setTimeout(() => {
                heading.classList.remove("is-glitching");
                output.classList.remove("is-active");
                busy = false;
                sync();
            }, (SWAP_AT + duration) * 1000 + 50);
        }

        trigger.addEventListener("pointerenter", () => {
            wanted = true;
            sync();
        });
        trigger.addEventListener("pointerleave", () => {
            wanted = false;
            sync();
        });

        // Widths need the real font; measuring with the fallback font would be off.
        const fontReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
        fontReady.then(lockWidths);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
