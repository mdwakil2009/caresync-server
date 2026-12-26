
import {
  createAppointment,
  findConfirmedAppointmentBySlot,
  findAppointmentsByPatientId,
  findAppointmentById,
  updateAppointmentPayment,
} from "./appointment.model.js";

import {
  findSlotById,
  reserveSlotById,
  confirmSlotReservation,
  releaseExpiredSlotReservation,
  releaseSlotReservation,
} from "../slot/slot.model.js";

import stripe from "../../config/stripe.js";

// Create appointment
export const createPatientAppointment = async (req, res) => {
  try {
    const { slotId } = req.body;

    if (!slotId) {
      return res.status(400).json({
        success: false,
        message: "Slot ID is required",
      });
    }

    // Find selected slot
    const slot = await findSlotById(slotId);

    if (!slot) {
      return res.status(404).json({
        success: false,
        message: "This slot is not available",
      });
    }

    // Release expired reservation
    await releaseExpiredSlotReservation(slotId);

    // Check whether slot is already confirmed
    const existingAppointment =
      await findConfirmedAppointmentBySlot(slotId);

    if (existingAppointment) {
      return res.status(409).json({
        success: false,
        message: "This slot has already been booked",
      });
    }

    // Reserve slot atomically
    const reservedSlot = await reserveSlotById({
      slotId,
      patientId: req.user.id,
    });

    if (!reservedSlot) {
      return res.status(409).json({
        success: false,
        message: "This slot has already been reserved by another patient",
      });
    }

    // Create appointment
    const appointmentData = {
      slotId: reservedSlot._id,
      doctorId: reservedSlot.doctorId,
      patientId: req.user.id,
      date: reservedSlot.date,
      startTime: reservedSlot.startTime,
      endTime: reservedSlot.endTime,
      fee: reservedSlot.fee,
      mode: reservedSlot.mode,
      status: "Pending",
    };

    const result = await createAppointment(appointmentData);

    return res.status(201).json({
      success: true,
      message: "Appointment booked successfully",
      data: {
        _id: result.insertedId,
        ...appointmentData,
      },
    });
  } catch (error) {
    console.error("Create appointment error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to book appointment",
    });
  }
};

// Get logged-in patient's appointments
export const getMyAppointments = async (req, res) => {
  try {
    const appointments = await findAppointmentsByPatientId(req.user.id);

    return res.status(200).json({
      success: true,
      message: "Appointments fetched successfully",
      data: appointments,
    });
  } catch (error) {
    console.error("Get appointments error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch appointments",
    });
  }
};

// Create Stripe Checkout Session
export const createStripeCheckoutSession = async (req, res) => {
  try {
    const { appointmentId } = req.body;

    if (!appointmentId) {
      return res.status(400).json({
        success: false,
        message: "Appointment ID is required.",
      });
    }

    const appointment = await findAppointmentById(appointmentId);

    if (
      !appointment ||
      appointment.patientId !== req.user.id ||
      appointment.status !== "Pending"
    ) {
      return res.status(404).json({
        success: false,
        message: "Pending appointment not found.",
      });
    }

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          price_data: {
            currency: "bdt",
            product_data: {
              name: "CareSync Doctor Appointment",
            },
            unit_amount: Math.round(appointment.fee * 100),
          },
          quantity: 1,
        },
      ],
      metadata: {
        appointmentId: String(appointment._id),
      },
      success_url: `${process.env.CLIENT_URL}/appointments/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.CLIENT_URL}/appointments/cancel?appointment_id=${appointmentId}`,
    });

    await updateAppointmentPayment(appointmentId, {
      stripeSessionId: session.id,
      paymentStatus: "Unpaid",
    });

    return res.status(200).json({
      success: true,
      checkoutUrl: session.url,
    });
  } catch (error) {
    console.error("Stripe Checkout Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create Stripe checkout session.",
    });
  }
};

// Cancel appointment after Stripe Checkout cancellation
export const cancelPatientAppointment = async (req, res) => {
  try {
    const { appointmentId } = req.body;

    if (!appointmentId) {
      return res.status(400).json({
        success: false,
        message: "Appointment ID is required.",
      });
    }

    const appointment = await findAppointmentById(appointmentId);

    if (
      !appointment ||
      appointment.patientId !== req.user.id ||
      appointment.status !== "Pending"
    ) {
      return res.status(404).json({
        success: false,
        message: "Pending appointment not found.",
      });
    }

    const session = await stripe.checkout.sessions.retrieve(
      appointment.stripeSessionId,
    );

    if (session.payment_status === "paid") {
      return res.status(409).json({
        success: false,
        message: "This appointment has already been paid.",
      });
    }

    await updateAppointmentPayment(appointmentId, {
      status: "Cancelled",
      paymentStatus: "Unpaid",
    });

 await releaseSlotReservation({
  slotId: appointment.slotId,
  patientId: appointment.patientId,
});

    return res.status(200).json({
      success: true,
      message: "Appointment cancelled successfully.",
    });
  } catch (error) {
    console.error("Cancel appointment error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to cancel appointment.",
    });
  }
};

// Handle Stripe Webhook
export const handleStripeWebhook = async (req, res) => {
  const signature = req.headers["stripe-signature"];

  let event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET,
    );
  } catch (error) {
    console.error("Stripe Webhook Signature Error:", error.message);

    return res.status(400).send(`Webhook Error: ${error.message}`);
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;

      if (session.payment_status === "paid") {
        const appointmentId = session.metadata?.appointmentId;

        if (appointmentId) {
          const appointment = await findAppointmentById(appointmentId);

          if (
            appointment &&
            appointment.status === "Pending" &&
            appointment.stripeSessionId === session.id
          ) {
            const result = await confirmSlotReservation({
              slotId: appointment.slotId,
              patientId: appointment.patientId,
            });

            if (result && result.modifiedCount === 1) {
              await updateAppointmentPayment(appointmentId, {
                status: "Confirmed",
                paymentStatus: "Paid",
                transactionId: session.payment_intent,
                stripeSessionId: session.id,
                paidAt: new Date(),
              });
            }
          }
        }
      }
    }

    return res.status(200).json({ received: true });
  } catch (error) {
    console.error("Stripe Webhook Processing Error:", error);

    return res.status(500).json({
      success: false,
      message: "Webhook processing failed.",
    });
  }
};
