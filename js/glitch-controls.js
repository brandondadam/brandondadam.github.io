// Glitch tuning panel (dev only). Pick a glitch target, adjust its settings with the
// sliders, then hover that target to see the change: every effect reads its target's
// settings each time it fires. "Copy config" copies the target's full settings, ready
// to paste into chat so they can be written into js/glitch-init.js (TARGETS).
//
// Shows only when the site runs locally (localhost, 127.0.0.1 or a file:// page),
// and only where the glitch runs (desktop). Nothing is saved: reloading restores the
// settings from the code. To remove it entirely, comment out its <script> line in
// index.html.

(function () {
    const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]", "::1"];
    if (location.protocol !== "file:" && !LOCAL_HOSTS.includes(location.hostname)) return;

    // The controls, grouped and ordered like the settings in glitch-init.js. Ranges
    // follow the Canvas UI docs; the number boxes accept values past the slider.
    const GROUPS = [
        ["Timing", [
            { key: "intensity", min: 0, max: 2, step: 0.05, help: "Overall strength" },
            { key: "duration", min: 0.05, max: 2, step: 0.05, help: "Burst length, seconds" },
            { key: "rate", min: 1, max: 60, step: 1, help: "Pattern changes per second; lower is calmer" },
            { key: "radius", min: 0, max: 400, step: 1, help: "Glitch spot size, CSS px. Buttons and hero words: the largest a spot can get (spots are sized to the element). Images: the spot around the cursor. 0 = no limit" },
            { key: "legibility", min: 0, max: 1, step: 0.05, help: "Text protection, 0 to 1. Chrome's live mode only" },
        ]],
        ["Tearing", [
            { key: "slices", min: 3, max: 80, step: 1, help: "Tear snap count; lower is chunkier" },
            { key: "shift", min: 0, max: 200, step: 1, help: "Slice shift distance, CSS px" },
            { key: "angle", min: 0, max: 180, step: 1, help: "Slice direction, degrees (90 tears up and down)" },
            { key: "blocks", min: 0, max: 1, step: 0.05, help: "Displaced block amount" },
            { key: "blockSize", min: 8, max: 200, step: 1, help: "Block height, CSS px" },
            { key: "wave", min: 0, max: 60, step: 1, help: "Sideways wobble, CSS px" },
            { key: "jitter", min: 0, max: 30, step: 0.5, help: "Per-line shake, CSS px" },
            { key: "roll", min: 0, max: 1, step: 0.05, help: "Vertical roll during bursts" },
            { key: "smear", min: 0, max: 1, step: 0.05, help: "Pixel-stretch streaks" },
        ]],
        ["Mosaic", [
            { key: "pixelate", min: 0, max: 1, step: 0.05, help: "Share of the frame dropping to mosaic" },
            { key: "pixelSize", min: 2, max: 64, step: 1, help: "Mosaic cell size, CSS px" },
            { key: "mosh", min: 0, max: 1, step: 0.05, help: "Datamosh block hold" },
        ]],
        ["Color", [
            { key: "rgbShift", min: 0, max: 30, step: 0.5, help: "Colour split, CSS px" },
            { key: "rgbAngle", min: 0, max: 360, step: 1, help: "Colour split direction, degrees" },
            { key: "colorA", color: true, help: "First split / artifact colour" },
            { key: "colorB", color: true, help: "Second split / artifact colour" },
            { key: "corrupt", min: 0, max: 1, step: 0.05, help: "Channel swaps, inversions, two-tone blocks" },
        ]],
        ["Overlays", [
            { key: "bars", min: 0, max: 1, step: 0.05, help: "Solid dropout bars" },
            { key: "noise", min: 0, max: 1, step: 0.05, help: "Analog noise and line flicker" },
            { key: "scanlines", min: 0, max: 1, step: 0.05, help: "Scanline strength" },
            { key: "flicker", min: 0, max: 1, step: 0.05, help: "Brightness flicker" },
        ]],
    ];

    // Targets that only glitch in Chrome's live (html-in-canvas) mode.
    const LIVE_ONLY = ["interactive"];

    const STYLE = `
#glitch-tuner { position: fixed; right: 16px; bottom: 16px; z-index: 2147483000; width: 320px;
  max-height: calc(100vh - 32px); display: flex; flex-direction: column; box-sizing: border-box;
  background: rgba(14, 14, 14, .96); color: #e8e8e8; border: 1px solid #333; border-radius: 8px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, .55); font: 12px/1.4 ui-monospace, Menlo, Consolas, monospace;
  text-transform: none; letter-spacing: normal; }
#glitch-tuner *, #glitch-tuner *::before, #glitch-tuner *::after { box-sizing: border-box; }
#glitch-tuner .gt-head { display: flex; align-items: center; justify-content: space-between;
  gap: 8px; padding: 8px 10px; border-bottom: 1px solid #2c2c2c; }
#glitch-tuner .gt-title { font-weight: 700; color: #C9FD3F; }
#glitch-tuner .gt-body { overflow-y: auto; padding: 8px 10px; overscroll-behavior: contain; }
#glitch-tuner .gt-target { display: flex; align-items: center; gap: 6px; margin: 0 0 4px;
  font-weight: 400; cursor: pointer; }
#glitch-tuner .gt-target.is-disabled { opacity: .45; cursor: default; }
#glitch-tuner .gt-hint { color: #9a9a9a; margin: 6px 0 4px; }
#glitch-tuner details { border-top: 1px solid #262626; padding: 6px 0; }
#glitch-tuner summary { cursor: pointer; color: #C9FD3F; list-style: revert; }
#glitch-tuner .gt-row { display: grid; grid-template-columns: 82px 1fr 58px; gap: 6px;
  align-items: center; margin: 5px 0 0; font-weight: 400; }
#glitch-tuner .gt-row span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: help; }
#glitch-tuner input[type=range] { width: 100%; margin: 0; accent-color: #C9FD3F; }
#glitch-tuner input[type=number] { width: 100%; margin: 0; padding: 2px 4px; font: inherit;
  color: #e8e8e8; background: #1e1e1e; border: 1px solid #383838; border-radius: 4px; }
#glitch-tuner input[type=color] { grid-column: 2 / 4; width: 100%; height: 22px; margin: 0;
  padding: 0; border: 1px solid #383838; border-radius: 4px; background: none; cursor: pointer; }
#glitch-tuner .gt-foot { display: flex; align-items: center; gap: 6px; padding: 8px 10px;
  border-top: 1px solid #2c2c2c; }
#glitch-tuner button { margin: 0; padding: 4px 10px; font: inherit; color: #e8e8e8;
  background: #262626; border: 1px solid #3a3a3a; border-radius: 4px; cursor: pointer; }
#glitch-tuner button:hover { background: #333; }
#glitch-tuner .gt-copy { color: #111; background: #C9FD3F; border-color: #C9FD3F; }
#glitch-tuner .gt-copy:hover { background: #d8ff6e; }
#glitch-tuner .gt-status { color: #9a9a9a; margin-left: auto; }
#glitch-tuner.is-collapsed .gt-body, #glitch-tuner.is-collapsed .gt-foot { display: none; }
#glitch-tuner.is-collapsed .gt-head { border-bottom: 0; }
`;

    // Colours are [r, g, b] in 0–1 in the settings, "#RRGGBB" in the colour inputs.
    function toHex(rgb) {
        return "#" + rgb.map((v) => Math.round(Math.min(Math.max(v, 0), 1) * 255)
            .toString(16).padStart(2, "0")).join("").toUpperCase();
    }
    function fromHex(hex) {
        return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    }
    // Trims float noise (0.30000000000000004 → 0.3).
    const clean = (value) => Number(Number(value).toFixed(4));

    function el(tag, props = {}, children = []) {
        const node = document.createElement(tag);
        Object.assign(node, props);
        node.append(...children);
        return node;
    }

    function start() {
        const G = window.CanvasGlitch;
        if (!G || !G.targets) return; // glitch isn't running here (phones, tablets, no WebGL2)

        const names = Object.keys(G.targets);
        const live = G.supportsHtmlInCanvas();
        const usable = (name) => live || !LIVE_ONLY.includes(name);
        let current = names.find(usable) || names[0];

        document.head.append(el("style", { textContent: STYLE }));

        // Target picker.
        const targetList = el("div");
        const hint = el("p", { className: "gt-hint" });
        names.forEach((name) => {
            const target = G.targets[name];
            const radio = el("input", {
                type: "radio",
                name: "glitch-tuner-target",
                value: name,
                checked: name === current,
                disabled: !usable(name),
            });
            radio.addEventListener("change", () => {
                current = name;
                refresh();
            });
            const note = usable(name) ? "" : " (needs Chrome live mode)";
            targetList.append(el("label", {
                className: "gt-target" + (usable(name) ? "" : " is-disabled"),
            }, [radio, target.label + note]));
        });

        // One row per setting; `inputs` maps each key to a function that shows a value.
        const inputs = {};
        const sections = GROUPS.map(([title, params]) => {
            const rows = params.map((param) => {
                const name = el("span", { textContent: param.key, title: param.help });
                if (param.color) {
                    const picker = el("input", { type: "color", title: param.help });
                    picker.addEventListener("input", () => {
                        G.targets[current].config[param.key] = fromHex(picker.value);
                    });
                    inputs[param.key] = (value) => { picker.value = toHex(value); };
                    return el("label", { className: "gt-row" }, [name, picker]);
                }
                const range = el("input", { type: "range", min: param.min, max: param.max, step: param.step });
                const box = el("input", { type: "number", step: param.step });
                range.addEventListener("input", () => {
                    const value = clean(range.value);
                    box.value = value;
                    G.targets[current].config[param.key] = value;
                });
                box.addEventListener("input", () => {
                    const value = parseFloat(box.value);
                    if (!Number.isFinite(value)) return;
                    range.value = value;
                    G.targets[current].config[param.key] = clean(value);
                });
                inputs[param.key] = (value) => {
                    range.value = value;
                    box.value = clean(value);
                };
                return el("label", { className: "gt-row" }, [name, range, box]);
            });
            return el("details", { open: true }, [el("summary", { textContent: title }), ...rows]);
        });

        function refresh() {
            const target = G.targets[current];
            hint.textContent = target.hint || "";
            GROUPS.forEach(([, params]) => params.forEach((param) => {
                inputs[param.key](target.config[param.key]);
            }));
        }

        // The full settings for the current target, laid out like glitch-init.js.
        function configText() {
            const target = G.targets[current];
            const lines = [`// Glitch config: ${target.label} (${current})`, "{"];
            GROUPS.forEach(([title, params]) => {
                lines.push(`    // ${title}`);
                params.forEach((param) => {
                    const value = target.config[param.key];
                    const text = param.color ? `hexColor("${toHex(value)}")` : clean(value);
                    lines.push(`    ${param.key}: ${text},`);
                });
            });
            lines.push("}");
            return lines.join("\n");
        }

        const status = el("span", { className: "gt-status" });
        let statusTimer = 0;
        function say(message) {
            status.textContent = message;
            clearTimeout(statusTimer);
            statusTimer = setTimeout(() => { status.textContent = ""; }, 2500);
        }

        const copyButton = el("button", { type: "button", className: "gt-copy", textContent: "Copy config" });
        copyButton.addEventListener("click", () => {
            const text = configText();
            const copy = window.copyToClipboard || ((value) => navigator.clipboard.writeText(value));
            Promise.resolve()
                .then(() => copy(text))
                .then(() => say("Copied"))
                .catch(() => {
                    console.log(text);
                    say("Couldn't copy: logged to the console");
                });
        });

        const resetButton = el("button", { type: "button", textContent: "Reset", title: "Back to the values in the code" });
        resetButton.addEventListener("click", () => {
            const target = G.targets[current];
            Object.assign(target.config, G.BASE, target.overrides || {});
            refresh();
            say("Reset");
        });

        const collapseButton = el("button", { type: "button", textContent: "Hide" });
        const panel = el("div", { id: "glitch-tuner" }, [
            el("div", { className: "gt-head" }, [
                el("span", { className: "gt-title", textContent: "Glitch tuning" }),
                collapseButton,
            ]),
            el("div", { className: "gt-body" }, [targetList, hint, ...sections]),
            el("div", { className: "gt-foot" }, [copyButton, resetButton, status]),
        ]);
        collapseButton.addEventListener("click", () => {
            const collapsed = panel.classList.toggle("is-collapsed");
            collapseButton.textContent = collapsed ? "Show" : "Hide";
        });

        // While a drawer is open, side-modal.js blocks wheel/touch scrolling outside the
        // drawer. Stopping those events here, before they reach it, keeps the panel
        // scrollable.
        ["wheel", "touchmove"].forEach((type) => {
            window.addEventListener(type, (event) => {
                if (event.target instanceof Node && panel.contains(event.target)) event.stopPropagation();
            }, { capture: true, passive: true });
        });

        document.body.append(panel);
        refresh();
    }

    // The glitch scripts are added by the loader in index.html and finish before the
    // page's load event.
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start);
})();
