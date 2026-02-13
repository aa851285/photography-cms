"use strict";

const Stripe = require("stripe");
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

module.exports = {


  async stripeWebhook(ctx) {
    const sig = ctx.request.headers["stripe-signature"];

    let event;

    try {
      event = stripe.webhooks.constructEvent(
        ctx.request.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (err) {
      console.error("❌ Webhook signature failed:", err.message);
      return ctx.badRequest(`Webhook Error: ${err.message}`);
    }

    // ✅ Payment completed
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      const orderId = session.metadata.orderId;

      await strapi.entityService.update("api::order.order", orderId, {
        data: {
          status: "paid",
          downloadEnabled: true,
        },
      });

      console.log("✅ Order marked as PAID:", orderId);
    }

    ctx.send({ received: true });
  },


  async createCheckout(ctx) {
    try {
      const { cartItems } = ctx.request.body;

      if (!cartItems || !Array.isArray(cartItems) || cartItems.length === 0) {
        return ctx.badRequest("Cart is empty");
      }

      let totalCents = 0;
      const validatedItems = [];

      // 🔐 Validate prices from DB
      for (const item of cartItems) {
        const variant = await strapi.entityService.findOne(
          "api::product-variant.product-variant",
          item.variantId,
          { populate: ["product"] }
        );

        if (!variant) {
          return ctx.badRequest("Invalid variant");
        }

        const priceCents = Math.round(Number(variant.price) * 100);
        totalCents += priceCents;

        validatedItems.push({
          productId: item.productId,
          variantId: item.variantId,
          selectedPhotos: item.selectedPhotos,
          priceCents,
        });
      }

      // 🧾 Create Order (PENDING)
      const order = await strapi.entityService.create("api::order.order", {
        data: {
          status: "pending",
          totalAmount: totalCents,
          currency: "usd",
          items: validatedItems,
          downloadEnabled: false,
        },
      });

      // 💳 Stripe Checkout Session
     const session = await stripe.checkout.sessions.create({
  mode: "payment",

  // 🔥 PROFESSIONAL FEATURES
  allow_promotion_codes: true,
  billing_address_collection: "auto",

  // Optional email (guest or account)
  customer_email: ctx.request.body.email || undefined,

  payment_method_types: ["card"],

  success_url: `${process.env.APP_URL}/checkout/success?order=${order.id}`,
  cancel_url: `${process.env.APP_URL}/cart`,

  line_items: validatedItems.map(item => ({
    quantity: 1,
    price_data: {
      currency: "usd",
      unit_amount: item.priceCents,
      product_data: {
        name: "Photography Purchase",
      },
    },
  })),

  metadata: {
    orderId: order.id,
  },
});


      // Save Stripe session ID
      await strapi.entityService.update("api::order.order", order.id, {
        data: {
          stripeSessionId: session.id,
        },
      });

      ctx.send({ url: session.url });
    } catch (err) {
      console.error(err);
      ctx.internalServerError("Stripe checkout failed");
    }
  },

  async getByToken(ctx) {
    const { id } = ctx.params;

    const order = await strapi.entityService.findOne(
      "api::order.order",
      id
    );

    if (!order) {
      return ctx.notFound("Order not found");
    }

    ctx.send({
      status: order.status,
      totalAmount: order.totalAmount,
      downloadEnabled: order.downloadEnabled,
      items: order.items,
    });
  },
};
