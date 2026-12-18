# Photographs

Every photograph on the site comes from Pexels under the Pexels License (free for commercial
use, no attribution required, modification allowed). Files are downloaded and re-encoded here;
nothing is hotlinked. Each is served as WebP with a JPEG fallback at two widths, and phones get a
capped file through a `media` source, so a phone never downloads a desktop-weight image.

| File (assets/img/photos) | Used for | Pexels page | Photographer |
| --- | --- | --- | --- |
| hero-760 / hero-1200 | hero | https://www.pexels.com/photo/40842926/ | jesus cortes |
| d-espresso-480 / 800 | Espresso card | https://www.pexels.com/photo/18604200/ | Wolf Art |
| d-flatwhite-480 / 800 | Flat white card | https://www.pexels.com/photo/33216070/ | Thiago Matos |
| d-cortado-480 / 800 | Cortado card | https://www.pexels.com/photo/30556590/ | Raymond Petrik |
| d-cappuccino-480 / 800 | Cappuccino card | https://www.pexels.com/photo/997670/ | Johnny Willz |
| d-latte-480 / 800 | Latte card | https://www.pexels.com/photo/894696/ | Juan Pablo Serrano |
| d-v60-480 / 800 | V60 card | https://www.pexels.com/photo/11069886/ | Burak Evlivan |
| d-coldbrew-480 / 800 | Cold brew card | https://www.pexels.com/photo/33241858/ | mehmetography |
| d-mocha-480 / 800 | Mocha card | https://www.pexels.com/photo/19202828/ | Nano Erdozain |
| b-ethiopia-480 / 800 | Ethiopia Yirgacheffe | https://www.pexels.com/photo/14498531/ | Pexels contributor "10" |
| b-colombia-480 / 800 | Colombia Huila | https://www.pexels.com/photo/41693304/ | Gabriele Donofrio |
| b-brazil-480 / 800 | Brazil Cerrado | https://www.pexels.com/photo/4081092/ | Pexels contributor "K" |
| b-house-480 / 800 | House blend | https://www.pexels.com/photo/28409854/ | Luis Arriaga |
| b-decaf-480 / 800 | Colombia Decaf | https://www.pexels.com/photo/34258683/ | Gosia K |
| roast-800 / 1200 | roast story band | https://www.pexels.com/photo/31890551/ | Alejandro Aznar |
| quiz-640 / 1000 | quiz column | https://www.pexels.com/photo/4927237/ | see Pexels page |
| brew-800 / 1200 | brew column | https://www.pexels.com/photo/4425744/ | Thomas Plets |
| cta-900 / 1400 | delivery band background (roasted beans in the bag; replaced the café-bar photo, which showed another shop's branded bag and machine) | https://www.pexels.com/photo/17442634/ | José Roberto Oliveira |
| beans-800 / 1400 | full-bleed bean band (same photograph as the Brazil card, cropped wide) | https://www.pexels.com/photo/4081092/ | Pexels contributor "K" |

Rebuild any file with:

```bash
magick source.jpg -auto-orient -resize '<W*2>x<H*2>^' -gravity center -crop '<W*2>x<H*2>+0+0' +repage \
  -resize '<W>x<H>' -strip -quality 80 -define webp:method=6 out-W.webp
```

Arabic alt text for every image lives with the product in `assets/js/catalog.js` and, for the
section photographs, in `assets/js/i18n.js` under `alt.*`, so it switches with the language.
