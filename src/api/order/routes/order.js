"use strict";

module.exports = {
  routes: [
    {
      method: "POST",
      path: "/orders/create-checkout",
      handler: "order.createCheckout",
      config: { auth: false },
    },
    {
      method: "GET",
      path: "/orders/:id",
      handler: "order.getByToken",
      config: { auth: false },
    },
  ],
};
