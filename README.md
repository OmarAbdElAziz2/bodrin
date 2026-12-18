# BODRIN — محمصة قهوة مختصة / specialty coffee roastery

Static storefront (Arabic first, RTL, full English switch) plus the Express + Mongoose
API it talks to. No build step: the site is plain HTML, CSS and ES5-flavoured JS.

- **Live target:** https://omarabdelaziz2.github.io/bodrin/ (repo `bodrin`, branch `main`, Pages from root)
- **API base the front end expects:** `https://instinct-api.onrender.com/api/bodrin`
  (one constant: `assets/js/config.js` → `apiBase`)

## What is in here

```
index.html                 one page, RTL by default
assets/css/site.css        all styles, logical properties (RTL/LTR share one sheet)
assets/js/config.js        API base, delivery fee, free-delivery threshold
assets/js/i18n.js          every UI string, ar + en
assets/js/catalog.js       offline catalog: 8 drinks, 5 beans, 4 brew recipes, quiz content
assets/js/app.js           i18n switch, cards, quiz, brew calculator, cart, checkout, motion
assets/fonts/              Tajawal 500/700/800, arabic + latin subsets, self-hosted (58 KB total)
assets/img/                SVG mark (amber + white), favicon.svg, apple-touch-icon, og.jpg
assets/img/photos/         18 photographs, WebP + JPEG at two widths (see IMAGES.md)
api/bodrin.js              Express router + Mongoose models + seed — mounts at /api/bodrin
```

## The site

- **Products** render from `catalog.js` first, then are replaced by `GET /api/bodrin/products`
  when the API answers. If the API is down the page still works, from the bundled catalog.
- **Quiz** ("أي قهوة تناسبك؟"): four questions, weighted scoring over bean tags, returns a bean,
  a brew method and the recipe in grams. Calculated in the page; `POST /api/bodrin/quiz`
  records the answer and returns the same recommendation server-side.
- **Brew calculator**: method tabs (V60, espresso, French press, cold brew) and a dose slider;
  water, ratio, temperature, time and grind are computed live.
- **Order flow**: cart drawer → checkout sheet → `POST /api/bodrin/orders`. The server
  recomputes every price from the database, so the client never sets a total. If the API cannot
  be reached the checkout says so plainly and offers retry or an offline copy saved on the device
  (clearly labelled as not delivered).
- **Motion**: scroll reveals (IntersectionObserver), a layered 3D hero (pointer parallax across
  cup / label / beans planes), a roast curve that draws on scroll, and a marquee. Everything is
  transform/opacity only and respects `prefers-reduced-motion`.
- **Photographs**: real photographs throughout (hero, all 13 products, roast, quiz, brew, delivery
  band) from Pexels, downloaded and re-encoded as WebP with JPEG fallbacks. Phones get capped files
  through a `media` source. Credits and source pages: `IMAGES.md`.
- **Weight**: ~374 KB over 20 requests on first paint at 390px, fonts included; images below the
  fold are lazy. No framework and no 3D library: the hero depth is a photograph plus two CSS
  transforms, attached only after idle and only while the visual is on screen.

## Logo

`assets/img/mark.svg` (amber) and `mark-white.svg` (white) are the same monogram: a geometric
"B" whose lower bowl ends in a bean tip, 48×48 grid, 7px stroke so it holds at 24px in the nav.
`favicon.svg` puts the same mark on an amber tile for tabs; `apple-touch-icon.png` is its 180px
raster; `og.png` is the 1200×630 social card.

## API (`api/bodrin.js`)

Mount inside the shared Node service, next to wird / devvault / dukkan / masr:

```js
// db.js      const APPS = ['wird', 'devvault', 'dukkan', 'masr', 'bodrin'];
// models.js  const BUILDERS = { ..., bodrin: require('./bodrin').models };
// routes.js  const BUILDERS = { ..., bodrin: require('./bodrin').routes };
```

That gives `/api/bodrin` on its own `bodrin` database, with the service's JWT auth.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/products` | `?kind=drink|bean`, public projection (no stock counts) |
| GET | `/products/:slug` | |
| GET | `/recipes`, `/recipes/:slug` | brew recipes |
| POST | `/quiz` | `{answers:{taste,flavour,time,gear}}` → recommendation + stored response |
| POST | `/orders` | `{customer,fulfilment,address,payment,items:[{slug,size,qty}]}` → 201 with code |
| GET | `/orders/:code?phone=` | phone must match to see the address |
| GET/PATCH | `/admin/orders`, `/admin/orders/:id` | JWT `owner`/`admin` |
| GET | `/admin/stats` | counts by status, revenue, top products |
| POST/PATCH/DELETE | `/admin/products` | create, edit, archive |
| POST | `/admin/seed` | idempotent catalog seed |

**Models:** `Product` (kind, bilingual name/tagline/notes, roast, tags, sizes with price + stock,
art hints), `Order` (code, status timeline, customer, fulfilment, address, payment, priced lines,
subtotal/deliveryFee/total), `Recipe`, `QuizResponse`.

**Rules the server enforces:** Egyptian mobile numbers only, 1–20 per line, 24 lines max,
delivery 25 EGP free over 300, pickup free, stock checked and decremented after the order is
written (a failed decrement cancels the order), 12 orders per IP per 10 minutes.

Seed once: `POST /admin/seed` or `node -e "require('./bodrin').seed(...)"` (see the file header).

## Placeholders to replace before it is real

The roastery is fictional, so these are invented: the Maadi address, the opening hours, the
prices, the roast dates and the Instagram/social handles (none linked). No phone number is
published on purpose. Swap them in `assets/js/i18n.js` (`footer.*`) and `assets/js/catalog.js`.

## Deploy

```bash
git push origin refs/heads/main:main      # repo: OmarAbdElAziz2/bodrin, Pages from main / root
```

`.nojekyll` is included so the `assets/` folder is served as-is.
