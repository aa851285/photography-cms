"use strict";

const Stripe = require("stripe");
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

module.exports = {
  async handle(ctx) {
    const sig = ctx.request.header["stripe-signature"];
    let event;

    try {
      // IMPORTANT: ctx.request.body must be raw for Stripe signature verification.
      // In Strapi you’ll need raw body middleware for this route (I’ll tell you below).
      event = stripe.webhooks.constructEvent(
        ctx.request.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (err) {
      return ctx.badRequest(`Webhook Error: ${err.message}`);
    }

    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      const orderId = Number(session.metadata.orderId);

      await strapi.entityService.update("api::order.order", orderId, {
        data: {
          status: "paid",
          downloadEnabled: true,
          stripePaymentIntentId: session.payment_intent || null,
        },
      });
    }

    ctx.send({ received: true });
  },
};
