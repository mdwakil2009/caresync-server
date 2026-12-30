import { randomBytes } from "node:crypto";

import {
  cancelPendingAppointment,
  createAppointment,
  findAppointmentById,
  findAppointmentByStripeSessionId,
  findAppointmentsByPatientId,
  findAppointmentsByDoctorId,
  findPaidAppointmentsByPatientId,
  findConfirmedAppointmentBySlot,
  completeConfirmedAppointment,
  updateAppointmentPayment,
  getOperatorAnalytics,
  findAllAppointmentsForAdmin,
  findAllPaymentsForAdmin,
} from "./appointment.model.js";

import {
  RESERVATION_WINDOW_MINUTES,
  attachAppointmentToSlotReservation,
  confirmSlotReservation,
  extendSlotReservation,
  findSlotById,
  releaseExpiredSlotReservation,
  releaseSlotReservation,
  reserveSlotById,
} from "../slot/slot.model.js";

import {
  findDoctorById,
  findDoctorsByIds,
  findDoctorByUserId,
} from "../doctor/doctor.model.js";
import { findUserById, findUsersByIds } from "../user/user.model.js";
import stripe from "../../config/stripe.js";

const DHAKA_TIME_ZONE = "Asia/Dhaka";

const MAX_NAME_LENGTH = 100;
const MAX_PHONE_LENGTH = 20;
const MAX_DESCRIPTION_LENGTH = 2000;
const MAX_MEDICAL_HISTORY_LENGTH = 1000;

const normalizeString = (value) =>
  typeof value === "string" ? value.trim() : "";

