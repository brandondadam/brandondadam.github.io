// Glitch effects — wires the vanilla Canvas UI Glitch (js/glitch.js) into the page.
//
// Two modes, picked once on load:
//  - Live HTML (browsers with html-in-canvas, Chrome 157+): the whole page (header,
//    main section, project overlays, modal content) is moved into
//    <canvas layoutsubtree> wrappers so it can be glitched while staying interactive.
//    Hover glitching is switched on only while the pointer is over a link, button
//    or other control (sized to that element), or over an image/video. The
//    gradient background is left out.
//  - Media fallback (any browser with WebGL2): only image/video pixels can be read,
//    so each project image/video gets an overlay canvas, created the first time it's
//    hovered (at most 8 at once). Between glitches the canvas is transparent and the
//    real image shows through untouched.
//
// The core already pauses off-screen / in hidden tabs and skips bursts under
// prefers-reduced-motion.

(function () {
    const G = window.CanvasGlitch;
    if (!G) return;

    // Converts a hex color ("#C9FD3F" or "#FFF") to the [r, g, b] 0–1 triple the
    // glitch expects, so colors can be written the way they appear in the design.
    function hexColor(hex, fallback = [1, 0, 0]) {
        const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
        if (!m) return fallback;
        const h = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1];
        return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    }

    // Shared look for every glitched region (configured in the Canvas UI docs playground).
    const BASE = {
        preset: "meltdown",
        trigger: "hover",
        // Timing
        intensity: 1.3,
        interval: 3,
        duration: 0.5,
        rate: 24,
        radius: 170,      // CSS px around the cursor that glitches
        legibility: 0.8,  // text protection (live-HTML mode only)
        // Tearing
        slices: 24,
        shift: 30,
        angle: 0,
        blocks: 0.5,
        blockSize: 64,
        wave: 0,
        jitter: 0,
        roll: 0,
        smear: 0,
        // Mosaic / datamosh
        pixelate: 0,
        pixelSize: 10,
        mosh: 0,
        // Color
        rgbShift: 4,
        rgbAngle: 0,
        colorA: hexColor("#C9FD3F"), // lime
        colorB: hexColor("#4003E5"), // violet
        corrupt: 0.3,
        // Overlays
        bars: 0,
        noise: 0.35,
        scanlines: 0,
        flicker: 0,
    };
    // Glitch targets: each one's settings are BASE plus its overrides (empty = the
    // shared look above). Effects read `config` every time they fire, so the dev-only
    // tuning panel (js/glitch-controls.js) can change it live; paste the panel's
    // output here as overrides. `label` and `hint` are only shown in the panel.
    const TARGETS = {
        hero: {
            label: "Hero heading",
            hint: "Hover F***ing in the heading.",
            overrides: {
                // Timing
                intensity: 0.65,
                duration: 0.15,
                rate: 14,
                radius: 297,
                // Tearing
                slices: 11,
                shift: 108,
                blocks: 0.15,
                jitter: 2.5,
            },
        },
        interactive: {
            label: "Buttons & links",
            hint: "Hover a button or link. Chrome's live mode only: other browsers can't glitch them.",
            overrides: {},
        },
        media: {
            label: "Images & video",
            hint: "Hover a project image or video, or the About Me photo.",
            overrides: {},
        },
    };
    Object.values(TARGETS).forEach((target) => {
        target.config = { ...BASE, ...target.overrides };
    });

    // Shared with js/hero-glitch.js and js/glitch-controls.js: the settings, and how
    // big a glitch spot an element gets (radiusFor, below).
    G.BASE = BASE;
    G.targets = TARGETS;
    G.radiusFor = (el, config) => radiusFor(el, config);

    // What can glitch on hover in live-HTML mode: interactive elements (an image
    // inside a link counts as the link) plus images and videos.
    const INTERACTIVE = [
        "a[href]", "button", "[role='button']", "input", "select", "textarea", "summary",
        "[data-modal-target]", "[data-modal-close]", "[data-overlay='close']",
    ].join(", ");
    const MEDIA = "img, video";

    // Controls that open or close a drawer/overlay. Clicking one quiets the glitch
    // for the length of the transition (side-modal.js / view-projects.js use GSAP's
    // 0.725s default), so nothing glitches as content slides in or out.
    const TRANSITION = "[data-modal-target], [data-modal-close], .project-button, [data-overlay='close']";
    const QUIET_MS = 900;
    const MIN_MEDIA_SIZE = 48; // skip icons; matches the core's own media cutoff
    // Smallest glitch spot (CSS px). The shader picks glitch cells on a 28px grid by
    // distance from the cursor, so a spot under ~2 cells wide often shows nothing.
    const MIN_RADIUS = 64;

    function makeOutput() {
        const output = document.createElement("canvas");
        output.className = "glitch-output";
        output.setAttribute("aria-hidden", "true");
        return output;
    }

    // Live HTML: wrap `el` in a source canvas so its rendered HTML gets glitched.
    // `wrapperClass` lets a region carry extra layout (e.g. the fixed header).
    // `fitWidth` sizes the wrapper to the element's own width, for elements that
    // aren't full-width (a canvas has no width of its own to shrink-wrap to).
    function mountLive(el, wrapperClass, fitWidth) {
        const wrapper = document.createElement("div");
        wrapper.className = "glitch-host glitch-live" + (wrapperClass ? " " + wrapperClass : "");
        const source = document.createElement("canvas");
        source.className = "glitch-source";
        const output = makeOutput();

        el.parentNode.insertBefore(wrapper, el);
        source.appendChild(el);
        wrapper.append(source, output);

        // A canvas doesn't size itself from its children, so follow the content's height.
        const sizer = new ResizeObserver(() => {
            const height = el.offsetHeight;
            source.style.height = height + "px";
            // glitch.js pins the output canvas to the content's size but skips that when
            // the content collapses to 0 (a project overlay closing), leaving the old
            // height behind and the landing page scrollable. Collapse it here instead.
            if (height === 0) output.style.height = "0px";
            if (fitWidth) wrapper.style.width = el.offsetWidth + "px";
        });
        sizer.observe(el);

        // Starts with hover off; the pointer gate below turns it on per element.
        const instance = G.createGlitch({ source, content: el, output }, { ...TARGETS.interactive.config, trigger: "manual" });
        if (!instance) {
            // Couldn't start (e.g. no WebGL2): put the element back exactly as it was.
            sizer.disconnect();
            wrapper.parentNode.insertBefore(el, wrapper);
            wrapper.remove();
            return null;
        }
        return { wrapper, instance, state: "manual" };
    }

    // The interactive element or media under the pointer, or null.
    function hoverTarget(node) {
        if (!(node instanceof Element)) return null;
        const interactive = node.closest(INTERACTIVE);
        if (interactive) return interactive;
        const media = node.closest(MEDIA);
        if (media) {
            const rect = media.getBoundingClientRect();
            if (rect.width >= MIN_MEDIA_SIZE && rect.height >= MIN_MEDIA_SIZE) return media;
        }
        return null;
    }

    // Settings for whatever's hovered in live-HTML mode: images/videos or controls.
    function configFor(el) {
        return el.matches(MEDIA) ? TARGETS.media.config : TARGETS.interactive.config;
    }

    // Glitch spot sized to the element: half its longest side, between MIN_RADIUS
    // and the settings' radius. Images/videos use the radius as is (0 = the whole
    // region). `config` defaults to the element's own target's settings.
    function radiusFor(el, config = configFor(el)) {
        if (el.matches(MEDIA)) return config.radius;
        const cap = config.radius > 0 ? config.radius : Infinity;
        const rect = el.getBoundingClientRect();
        return Math.round(Math.min(Math.max(Math.max(rect.width, rect.height) / 2, MIN_RADIUS), cap));
    }

    // Whole page as live HTML: header, main section, project overlays, modals.
    // Everything except the gradient background canvas. Hover only glitches while
    // the pointer is over an interactive element, image or video.
    function initLive() {
        const regions = [];
        const add = (region) => region && regions.push(region);

        const header = document.querySelector(".header");
        if (header) add(mountLive(header, "glitch-header"));

        const main = document.querySelector(".main-section");
        if (main) add(mountLive(main));

        // The overlay container is absolutely positioned, so glitch its contents
        // (all project overlays, stacked in normal flow) rather than the container.
        const overlayWrap = document.querySelector(".overlay-wrap");
        if (overlayWrap) {
            const inner = document.createElement("div");
            inner.className = "glitch-overlay-content";
            inner.append(...overlayWrap.childNodes);
            overlayWrap.appendChild(inner);
            add(mountLive(inner));
        }

        document.querySelectorAll("[data-modal-name] .modal__content").forEach((content) => {
            add(mountLive(content));
        });

        // Modal close buttons sit outside .modal__content (absolutely positioned in
        // the card's corner), so each gets its own small region.
        document.querySelectorAll(".modal__btn-close").forEach((button) => {
            add(mountLive(button, "glitch-corner", true));
        });

        // Quiet period: intensity 0 cuts any glitch already playing (e.g. the hover
        // burst from landing on "About me" just before clicking it).
        let quietUntil = 0;
        let quietTimer = 0;
        function quiet() {
            quietUntil = performance.now() + QUIET_MS;
            regions.forEach((r) => r.instance.setOptions({ intensity: 0 }));
            clearTimeout(quietTimer);
            quietTimer = setTimeout(() => {
                regions.forEach((r) => {
                    const config = r.target ? configFor(r.target) : TARGETS.interactive.config;
                    r.instance.setOptions({ intensity: config.intensity });
                });
            }, QUIET_MS);
        }
        const onActivate = (event) => {
            if (event.target instanceof Element && event.target.closest(TRANSITION)) quiet();
        };
        document.addEventListener("pointerdown", onActivate, { capture: true, passive: true });
        document.addEventListener("click", onActivate, { capture: true }); // keyboard activation

        // Each region remembers the element it's glitching. The glitch is clipped to
        // that element's box (patched `clip` option in glitch.js), so a wide button's
        // spot can't spill onto the paragraph above it. On leaving, only the trigger
        // turns off and the clip stays, so the fading tail stays inside the element too.
        let current = null;
        function update(target) {
            const region = target && regions.find((r) => r.wrapper.contains(target));
            const quietNow = performance.now() < quietUntil;
            const landed = region && target !== current;
            current = region ? target : null;

            regions.forEach((r) => {
                if (r === region) {
                    if (r.target === target && r.state === "hover") return;
                    r.target = target;
                    r.state = "hover";
                    // The target's current settings, picked up on every landing.
                    r.instance.setOptions({
                        ...configFor(target),
                        trigger: "hover",
                        radius: radiusFor(target),
                        clip: target,
                    });
                } else if (r.state !== "manual") {
                    r.state = "manual";
                    r.instance.setOptions({ trigger: "manual" });
                }
            });

            // Crossing a small control is only a few px of movement, too little to
            // build up a visible glitch, so landing on a new control fires one burst.
            if (landed && !target.matches(MEDIA) && !quietNow) region.instance.burst();
        }

        // Capture phase on document runs before the core's window listener, so the
        // move that lands on an element already counts toward its glitch.
        document.addEventListener("pointermove", (event) => update(hoverTarget(event.target)), {
            capture: true,
            passive: true,
        });
        document.documentElement.addEventListener("pointerleave", () => update(null));
    }

    // Fallback for browsers without html-in-canvas: only pixels from images and
    // videos can be read, so each content image/video gets its own glitch.
    //
    // Each glitch is a WebGL canvas and browsers cap how many can live at once
    // (Chrome: 16; past that the oldest are silently killed). The page has ~26
    // images, so glitches are created lazily, the first time the pointer moves onto
    // an image, and at most MAX_ACTIVE are kept; the least recently hovered one is
    // destroyed to make room.
    const MAX_ACTIVE = 8;

    function initMedia() {
        const hosts = new Set();
        const addHost = (host) => {
            host.classList.add("glitch-host"); // positioning for the overlay canvas, set up front so layout never shifts
            hosts.add(host);
        };

        document.querySelectorAll(".overlay-img__wrap").forEach(addHost);

        // About Me photo: it's a flex item in its header, so glitch the header (the
        // core only draws the largest image inside, i.e. the photo) instead of
        // wrapping the image and breaking the row layout.
        document.querySelectorAll(".about-me_header").forEach(addHost);

        document.querySelectorAll(".project-image, .project-video").forEach((el) => {
            if (el.closest(".overlay-img__wrap")) return; // already covered above
            const host = document.createElement("div");
            host.className = "glitch-media";
            el.parentNode.insertBefore(host, el);
            host.appendChild(el);
            addHost(host);
        });

        // host -> { output, instance }; Map order doubles as least-recently-hovered order.
        const active = new Map();

        function release(host) {
            const entry = active.get(host);
            if (!entry) return;
            active.delete(host);
            entry.instance.destroy();
            // Free the WebGL context now rather than whenever the canvas is collected.
            entry.output.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
            entry.output.remove();
        }

        function activate(host) {
            if (active.has(host)) {
                // Mark as most recently hovered, and pick up any settings changes.
                const entry = active.get(host);
                active.delete(host);
                active.set(host, entry);
                entry.instance.setOptions({ ...TARGETS.media.config });
                return;
            }
            while (active.size >= MAX_ACTIVE) release(active.keys().next().value);
            const output = makeOutput();
            host.appendChild(output);
            const instance = G.createGlitch({ output, content: host }, { ...TARGETS.media.config });
            if (!instance) {
                output.remove();
                return;
            }
            active.set(host, { output, instance });
        }

        let lastHost = null;
        document.addEventListener("pointermove", (event) => {
            if (!(event.target instanceof Element)) return;
            let host = event.target.closest(".glitch-host");
            while (host && !hosts.has(host)) host = host.parentElement?.closest(".glitch-host") ?? null;
            if (host === lastHost) return;
            lastHost = host;
            if (host) activate(host);
        }, { capture: true, passive: true });
    }

    // Both modes: glitch.js caches each glitch's on-screen position and only
    // re-measures on scroll, resize or a CSS transitionend/animationend. GSAP slides
    // fire none of those, so a drawer measured off-screen never sees the pointer as
    // "over" it. Once a drawer/overlay transition has finished, a bubbling
    // transitionend from <body> makes every glitch re-measure.
    function remeasureAfterTransitions() {
        let timer = 0;
        const onActivate = (event) => {
            if (!(event.target instanceof Element) || !event.target.closest(TRANSITION)) return;
            clearTimeout(timer);
            timer = setTimeout(() => {
                document.body.dispatchEvent(new Event("transitionend", { bubbles: true }));
            }, QUIET_MS);
        };
        document.addEventListener("pointerdown", onActivate, { capture: true, passive: true });
        document.addEventListener("click", onActivate, { capture: true }); // keyboard activation
    }

    // Desktop only: index.html loads these scripts only when this matches; this check
    // keeps the rule if the scripts are ever loaded another way. Keep the query in
    // step with index.html. Checked once on load, so resizing doesn't toggle it.
    const GLITCH_DESKTOP = "(min-width: 992px) and (hover: hover) and (pointer: fine)";

    function init() {
        if (!window.matchMedia(GLITCH_DESKTOP).matches) return;
        if (G.supportsHtmlInCanvas()) initLive();
        else initMedia();
        remeasureAfterTransitions();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
