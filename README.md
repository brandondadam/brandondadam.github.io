![The portfolio's home page: the headline "Designing stuff that doesn't f***ing suck" in a pixel font, with a project list, About me and Get in touch buttons, over a dark animated gradient](media/portfolio-example.webp)

# Brandon D'Adam — Portfolio

The source for [brandondadam.design](https://brandondadam.design), my design portfolio. It's a single static page with no framework or build step: HTML, CSS and plain JavaScript, hosted for free on GitHub Pages.

The site started as a Webflow export and has since been rebuilt by hand (because Webflow got too expensive). Most of its personality comes from WebGL and canvas work layered over ordinary HTML.

## What's interesting in here

**A glitch effect on live HTML.** Hovering buttons, links, images and the hero heading tears the page apart in lime and violet, then snaps it back. It's built on [Canvas UI's Glitch](https://canvasui.dev/docs/components/glitch) component (a WebGL shader) and runs in one of two modes:

- **Live mode** (Chrome 157+): the page's real HTML is drawn into `<canvas layoutsubtree>` with the experimental [HTML-in-canvas](https://github.com/WICG/html-in-canvas) API, so text and buttons can be glitched while staying clickable.
- **Fallback mode** (every other browser with WebGL2): only images and video can be read as pixels, so only those glitch.

**A glitch that rewrites the headline.** Hovering "F\*\*\*ing" glitches *Designing stuff that doesn't f\*\*\*ing suck* into *Breaking rules that don't f\*\*\*ing matter* and back. The words are drawn onto a hidden canvas so the glitch shader can read them as pixels, and they swap at the peak of the glitch.

**A glitch tuning panel.** On `localhost` only, a small panel lets you adjust each glitch target's settings live and copy the result back into the code. See [Tuning the glitch](#tuning-the-glitch).

**An animated WebGL gradient background**, adapted from Stripe's homepage gradient (via [Kevin Hufnagl's version](https://kevinhufnagl.com)).

**GSAP animations**: a flickering, staggered intro sequence, and project pages that open with [Flip](https://gsap.com/docs/v3/Plugins/Flip/), morphing the project title from the list into the page header.

**Smaller touches:**
- Projects open via URL hashes (`/#proejctlink`), so they can be linked directly and work with the back button. Even though the site is a single page architecture.

## Browser support

| | Glitch effects | Everything else |
|---|---|---|
| Chrome 157+ (desktop) | Full: text, buttons, images | ✓ |
| Safari, Firefox, older Chrome (desktop) | Images, video and the hero heading | ✓ |
| Phones and tablets | Off: the glitch scripts never download | ✓ |

The glitch only loads on screens wider than 991px with a mouse or trackpad. It also turns itself off for visitors who've asked their system for reduced motion.

## Project structure

```
index.html              The whole site: home page, project pages, drawers
CNAME                   Custom domain for GitHub Pages
css/
  normalize.css         Browser reset
  scaling.css           Fluid scaling
  styles.css            Everything else
js/
  load-animations.js    Intro flicker sequence (GSAP)
  view-projects.js      Opening and closing projects (GSAP Flip, URL hashes)
  side-modal.js         About Me / Contact drawers
  copy-paste.js         Copy-email button
  gradient.js           WebGL gradient background
  glitch.js             Canvas UI Glitch library, with small site patches
  glitch-init.js        Glitch setup and per-target settings (desktop only)
  hero-glitch.js        Headline swap effect (desktop only)
  glitch-controls.js    Glitch tuning panel (localhost only)
fonts/                  OffBit (Power Type) and Instrument Sans
media/                  Images, video, icons, favicon and share image
```

GSAP is loaded from a CDN, and there is nothing to install.

## Running it locally

Any static file server works. From the repo folder, run either of these:

```sh
npx serve .
# or
python3 -m http.server 8000
```

Then open the address it prints, such as `http://localhost:3000` or `http://localhost:8000`. Use a server rather than opening `index.html` directly, so the scripts and fonts load the same way they do online. 

Test the glitch in a desktop browser window at least 992px wide.

## Tuning the glitch

When the site runs on `localhost`, a **Glitch tuning** panel appears in the bottom-right corner. To use it:

1. Pick a target: **Hero heading**, **Buttons & links** or **Images & video**.
2. Adjust the sliders, then hover that target. Changes apply the next time it glitches.
3. **Copy config** copies the target's full settings. Write them into that target's `overrides` in [`js/glitch-init.js`](js/glitch-init.js); only values that differ from the shared `BASE` need to be listed.

Settings reset when you reload the page. The panel never shows on the live site, but you can remove it completely by commenting out its `<script>` line near the end of `index.html`.

## Host your own copy on GitHub Pages

You're welcome to use this as a starting point for your own site. The content belongs to me, though: the text, case studies, photos, project media and logo. Replace all of it with your own (see [Licensing](#licensing)).

### 1. Get the code

Fork this repo, or clone it into a new repo of your own:

```sh
git clone https://github.com/brandondadam/brandondadam.github.io.git
```

The simplest setup is to name your repo `<your-username>.github.io`. The site then lives at `https://<your-username>.github.io`. Any other repo name works too, and is served at `https://<your-username>.github.io/<repo-name>/`.

### 2. Turn on GitHub Pages

In your repo, go to **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, then pick `main` and `/ (root)`. GitHub publishes the site a minute or two after each push to `main`. There's no build step.

### 3. Use your own domain, or none

**Without a custom domain:** delete the `CNAME` file in the repo. Otherwise GitHub keeps trying to serve the site at mine lol.

**With a custom domain:**

1. Replace the contents of `CNAME` with your domain, such as `example.com`. It should be one line, with no `https://`.
2. At your domain registrar, add these DNS records:

   | Type | Name | Value |
   |---|---|---|
   | A | `@` | `185.199.108.153` |
   | A | `@` | `185.199.109.153` |
   | A | `@` | `185.199.110.153` |
   | A | `@` | `185.199.111.153` |
   | CNAME | `www` | `<your-username>.github.io` |

   For IPv6, you can also add AAAA records for `@`: `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153` and `2606:50c0:8003::153`.
3. In **Settings → Pages**, enter the domain under **Custom domain**. Once the DNS check passes, tick **Enforce HTTPS**. DNS changes can take up to a day to spread.

GitHub's guide has the details: [Managing a custom domain for your GitHub Pages site](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).

### 4. Make it yours

- **Page details:** in the `<head>` of `index.html`, update the `<title>`, the descriptions and the share tags (`og:` and `twitter:`). The `og:image` URL points at an image in *this* repo, so change it to your own, ideally on your own domain, such as `https://example.com/media/og-meta.jpg`.
- **Icons:** replace `media/favicon.png`, `media/webclip.png` and `media/og-meta.jpg`, which is shown when the link is shared.
- **Content:** change the text, projects, photos, social links and the email address. The email is in the copy button in the Contact drawer.
- **Projects:** each project has a button in the project list and a matching page further down `index.html`, paired by order. If you add, remove or reorder projects, update the `projectHashes` list in [`js/view-projects.js`](js/view-projects.js) to match. It holds one URL name per project, in page order.
- **Colours:** the site colours are CSS variables at the top of `css/styles.css`. The gradient's colours are `--gradient-color-1` to `--gradient-color-4`. The glitch's colours are `colorA` and `colorB` in `js/glitch-init.js`.

## Licensing

There's no open-source license on this repo as a whole: the code is here to read and learn from. My content isn't licensed for reuse in any form: the copy, case studies, photos, project media and logo.

Some parts come from third parties under their own terms:

- **[Canvas UI Glitch](https://canvasui.dev/docs/components/glitch)** (`js/glitch.js`), © David Haz: MIT + Commons Clause. You may use it in your own site or product. You may not sell or redistribute the component itself. The full terms are at the top of the file.
- **WebGL gradient** (`js/gradient.js`): adapted from Stripe's homepage gradient, via Kevin Hufnagl.
- **[GSAP](https://gsap.com)**: free under GSAP's standard license.
- **[Osmo scaling system](https://osmo.supply/)** (`css/scaling.css`).
- **Fonts:** [Instrument Sans](https://fonts.google.com/specimen/Instrument+Sans) is under the SIL Open Font License. [OffBit](https://power-type.com/offbit) is by Power Type Foundry, under Power Type's own license; check its terms before using the font in your own project.
