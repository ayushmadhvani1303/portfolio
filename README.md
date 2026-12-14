# Ayush Madhvani: 3D CGI portfolio

The source of [ayushmadhvani.pages.dev](https://ayushmadhvani.pages.dev), the portfolio of Ayush Madhvani, a 3D CGI and product visualization artist in Mumbai.

Every image, film and 3D model on the site comes from my own Blender projects, made under my studio name, AYMAVE.

## What it does

- **X-ray hero.** The Obsidian 01 sneaker runs in real time in WebGL. A lens under the cursor cuts through the finished materials to the clay model and the wireframe underneath. It is done with screen-space discard in the material shaders, so there is no second render pass.
- **Particle story.** On scroll, each model is sampled into tens of thousands of points (area-weighted per mesh). A vertex shader morphs them from the sneaker to the Dune ring to the AYMAVÈ bottle, using per-point delays and simplex-noise drift. Each product dissolves back into a solid model, with a noise-driven gold edge.
- **WebGL gallery.** The project covers are drawn as GPU planes that stay synced to the DOM. They react to scroll velocity and to the cursor.
- **Case study viewer.** You can turn each model and switch between Final, Clay and Wireframe.
- **Page transitions** use the View Transitions API through Astro's ClientRouter, with a shared cover image between the grid and the case study.
- **Fallbacks.** With reduced motion, no WebGL or software-only graphics, the site shows the still renders. All content is in the HTML.

## Stack

Astro 7, TypeScript, three.js, GSAP ScrollTrigger and SplitText, Lenis. Models are exported from Blender 5.2 as glTF and compressed with gltf-transform (meshopt, simplification). The bottle is 80 KB.

## Quality checks

- `npm run check`: TypeScript and Astro diagnostics.
- `npm test`: Playwright on desktop and phone sizes. It checks that every page loads without errors, horizontal overflow or missing alt text, and covers SEO tags, contact links and the reduced-motion fallback.
- GitHub Actions runs both on every push, plus a Lighthouse pass.

## Run it

```sh
npm install
npm run dev
```

The content lives in `src/content/work/*.md`, one file per project. To add a project, add a file and its renders in `src/assets/work/<slug>/`.

## Contact

ayush4worknow@gmail.com · Instagram [@aymave.studio](https://instagram.com/aymave.studio)
