/* BODRIN — catalog, brew recipes and quiz content.
   Bilingual (ar/en). Prices in Egyptian pounds, integers.
   This file is the offline fallback: if /api/bodrin/products answers, the
   server catalog replaces the drinks/beans arrays at runtime. */
(function () {
  'use strict';

  var DRINKS = [
    {
      slug: 'espresso',
      kind: 'drink',
      photo: 'd-espresso',
      alt: { ar: 'كوب إسبريسو كامل على طبق زجاجي على منضدة خشب داكنة', en: 'A full espresso glass on a glass saucer on a dark wooden counter' },
      name: { ar: 'إسبريسو', en: 'Espresso' },
      tagline: { ar: 'قلب المحمصة، 30 مللي', en: 'The heart of the roastery, 30ml' },
      notes: { ar: ['كاكاو داكن', 'كراميل'], en: ['Dark cocoa', 'Caramel'] },
      art: { style: 'cup', tone: '#3b2418', accent: '#d98324' },
      sizes: [
        { key: 'single', label: { ar: 'مفرد', en: 'Single' }, price: 45 },
        { key: 'double', label: { ar: 'مزدوج', en: 'Double' }, price: 55 }
      ],
      position: 1
    },
    {
      slug: 'flat-white',
      kind: 'drink',
      photo: 'd-flatwhite',
      alt: { ar: 'فلات وايت بحواف اللبن على طبق خشبي', en: 'Flat white with milk art on a wooden saucer' },
      name: { ar: 'فلات وايت', en: 'Flat white' },
      tagline: { ar: 'إسبريسو مزدوج مع لبن مخملي', en: 'Double shot, silky milk' },
      notes: { ar: ['بندق', 'حلاوة لبن'], en: ['Hazelnut', 'Milk sweetness'] },
      art: { style: 'cup', tone: '#4a2f1e', accent: '#f0a44b' },
      sizes: [{ key: 'regular', label: { ar: 'وسط', en: 'Regular' }, price: 70 }],
      position: 2
    },
    {
      slug: 'cortado',
      kind: 'drink',
      photo: 'd-cortado',
      alt: { ar: 'كورتادو في كوب زجاجي صغير على منضدة خشب', en: 'Cortado in a small glass on a wooden table' },
      name: { ar: 'كورتادو', en: 'Cortado' },
      tagline: { ar: 'متوازن، قهوة أكتر من لبن', en: 'Balanced, more coffee than milk' },
      notes: { ar: ['برتقال', 'شوكولاتة'], en: ['Orange', 'Chocolate'] },
      art: { style: 'cup', tone: '#42281a', accent: '#e08a2c' },
      sizes: [{ key: 'regular', label: { ar: 'وسط', en: 'Regular' }, price: 60 }],
      position: 3
    },
    {
      slug: 'cappuccino',
      kind: 'drink',
      photo: 'd-cappuccino',
      alt: { ar: 'كابوتشينو في مج داكن مع رغوة لبن', en: 'Cappuccino in a dark mug with milk foam' },
      name: { ar: 'كابوتشينو', en: 'Cappuccino' },
      tagline: { ar: 'رغوة كتيفة وقهوة واضحة', en: 'Thick foam, coffee up front' },
      notes: { ar: ['كاكاو', 'مكسرات'], en: ['Cocoa', 'Nuts'] },
      art: { style: 'cup', tone: '#503322', accent: '#ffc078' },
      sizes: [{ key: 'regular', label: { ar: 'وسط', en: 'Regular' }, price: 65 }],
      position: 4
    },
    {
      slug: 'latte',
      kind: 'drink',
      photo: 'd-latte',
      alt: { ar: 'لاتيه من فوق بفنّة لبن على منضدة خشب فاتحة', en: 'Latte seen from above with poured milk art' },
      name: { ar: 'لاتيه', en: 'Latte' },
      tagline: { ar: 'لبن دافي وحبة متوسطة التحميص', en: 'Warm milk, medium roast' },
      notes: { ar: ['كراميل', 'فانيلا'], en: ['Caramel', 'Vanilla'] },
      art: { style: 'cup', tone: '#5a3a26', accent: '#f6d3a3' },
      sizes: [{ key: 'regular', label: { ar: 'وسط', en: 'Regular' }, price: 70 }],
      position: 5
    },
    {
      slug: 'v60',
      kind: 'drink',
      photo: 'd-v60',
      alt: { ar: 'فلتر V60 وبيتصب عليه مية ساخنة والبن مبلول', en: 'A V60 dripper with hot water being poured over wet grounds' },
      name: { ar: 'V60 مختص', en: 'V60 pour-over' },
      tagline: { ar: 'تُحضّر أمامك، حبة واحدة مختارة', en: 'Brewed to order, single origin' },
      notes: { ar: ['ياسمين', 'خوخ'], en: ['Jasmine', 'Peach'] },
      art: { style: 'pour', tone: '#4b3020', accent: '#e08a2c' },
      sizes: [{ key: 'regular', label: { ar: 'كوب 250 مل', en: '250ml' }, price: 85 }],
      position: 6
    },
    {
      slug: 'cold-brew',
      kind: 'drink',
      photo: 'd-coldbrew',
      alt: { ar: 'كولد برو بالتلج في كوب زجاجي وحواليه حبوب قهوة', en: 'Cold brew with ice in a glass, coffee beans around it' },
      name: { ar: 'كولد برو', en: 'Cold brew' },
      tagline: { ar: '16 ساعة نقع على البارد', en: '16 hours cold steeped' },
      notes: { ar: ['شوكولاتة حلوة', 'تمر'], en: ['Sweet chocolate', 'Date'] },
      art: { style: 'iced', tone: '#3a2417', accent: '#e6a866' },
      sizes: [{ key: 'regular', label: { ar: 'كوب 300 مل', en: '300ml' }, price: 75 }],
      position: 7
    },
    {
      slug: 'mocha',
      kind: 'drink',
      photo: 'd-mocha',
      alt: { ar: 'موكا في كوب زجاجي طويل مع كريمة وشوكولاتة', en: 'Mocha in a tall glass with cream and chocolate' },
      name: { ar: 'موكا', en: 'Mocha' },
      tagline: { ar: 'شوكولاتة داكنة وإسبريسو', en: 'Dark chocolate and espresso' },
      notes: { ar: ['شوكولاتة', 'بندق'], en: ['Chocolate', 'Hazelnut'] },
      art: { style: 'cup', tone: '#38200f', accent: '#c9761f' },
      sizes: [{ key: 'regular', label: { ar: 'وسط', en: 'Regular' }, price: 80 }],
      position: 8
    }
  ];

  var BEANS = [
    {
      slug: 'ethiopia-yirgacheffe',
      kind: 'bean',
      photo: 'b-ethiopia',
      alt: { ar: 'حبوب قهوة محمصة عن قرب، لونها بني متوسط', en: 'Close-up of roasted coffee beans in a medium brown' },
      name: { ar: 'إثيوبيا يرقاتشيف', en: 'Ethiopia Yirgacheffe' },
      tagline: { ar: 'غسيل · 1950–2200 م', en: 'Washed · 1,950–2,200 m' },
      origin: { ar: 'يرقاتشيف، إثيوبيا', en: 'Yirgacheffe, Ethiopia' },
      process: { ar: 'غسيل كامل', en: 'Fully washed' },
      roast: 'light',
      roastLabel: { ar: 'تحميص فاتح', en: 'Light roast' },
      notes: { ar: ['ياسمين', 'برغموت', 'خوخ'], en: ['Jasmine', 'Bergamot', 'Peach'] },
      description: {
        ar: 'حبة فاتحة ومشرقة، حموضة عالية نظيفة وحلاوة زي الشاي. أحسن حاجة لها الفلتر: V60 أو كيمكس.',
        en: 'A bright, clean cup with high acidity and tea-like sweetness. Made for filter: V60 or Chemex.'
      },
      tags: ['fruity', 'light', 'black'],
      art: { style: 'bag', tone: '#8a4b1f', accent: '#f0a44b' },
      sizes: [
        { key: '250g', label: { ar: '250 جم', en: '250g' }, price: 250 },
        { key: '500g', label: { ar: '500 جم', en: '500g' }, price: 460 }
      ],
      position: 1
    },
    {
      slug: 'colombia-huila',
      kind: 'bean',
      photo: 'b-colombia',
      alt: { ar: 'حبوب قهوة محمصة عن قرب بلمعة زيت خفيفة', en: 'Close-up of roasted beans with a light oil sheen' },
      name: { ar: 'كولومبيا هويلا', en: 'Colombia Huila' },
      tagline: { ar: 'عملية عسلية · 1750 م', en: 'Honey process · 1,750 m' },
      origin: { ar: 'هويلا، كولومبيا', en: 'Huila, Colombia' },
      process: { ar: 'عملية عسلية', en: 'Honey' },
      roast: 'medium',
      roastLabel: { ar: 'تحميص متوسط', en: 'Medium roast' },
      notes: { ar: ['كراميل', 'بندق', 'برتقال'], en: ['Caramel', 'Hazelnut', 'Orange'] },
      description: {
        ar: 'الحبة اللي تنفع لكل حاجة: حلاوة كراميل وحموضة برتقال خفيفة. مظبوطة فلتر وإسبريسو.',
        en: 'The all-rounder: caramel sweetness with a light orange acidity. Works as filter and as espresso.'
      },
      tags: ['chocolate', 'nutty', 'medium', 'milk'],
      art: { style: 'bag', tone: '#7a4522', accent: '#e6a866' },
      sizes: [
        { key: '250g', label: { ar: '250 جم', en: '250g' }, price: 240 },
        { key: '500g', label: { ar: '500 جم', en: '500g' }, price: 440 }
      ],
      position: 2
    },
    {
      slug: 'brazil-cerrado',
      kind: 'bean',
      photo: 'b-brazil',
      alt: { ar: 'حبة محمصة كبيرة في وسط حبوب على منضدة خشب فاتحة', en: 'One large roasted bean among others on a pale wooden surface' },
      name: { ar: 'البرازيل سيرادو', en: 'Brazil Cerrado' },
      tagline: { ar: 'مجففة طبيعي · 1100 م', en: 'Natural · 1,100 m' },
      origin: { ar: 'سيرادو، البرازيل', en: 'Cerrado, Brazil' },
      process: { ar: 'مجففة طبيعي', en: 'Natural' },
      roast: 'medium-dark',
      roastLabel: { ar: 'تحميص متوسط غامق', en: 'Medium-dark roast' },
      notes: { ar: ['شوكولاتة', 'جوز', 'حلاوة دبس'], en: ['Chocolate', 'Walnut', 'Molasses'] },
      description: {
        ar: 'ثقيلة وحلوة وقليلة الحموضة. اللي بيحب قهوته مع لبن أو إسبريسو غامق هيلاقيها بيته.',
        en: 'Heavy, sweet and low in acidity. The one for milk drinks and dark espresso.'
      },
      tags: ['chocolate', 'nutty', 'dark', 'milk'],
      art: { style: 'bag', tone: '#5e3419', accent: '#c9761f' },
      sizes: [
        { key: '250g', label: { ar: '250 جم', en: '250g' }, price: 210 },
        { key: '500g', label: { ar: '500 جم', en: '500g' }, price: 390 }
      ],
      position: 3
    },
    {
      slug: 'house-blend',
      kind: 'bean',
      photo: 'b-house',
      alt: { ar: 'حبوب البيتش بلند محمصة غامقة عن قرب', en: 'Close-up of dark roasted house blend beans' },
      name: { ar: 'بيتش بلند بودرين', en: 'BODRIN House blend' },
      tagline: { ar: 'برازيل + كولومبيا · تحميص المحمصة', en: 'Brazil + Colombia, our daily roast' },
      origin: { ar: 'البرازيل وكولومبيا', en: 'Brazil and Colombia' },
      process: { ar: 'بلند', en: 'Blend' },
      roast: 'medium-dark',
      roastLabel: { ar: 'تحميص متوسط غامق', en: 'Medium-dark roast' },
      notes: { ar: ['كاكاو', 'مكسرات', 'عسل'], en: ['Cocoa', 'Nuts', 'Honey'] },
      description: {
        ar: 'البلند اليومي بتاعنا: ثابت الطعم مهما اختلف الموسم، وبيطلع حلو مع اللبن ومع المية.',
        en: 'Our everyday blend: consistent cup to cup, sweet with milk and without.'
      },
      tags: ['chocolate', 'nutty', 'dark', 'milk'],
      art: { style: 'bag', tone: '#6b3a1c', accent: '#e08a2c' },
      sizes: [
        { key: '250g', label: { ar: '250 جم', en: '250g' }, price: 195 },
        { key: '500g', label: { ar: '500 جم', en: '500g' }, price: 360 }
      ],
      position: 4
    },
    {
      slug: 'decaf-colombia',
      kind: 'bean',
      photo: 'b-decaf',
      alt: { ar: 'حبوب قهوة محمصة على خلفية غامقة', en: 'Roasted coffee beans on a dark background' },
      name: { ar: 'ديكاف كولومبيا', en: 'Colombia Decaf' },
      tagline: { ar: 'منزوعة الكافيين بقصب السكر', en: 'Sugarcane decaf' },
      origin: { ar: 'كولومبيا', en: 'Colombia' },
      process: { ar: 'إزالة كافيين بقصب السكر', en: 'Sugarcane decaffeination' },
      roast: 'medium',
      roastLabel: { ar: 'تحميص متوسط', en: 'Medium roast' },
      notes: { ar: ['شوكولاتة باللبن', 'تفاح'], en: ['Milk chocolate', 'Apple'] },
      description: {
        ar: 'من غير كافيين ومن غير ما تخسر الطعم. لقهوة بعد العشا أو للي بيحسب نومه.',
        en: 'No caffeine, no lost flavour. For after dinner or when sleep matters.'
      },
      tags: ['chocolate', 'medium', 'decaf'],
      art: { style: 'bag', tone: '#4c3a2a', accent: '#d9c3a3' },
      sizes: [
        { key: '250g', label: { ar: '250 جم', en: '250g' }, price: 240 },
        { key: '500g', label: { ar: '500 جم', en: '500g' }, price: 440 }
      ],
      position: 5
    }
  ];

  var RECIPES = [
    {
      slug: 'v60',
      method: 'v60',
      name: { ar: 'V60', en: 'V60' },
      dose: 15,
      ratio: 16,
      water: 240,
      tempC: 94,
      timeSeconds: 165,
      grind: { ar: 'متوسط ناعم، زي ملح البحر', en: 'Medium fine, like sea salt' },
      steps: {
        ar: ['بلل الفلتر بمية ساخنة وتخلص منها.', 'حط البن واعمل حفرة صغيرة في النص.', '30 جم مية لـ 30 ثانية (bloom).', 'كمّل المية على 3 مرات لحد 240 جم.', 'الوقت الكلي من 2:30 لـ 3 دقايق.'],
        en: ['Rinse the filter with hot water and discard.', 'Add the grounds, make a small well in the middle.', '30g water for 30 seconds to bloom.', 'Pour the rest in three rounds up to 240g.', 'Total brew time 2:30 to 3:00.']
      }
    },
    {
      slug: 'espresso',
      method: 'espresso',
      name: { ar: 'إسبريسو', en: 'Espresso' },
      dose: 18,
      ratio: 2,
      water: 36,
      tempC: 93,
      timeSeconds: 27,
      grind: { ar: 'ناعم جدًا، زي السكر البودرة', en: 'Very fine, like powdered sugar' },
      steps: {
        ar: ['18 جم في السلة، وزّعهم وضغطهم.', 'اشطف رأس الماكينة قبل ما تحط البورتافلتر.', 'استخرج 36 جم في 27 ثانية تقريبًا.', 'لو طلع حامض جدًا، نعّم الطحنة شوية. لو مر، خشنها.'],
        en: ['18g in the basket, distribute and tamp.', 'Flush the group head before locking in.', 'Pull 36g in about 27 seconds.', 'Too sour: grind finer. Too bitter: grind coarser.']
      }
    },
    {
      slug: 'press',
      method: 'press',
      name: { ar: 'فرنش بريس', en: 'French press' },
      dose: 18,
      ratio: 15,
      water: 270,
      tempC: 92,
      timeSeconds: 240,
      grind: { ar: 'خشن، زي حبيبات الملح الخشن', en: 'Coarse, like coarse salt' },
      steps: {
        ar: ['حط البن في البرس، وصب المية كلها مرة واحدة.', 'استنى 4 دقايق من غير ما تحرك.', 'اكسر الطبقة اللي فوق بالملعقة.', 'اضغط على راحتك وصب على طول.'],
        en: ['Add the grounds, pour all the water at once.', 'Wait four minutes, do not stir.', 'Break the crust with a spoon.', 'Press gently and pour straight away.']
      }
    },
    {
      slug: 'cold-brew',
      method: 'coldbrew',
      name: { ar: 'كولد برو', en: 'Cold brew' },
      dose: 60,
      ratio: 8,
      water: 480,
      tempC: 4,
      timeSeconds: 57600,
      grind: { ar: 'خشن جدًا', en: 'Extra coarse' },
      steps: {
        ar: ['60 جم بن خشن على 480 جم مية باردة.', 'غطيه وسيبه في التلاجة 16 ساعة.', 'صفّيه مرتين بمصفاة ورقية.', 'يتقدم على تلج، ويقعد في التلاجة 5 أيام.'],
        en: ['60g coarse grounds to 480g cold water.', 'Cover and refrigerate for 16 hours.', 'Strain twice through a paper filter.', 'Serve over ice, keeps five days refrigerated.']
      }
    }
  ];

  var QUIZ = [
    {
      id: 'taste',
      q: { ar: 'إزاي بتحب تشرب قهوتك؟', en: 'How do you take your coffee?' },
      opts: [
        { id: 'milk', label: { ar: 'باللبن', en: 'With milk' }, w: { chocolate: 2, nutty: 1, milk: 2, dark: 1 } },
        { id: 'black', label: { ar: 'سادة', en: 'Black' }, w: { fruity: 2, light: 2, black: 2 } },
        { id: 'iced', label: { ar: 'مثلجة', en: 'Iced' }, w: { chocolate: 1, medium: 2, cold: 2 } }
      ]
    },
    {
      id: 'flavour',
      q: { ar: 'إيه الطعم اللي بتجذبه؟', en: 'Which flavour pulls you in?' },
      opts: [
        { id: 'fruity', label: { ar: 'فواكه وحمضية', en: 'Fruit and acidity' }, w: { fruity: 3, light: 1 } },
        { id: 'chocolate', label: { ar: 'شوكولاتة وكراميل', en: 'Chocolate and caramel' }, w: { chocolate: 3, medium: 1 } },
        { id: 'nutty', label: { ar: 'مكسرات وعسل', en: 'Nuts and honey' }, w: { nutty: 3, medium: 1 } }
      ]
    },
    {
      id: 'time',
      q: { ar: 'إمتى بتشربها غالبًا؟', en: 'When do you usually drink it?' },
      opts: [
        { id: 'morning', label: { ar: 'الصبح بدري', en: 'Early morning' }, w: { black: 1, medium: 1 } },
        { id: 'afternoon', label: { ar: 'بعد الغدا', en: 'After lunch' }, w: { milk: 1 } },
        { id: 'night', label: { ar: 'بالليل', en: 'At night' }, w: { decaf: 4 } }
      ]
    },
    {
      id: 'gear',
      q: { ar: 'إيه المتاح عندك في البيت؟', en: 'What do you have at home?' },
      opts: [
        { id: 'filter', label: { ar: 'V60 أو فلتر', en: 'V60 or filter' }, method: 'v60' },
        { id: 'espresso', label: { ar: 'ماكينة إسبريسو', en: 'Espresso machine' }, method: 'espresso' },
        { id: 'press', label: { ar: 'فرنش بريس', en: 'French press' }, method: 'press' },
        { id: 'none', label: { ar: 'مفيش، عايزها جاهزة', en: 'Nothing, I want it ready' }, method: 'none' }
      ]
    }
  ];

  var DRINK_FOR = {
    milk: 'flat-white',
    black: 'v60',
    iced: 'cold-brew'
  };

  window.BODRIN_CATALOG = {
    drinks: DRINKS,
    beans: BEANS,
    recipes: RECIPES,
    quiz: QUIZ,
    drinkFor: DRINK_FOR
  };
})();
