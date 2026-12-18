/* BODRIN — front-end runtime
   No framework, no build step: one file for i18n, catalog rendering, the quiz,
   the brew calculator, the cart and the order API client. */
window.BODRIN_CONFIG = {
  /* The shared Node service mounts this app at /api/bodrin.
     Change this one line if the service host changes. */
  apiBase: 'https://instinct-api.onrender.com/api/bodrin',
  deliveryFee: 25,
  freeDeliveryOver: 300,
  currency: { ar: 'ج.م', en: 'EGP' },
  orderEndpoint: '/orders',
  requestTimeoutMs: 9000
};