const formatDhakaDate = (date = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: DHAKA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

const generateBookingReference = () => {
  const datePart = formatDhakaDate().replaceAll("-", "");
  const randomPart = randomBytes(3).toString("hex").toUpperCase();

  return `CS-${datePart}-${randomPart}`;
};

// Slots store local Bangladesh date + time. Asia/Dhaka is a fixed UTC+6.
const getSlotStartDate = (slot) =>
  new Date(`${slot.date}T${slot.startTime}:00+06:00`);

const validateAppointmentInput = (body = {}) => {
  const { patientName, phone, description, medicalHistory, slotId } = body;

  if (typeof patientName !== "string" || typeof phone !== "string") {
    return { error: "Please provide a valid patient name and phone number." };
  }

  if (typeof description !== "string") {
    return { error: "Please describe your symptoms or reason for visit." };
  }

  if (
    medicalHistory !== undefined &&
    medicalHistory !== null &&
    typeof medicalHistory !== "string"
  ) {
    return { error: "Medical history must be provided as text." };
  }

  const normalizedSlotId = normalizeString(slotId);
  const normalizedName = patientName.trim();
  const normalizedPhone = phone.trim();
  const normalizedDescription = description.trim();
  const normalizedMedicalHistory = normalizeString(medicalHistory);

  if (!normalizedSlotId) {
    return { error: "Please select an appointment slot." };
  }

  if (!normalizedName || normalizedName.length > MAX_NAME_LENGTH) {
    return {
      error: `Patient name is required and must be within ${MAX_NAME_LENGTH} characters.`,
    };
  }

  const phoneDigits = normalizedPhone.replace(/\D/g, "");

  if (
    normalizedPhone.length > MAX_PHONE_LENGTH ||
    !/^[+\d][\d\s\-()]*$/.test(normalizedPhone) ||
    phoneDigits.length < 7 ||
    phoneDigits.length > 15
  ) {
    return {
      error: "Please provide a valid contact phone number (7–15 digits).",
    };
  }

  if (
    !normalizedDescription ||
    normalizedDescription.length > MAX_DESCRIPTION_LENGTH
  ) {
    return {
      error: `Symptoms / reason for visit is required and must be within ${MAX_DESCRIPTION_LENGTH} characters.`,
    };
  }

  if (normalizedMedicalHistory.length > MAX_MEDICAL_HISTORY_LENGTH) {
    return {
      error: `Medical history must be within ${MAX_MEDICAL_HISTORY_LENGTH} characters.`,
    };
  }

  return {
    data: {
      slotId: normalizedSlotId,
      patientName: normalizedName,
      phone: normalizedPhone,
      description: normalizedDescription,
      medicalHistory: normalizedMedicalHistory,
    },
  };
};

const toDoctorSummary = (doctor, user) => {
  if (!doctor) return null;

  const image =
    typeof user?.image === "string" && user.image.trim() ? user.image : null;

  return {
    id: String(doctor._id),
    name: user?.name || "Doctor",
    image,
    specialization: doctor.specialization || "",
    degree: doctor.degree || "",
    experience: doctor.experience ?? null,
    clinicName: doctor.clinicName || "",
    clinicAddress: doctor.clinicAddress || "",
  };
};

const getDoctorSummaryById = async (doctorId) => {
  const doctor = await findDoctorById(String(doctorId || ""));

  if (!doctor) return null;

  const user = await findUserById(doctor.userId);

  return toDoctorSummary(doctor, user);
};

const toAppointmentResponse = (appointment, doctor = null) => {
  if (!appointment) return null;

  return {
    _id: String(appointment._id),
    slotId: appointment.slotId ? String(appointment.slotId) : null,
    doctorId: appointment.doctorId ? String(appointment.doctorId) : null,
    patientId: appointment.patientId ? String(appointment.patientId) : null,
    bookingReference: appointment.bookingReference || null,
    patientName: appointment.patientName || "",
    phone: appointment.phone || "",
    description: appointment.description || "",
    medicalHistory: appointment.medicalHistory || "",
    date: appointment.date,
    startTime: appointment.startTime,
    endTime: appointment.endTime,
    fee: appointment.fee,
    paidAmount: appointment.paidAmount ?? null,
    mode: appointment.mode,
    status: appointment.status,
    paymentStatus: appointment.paymentStatus || "Unpaid",
    transactionId: appointment.transactionId || null,
    stripeSessionId: appointment.stripeSessionId || null,
    paidAt: appointment.paidAt || null,
    createdAt: appointment.createdAt || null,
    updatedAt: appointment.updatedAt || null,
    doctor,
  };
};

// Idempotently confirm a paid Stripe Checkout Session.
// Used by the webhook and by the backend payment-status verification endpoint
// so a slow webhook never leaves a paid appointment stuck as Pending.
const confirmPaidAppointment = async (appointment, session) => {
  if (
    !appointment ||
    appointment.status !== "Pending" ||
    session?.payment_status !== "paid"
  ) {
    return appointment;
  }

  if (appointment.stripeSessionId !== session.id) {
    return appointment;
  }

  const appointmentId = String(appointment._id);

  const slotResult = await confirmSlotReservation({
    slotId: appointment.slotId,
    patientId: appointment.patientId,
    appointmentId,
  });

  let slotConfirmed = slotResult?.modifiedCount === 1;

  if (!slotConfirmed) {
    // Recover from a partial failure where the slot was already booked for
    // this same appointment but the appointment update did not complete.
    const slot = await findSlotById(String(appointment.slotId));

    slotConfirmed = Boolean(
      slot &&
        slot.status === "booked" &&
        String(slot.bookedAppointmentId || "") === appointmentId,
    );
  }

  if (!slotConfirmed) {
    console.error(
      "Stripe payment succeeded but the slot reservation could not be confirmed.",
      { appointmentId, sessionId: session.id },
    );

    return appointment;
  }

  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id || null;

  const paymentData = {
    status: "Confirmed",
    paymentStatus: "Paid",
    transactionId: paymentIntentId || appointment.transactionId || null,
    stripeSessionId: session.id,
    paidAmount:
      typeof session.amount_total === "number"
        ? session.amount_total / 100
        : appointment.fee,
    paidAt: new Date(),
  };

  await updateAppointmentPayment(appointmentId, paymentData);

  return { ...appointment, ...paymentData };
};

// Create appointment (Pending) and reserve the slot atomically
export const createPatientAppointment = async (req, res) => {
  let reservedSlotId = null;
  let createdAppointmentId = null;

  try {
    const validation = validateAppointmentInput(req.body);

    if (validation.error) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }

    const { slotId, patientName, phone, description, medicalHistory } =
      validation.data;

    const slot = await findSlotById(slotId);

    if (!slot) {
      return res.status(404).json({
        success: false,
        message: "This appointment slot is no longer available.",
      });
    }

    // Release an expired reservation so the slot can be re-booked.
    await releaseExpiredSlotReservation(slotId);

    const currentSlot = (await findSlotById(slotId)) || slot;

    // Check whether slot is already confirmed
    const existingAppointment =
      await findConfirmedAppointmentBySlot(slotId);

    if (existingAppointment || currentSlot.status === "booked") {
      return res.status(409).json({
        success: false,
        message: "This slot has already been booked.",
      });
    }

    if (getSlotStartDate(currentSlot).getTime() <= Date.now()) {
      return res.status(400).json({
        success: false,
        message:
          "This appointment time has already passed. Please choose another slot.",
      });
    }

    const doctor = await findDoctorById(String(currentSlot.doctorId));

    if (!doctor || doctor.status !== "approved" || !doctor.isVerified) {
      return res.status(404).json({
        success: false,
        message: "This doctor is not available for booking.",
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
        message:
          "This slot has just been reserved by another patient. Please choose another time.",
      });
    }

    reservedSlotId = String(reservedSlot._id);

    const appointmentData = {
      bookingReference: generateBookingReference(),
      slotId: reservedSlot._id,
      doctorId: reservedSlot.doctorId,
      patientId: req.user.id,
      patientName,
      phone,
      description,
      medicalHistory,
      date: reservedSlot.date,
      startTime: reservedSlot.startTime,
      endTime: reservedSlot.endTime,
      fee: reservedSlot.fee,
      mode: reservedSlot.mode,
      status: "Pending",
      paymentStatus: "Unpaid",
    };

    const result = await createAppointment(appointmentData);

    createdAppointmentId = String(result.insertedId);

    await attachAppointmentToSlotReservation({
      slotId,
      patientId: req.user.id,
      appointmentId: createdAppointmentId,
    });

    return res.status(201).json({
      success: true,
      message: "Appointment booked successfully",
      data: {
        _id: createdAppointmentId,
        ...appointmentData,
      },
    });
  } catch (error) {
    console.error("Create appointment error:", error);

    // Never leave a slot held without an appointment if creation failed.
    if (reservedSlotId) {
      try {
        await releaseSlotReservation({
          slotId: reservedSlotId,
          patientId: req.user.id,
          appointmentId: createdAppointmentId || undefined,
        });
      } catch (releaseError) {
        console.error("Release reservation after failure error:", releaseError);
      }
    }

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

    const doctorIds = [
      ...new Set(appointments.map((item) => String(item.doctorId))),
    ];
    const doctors = await findDoctorsByIds(doctorIds);
    const users = await findUsersByIds(doctors.map((doctor) => doctor.userId));

    const userMap = new Map(users.map((user) => [String(user._id), user]));
    const doctorMap = new Map(
      doctors.map((doctor) => [
        String(doctor._id),
        toDoctorSummary(doctor, userMap.get(String(doctor.userId))),
      ]),
    );

    return res.status(200).json({
      success: true,
      message: "Appointments fetched successfully",
      data: appointments.map((appointment) =>
        toAppointmentResponse(
          appointment,
          doctorMap.get(String(appointment.doctorId)) || null,
        ),
      ),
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
    const appointmentId = normalizeString(req.body?.appointmentId);

    if (!appointmentId) {
      return res.status(400).json({
        success: false,
        message: "Appointment ID is required.",
      });
    }

    const appointment = await findAppointmentById(appointmentId);

    if (!appointment || appointment.patientId !== req.user.id) {
      return res.status(404).json({
        success: false,
        message: "Pending appointment not found.",
      });
    }

    if (
      appointment.status === "Confirmed" ||
      appointment.paymentStatus === "Paid"
    ) {
      return res.status(409).json({
        success: false,
        code: "ALREADY_PAID",
        message: "This appointment has already been paid and confirmed.",
      });
    }

    if (appointment.status !== "Pending") {
      return res.status(409).json({
        success: false,
        code: "NOT_PAYABLE",
        message: "This appointment can no longer be paid.",
      });
    }

    const fee = Number(appointment.fee);

    if (!Number.isFinite(fee) || fee <= 0) {
      return res.status(400).json({
        success: false,
        message: "This appointment has an invalid consultation fee.",
      });
    }

    // The slot must still be held for this exact appointment. Extend the
    // hold so it stays valid for the lifetime of the Checkout Session.
    const reservationExpiresAt = new Date(
      Date.now() + RESERVATION_WINDOW_MINUTES * 60 * 1000,
    );

    const extendedReservation = await extendSlotReservation({
      slotId: String(appointment.slotId),
      patientId: req.user.id,
      appointmentId,
      expiresAt: reservationExpiresAt,
    });

    if (!extendedReservation || extendedReservation.matchedCount === 0) {
      return res.status(409).json({
        success: false,
        code: "RESERVATION_EXPIRED",
        message:
          "Your slot reservation has expired or is no longer available. Please choose the slot again.",
      });
    }

    // Reuse an existing open Checkout Session to avoid duplicate payments.
    if (appointment.stripeSessionId) {
      try {
        const existingSession = await stripe.checkout.sessions.retrieve(
          appointment.stripeSessionId,
        );

        if (existingSession.payment_status === "paid") {
          const confirmed = await confirmPaidAppointment(
            appointment,
            existingSession,
          );

          return res.status(409).json({
            success: false,
            code: "ALREADY_PAID",
            message: "This appointment has already been paid and confirmed.",
            appointment: toAppointmentResponse(
              confirmed,
              await getDoctorSummaryById(appointment.doctorId),
            ),
          });
        }

        if (existingSession.status === "open" && existingSession.url) {
          return res.status(200).json({
            success: true,
            checkoutUrl: existingSession.url,
          });
        }
      } catch (existingSessionError) {
        console.warn(
          "Existing Stripe session could not be reused:",
          existingSessionError?.message,
        );
      }
    }

    const doctor = await findDoctorById(String(appointment.doctorId));
    const doctorUser = doctor ? await findUserById(doctor.userId) : null;
    const doctorName = doctorUser?.name
      ? `Dr. ${doctorUser.name.replace(/^dr\.?\s+/i, "")}`
      : "Doctor";

    const consultationMode =
      appointment.mode === "online" ? "Online consultation" : "In-person consultation";

    // Stripe requires expires_at to be at least 30 minutes in the future.
    // The reservation is 35 minutes, so the session expires 30 seconds before it.
    const expiresAtSeconds = Math.max(
      Math.floor(Date.now() / 1000) + 30 * 60,
      Math.floor(reservationExpiresAt.getTime() / 1000) - 30,
    );

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      client_reference_id: appointment.bookingReference || appointmentId,
      line_items: [
        {
          price_data: {
            currency: "bdt",
            product_data: {
              name: `Consultation – ${doctorName}`,
              description: `${appointment.date} · ${appointment.startTime}–${appointment.endTime} · ${consultationMode}`,
            },
            unit_amount: Math.round(fee * 100),
          },
          quantity: 1,
        },
      ],
      metadata: {
        appointmentId,
        bookingReference: appointment.bookingReference || "",
        patientId: String(appointment.patientId),
        doctorId: String(appointment.doctorId),
      },
      expires_at: expiresAtSeconds,
      success_url: `${process.env.CLIENT_URL}/appointments/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.CLIENT_URL}/appointments/cancel?appointment_id=${encodeURIComponent(appointmentId)}`,
    });

    if (!session.url) {
      return res.status(500).json({
        success: false,
        message: "Failed to create Stripe checkout session.",
      });
    }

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

// GET /api/appointments/checkout-session/:sessionId
// Backend-verified payment / appointment status for the success page.
export const getCheckoutAppointment = async (req, res) => {
  try {
    const sessionId = normalizeString(req.params.sessionId);

    if (!sessionId) {
      return res.status(400).json({
        success: false,
        code: "INVALID_SESSION",
        message: "Payment reference is required.",
      });
    }

    let appointment = await findAppointmentByStripeSessionId(sessionId);

    if (!appointment || appointment.patientId !== req.user.id) {
      return res.status(404).json({
        success: false,
        code: "NOT_FOUND",
        message: "No booking was found for this payment.",
      });
    }

    // If the webhook has not confirmed the appointment yet, verify the
    // session directly with Stripe on the server.
    if (
      appointment.status === "Pending" &&
      appointment.stripeSessionId === sessionId
    ) {
      try {
        const session = await stripe.checkout.sessions.retrieve(sessionId);

        if (session.payment_status === "paid") {
          appointment = await confirmPaidAppointment(appointment, session);
        }
      } catch (verificationError) {
        console.error(
          "Stripe payment verification lookup failed:",
          verificationError?.message,
        );
      }
    }

    const latestAppointment =
      (await findAppointmentById(String(appointment._id))) || appointment;
    const doctor = await getDoctorSummaryById(latestAppointment.doctorId);

    return res.status(200).json({
      success: true,
      verified:
        latestAppointment.paymentStatus === "Paid" &&
        latestAppointment.status === "Confirmed",
      appointment: toAppointmentResponse(latestAppointment, doctor),
      doctor,
    });
  } catch (error) {
    console.error("Get checkout appointment error:", error);

    return res.status(500).json({
      success: false,
      code: "ERROR",
      message: "Failed to verify payment status.",
    });
  }
};

// Cancel appointment after Stripe Checkout cancellation
export const cancelPatientAppointment = async (req, res) => {
  try {
    const appointmentId = normalizeString(req.body?.appointmentId);

    if (!appointmentId) {
      return res.status(400).json({
        success: false,
        code: "INVALID_APPOINTMENT",
        message: "Appointment ID is required.",
      });
    }

    const appointment = await findAppointmentById(appointmentId);

    if (!appointment || appointment.patientId !== req.user.id) {
      return res.status(404).json({
        success: false,
        code: "NOT_FOUND",
        message: "Appointment not found.",
      });
    }

    const doctor = await getDoctorSummaryById(appointment.doctorId);

    if (
      appointment.status === "Confirmed" ||
      appointment.paymentStatus === "Paid"
    ) {
      return res.status(409).json({
        success: false,
        code: "ALREADY_PAID",
        message:
          "This appointment has already been paid and confirmed, so it could not be cancelled.",
        appointment: toAppointmentResponse(appointment, doctor),
        doctor,
      });
    }

    if (appointment.status === "Cancelled") {
      return res.status(200).json({
        success: true,
        code: "ALREADY_CANCELLED",
        message:
          "This appointment was already cancelled and the slot has been released.",
        appointment: toAppointmentResponse(appointment, doctor),
        doctor,
      });
    }

    if (appointment.status !== "Pending") {
      return res.status(409).json({
        success: false,
        code: "NOT_CANCELLABLE",
        message: "This appointment can no longer be cancelled.",
        appointment: toAppointmentResponse(appointment, doctor),
        doctor,
      });
    }

    // Confirm with Stripe before cancelling so a completed payment is never
    // discarded just because the patient navigated back to the site.
    let session = null;

    if (appointment.stripeSessionId) {
      try {
        session = await stripe.checkout.sessions.retrieve(
          appointment.stripeSessionId,
        );
      } catch (sessionError) {
        console.error(
          "Stripe session lookup failed during cancellation:",
          sessionError?.message,
        );

        // Fail closed when payment status cannot be verified so a paid
        // appointment is never cancelled by mistake.
        return res.status(503).json({
          success: false,
          code: "VERIFICATION_UNAVAILABLE",
          message:
            "We could not verify your payment status with Stripe right now. Your appointment has not been cancelled. Please try again in a moment.",
          appointment: toAppointmentResponse(appointment, doctor),
          doctor,
        });
      }
    }

    if (
      session &&
      session.status === "complete" &&
      session.payment_status !== "paid"
    ) {
      return res.status(409).json({
        success: false,
        code: "PAYMENT_PROCESSING",
        message:
          "Your payment is still being processed, so this appointment cannot be cancelled right now. Please check your appointments again shortly.",
        appointment: toAppointmentResponse(appointment, doctor),
        doctor,
      });
    }

    if (session?.payment_status === "paid") {
      const confirmed = await confirmPaidAppointment(appointment, session);
      const latestAppointment =
        (await findAppointmentById(appointmentId)) || confirmed;

      return res.status(409).json({
        success: false,
        code: "ALREADY_PAID",
        message:
          "This appointment has already been paid and confirmed, so it could not be cancelled.",
        appointment: toAppointmentResponse(latestAppointment, doctor),
        doctor,
      });
    }

    // Close the still-open Checkout Session so it can no longer be paid.
    if (session?.status === "open") {
      try {
        await stripe.checkout.sessions.expire(session.id);
      } catch (expireError) {
        console.warn(
          "Stripe session could not be expired during cancellation:",
          expireError?.message,
        );
      }
    }

    const cancelledAppointment = await cancelPendingAppointment(
      appointmentId,
      { paymentStatus: "Unpaid" },
    );

    if (!cancelledAppointment) {
      const latestAppointment = await findAppointmentById(appointmentId);
      const latestDoctor = latestAppointment
        ? await getDoctorSummaryById(latestAppointment.doctorId)
        : doctor;

      if (
        latestAppointment &&
        (latestAppointment.status === "Confirmed" ||
          latestAppointment.paymentStatus === "Paid")
      ) {
        return res.status(409).json({
          success: false,
          code: "ALREADY_PAID",
          message:
            "This appointment has already been paid and confirmed, so it could not be cancelled.",
          appointment: toAppointmentResponse(
            latestAppointment,
            latestDoctor,
          ),
          doctor: latestDoctor,
        });
      }

      return res.status(409).json({
        success: false,
        code: "NOT_CANCELLABLE",
        message: "This appointment could not be cancelled.",
        appointment: toAppointmentResponse(
          latestAppointment,
          latestDoctor,
        ),
        doctor: latestDoctor,
      });
    }

    await releaseSlotReservation({
      slotId: appointment.slotId,
      patientId: appointment.patientId,
      appointmentId: String(appointment._id),
    });

    return res.status(200).json({
      success: true,
      code: "CANCELLED",
      message:
        "Payment was not completed. Your appointment has been cancelled and the slot has been released.",
      appointment: toAppointmentResponse(cancelledAppointment, doctor),
      doctor,
    });
  } catch (error) {
    console.error("Cancel appointment error:", error);

    return res.status(500).json({
      success: false,
      code: "ERROR",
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
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      const session = event.data.object;

      if (session.payment_status === "paid") {
        const appointmentId = session.metadata?.appointmentId;

        if (appointmentId) {
          const appointment = await findAppointmentById(appointmentId);

          if (
            appointment &&
            appointment.stripeSessionId === session.id &&
            appointment.status === "Pending"
          ) {
            await confirmPaidAppointment(appointment, session);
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
// Get logged-in patient's payment history
export const getMyPaymentHistory = async (req, res) => {
  try {
    const payments = await findPaidAppointmentsByPatientId(req.user.id);

    return res.status(200).json({
      success: true,
      message: "Payment history fetched successfully",
      data: payments.map((payment) => ({
        _id: String(payment._id),
        reference: payment.bookingReference || "",
        description: payment.description || "Consultation payment",
        amount: payment.paidAmount ?? payment.fee ?? 0,
        currency: "BDT",
        status: payment.paymentStatus,
        transactionId: payment.transactionId || null,
        stripeSessionId: payment.stripeSessionId || null,
        createdAt: payment.paidAt || payment.createdAt || null,
        paidAt: payment.paidAt || null,
        appointmentId: String(payment._id),
      })),
    });
  } catch (error) {
    console.error("Get payment history error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch payment history",
    });
  }
};
// Get logged-in doctor's patients
export const getMyPatients = async (req, res) => {
  try {
    const doctor = await findDoctorByUserId(req.user.id);

    if (!doctor || doctor.status !== "approved" || !doctor.isVerified) {
      return res.status(403).json({
        success: false,
        message: "Doctor account is not approved or verified.",
      });
    }

    const appointments = await findAppointmentsByDoctorId(doctor._id);

    const patientIds = [
      ...new Set(appointments.map((appointment) => appointment.patientId)),
    ];

    const patients = await findUsersByIds(patientIds);

    const patientMap = new Map(
      patients.map((patient) => [patient._id.toString(), patient]),
    );

    const result = appointments.map((appointment) => {
      const patient = patientMap.get(appointment.patientId);

      return {
        _id: String(appointment._id),
        patientId: appointment.patientId,
        date: appointment.date,
        startTime: appointment.startTime,
        endTime: appointment.endTime,
        status: appointment.status,
        patient: patient
          ? {
              _id: String(patient._id),
              name: patient.name || "Unknown Patient",
              email: patient.email || "",
            }
          : null,
      };
    });

    return res.status(200).json({
      success: true,
      message: "Patients retrieved successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Get my patients error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve patients.",
    });
  }
};
// Operator: mark a confirmed appointment as completed
export const markAppointmentCompleted = async (req, res) => {
  try {
    const doctor = await findDoctorByUserId(req.user.id);

    if (!doctor || doctor.status !== "approved" || !doctor.isVerified) {
      return res.status(403).json({
        success: false,
        message: "Doctor account is not approved or verified.",
      });
    }

    const appointmentId = normalizeString(req.params.id);

    if (!appointmentId) {
      return res.status(400).json({
        success: false,
        message: "Appointment ID is required.",
      });
    }

    const existing = await findAppointmentById(appointmentId);

    if (!existing || String(existing.doctorId) !== String(doctor._id)) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    if (existing.status === "Completed") {
      return res.status(200).json({
        success: true,
        message: "Appointment is already marked as completed.",
        appointment: toAppointmentResponse(existing),
      });
    }

    if (existing.status !== "Confirmed") {
      return res.status(409).json({
        success: false,
        message: "Only confirmed appointments can be marked as completed.",
      });
    }

    const completed = await completeConfirmedAppointment({
      appointmentId,
      doctorId: doctor._id,
    });

    if (!completed) {
      const latest = await findAppointmentById(appointmentId);

      return res.status(409).json({
        success: false,
        message: "This appointment could not be marked as completed.",
        appointment: latest ? toAppointmentResponse(latest) : null,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Appointment marked as completed.",
      appointment: toAppointmentResponse(completed),
    });
  } catch (error) {
    console.error("Complete appointment error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to complete appointment.",
    });
  }
};

// Get logged-in doctor's earnings and analytics
export const getOperatorAnalyticsData = async (req, res) => {
  try {
    const doctor = await findDoctorByUserId(req.user.id);

    if (!doctor || doctor.status !== "approved" || !doctor.isVerified) {
      return res.status(403).json({
        success: false,
        message: "Doctor account is not approved or verified.",
      });
    }

    const analytics = await getOperatorAnalytics(doctor._id);

    return res.status(200).json({
      success: true,
      message: "Operator analytics retrieved successfully.",
      data: analytics,
    });
  } catch (error) {
    console.error("Get operator analytics error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve operator analytics.",
    });
  }
};

// Get all platform appointments for Admin
export const getAllAppointmentsForAdmin = async (req, res) => {
  try {
    const { search = "", status = "", paymentStatus = "" } = req.query;

    const appointments = await findAllAppointmentsForAdmin({
      search: normalizeString(search),
      status: normalizeString(status),
      paymentStatus: normalizeString(paymentStatus),
    });

    // Collect unique doctor and patient IDs
    const doctorIds = [
      ...new Set(
        appointments
          .map((appointment) => String(appointment.doctorId || ""))
          .filter(Boolean),
      ),
    ];

    const patientIds = [
      ...new Set(
        appointments
          .map((appointment) => String(appointment.patientId || ""))
          .filter(Boolean),
      ),
    ];

    // Fetch doctors and users
    const doctors = await findDoctorsByIds(doctorIds);

    const userIds = [
      ...new Set([
        ...patientIds,
        ...doctors.map((doctor) => String(doctor.userId)),
      ]),
    ];

    const users = await findUsersByIds(userIds);

    // Create lookup maps
    const userMap = new Map(
      users.map((user) => [String(user._id), user]),
    );

    const doctorMap = new Map(
      doctors.map((doctor) => [
        String(doctor._id),
        doctor,
      ]),
    );

    return res.status(200).json({
      success: true,
      message: "All appointments fetched successfully.",

      data: appointments.map((appointment) => {
        const doctor = doctorMap.get(
          String(appointment.doctorId || ""),
        );

        const doctorUser = doctor
          ? userMap.get(String(doctor.userId))
          : null;

        const patient = userMap.get(
          String(appointment.patientId || ""),
        );

        return {
          _id: String(appointment._id),

          bookingReference: appointment.bookingReference || "",

          // Patient information
          patientName:
            appointment.patientName ||
            patient?.name ||
            "Unknown Patient",

          patientEmail: patient?.email || "",
          patientPhone: appointment.phone || patient?.phone || "",

          // Doctor information
          doctorName: doctorUser?.name
            ? `Dr. ${doctorUser.name.replace(/^dr\.?\s+/i, "")}`
            : "Doctor",

          doctorEmail: doctorUser?.email || "",

          department: doctor?.specialization || "",

          // Appointment information
          doctorId: appointment.doctorId
            ? String(appointment.doctorId)
            : null,

          patientId: appointment.patientId
            ? String(appointment.patientId)
            : null,

          slotId: appointment.slotId
            ? String(appointment.slotId)
            : null,

          scheduledAt: appointment.date || null,

          startTime: appointment.startTime || null,
          endTime: appointment.endTime || null,

          consultationMode: appointment.mode || "",

          status: appointment.status || "Pending",

          // Keep payment fields for API compatibility.
          // The Appointments page does not need to display them.
          paymentStatus: appointment.paymentStatus || "Unpaid",
          fee: appointment.fee ?? 0,
          paidAmount: appointment.paidAmount ?? null,
          transactionId: appointment.transactionId || null,
          stripeSessionId: appointment.stripeSessionId || null,
          paidAt: appointment.paidAt || null,

          createdAt: appointment.createdAt || null,
        };
      }),
    });
  } catch (error) {
    console.error("Get all admin appointments error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch appointments.",
    });
  }
};

// Get all platform payment transactions for Admin
export const getAllPaymentsForAdmin = async (req, res) => {
  try {
    const payments = await findAllPaymentsForAdmin();

    return res.status(200).json({
      success: true,
      message: "Payment transactions fetched successfully.",
      data: payments.map((payment) => ({
        _id: String(payment._id),
        appointmentId: String(payment._id),
        bookingReference: payment.bookingReference || "",
        patientName: payment.patientName || "",
        doctorId: payment.doctorId ? String(payment.doctorId) : null,
        amount: payment.paidAmount ?? payment.fee ?? 0,
        currency: "BDT",
        paymentStatus: payment.paymentStatus || "Unpaid",
        transactionId: payment.transactionId || null,
        stripeSessionId: payment.stripeSessionId || null,
        paidAt: payment.paidAt || null,
        createdAt: payment.createdAt || null,
      })),
      
    });
  } catch (error) {
    console.error("Get all admin payments error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch payment transactions.",
    });
  }
};