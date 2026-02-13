"use strict";

module.exports = {
  routes: [
    {
      method: "POST",
      path: "/stripe/webhook",
      handler: "order.stripeWebhook",
      config: {
        auth: false,
        body: {
          parser: false, // 🔥 VERY IMPORTANT (raw body)
        },
      },
    },
  ],
};
