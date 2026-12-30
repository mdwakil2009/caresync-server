
const allowedStatuses = ["New", "In Progress", "Resolved"];

export const validateSupportTicket = (data) => {
  const name = String(data.name || "").trim();
  const email = String(data.email || "").trim().toLowerCase();
  const subject = String(data.subject || "").trim();
  const message = String(data.message || "").trim();

  if (!name || !email || !subject || !message) {
    return {
      valid: false,
      message: "All fields are required.",
    };
  }

  if (name.length > 100) {
    return { valid: false, message: "Name is too long." };
  }

  if (email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { valid: false, message: "Please provide a valid email." };
  }

  if (subject.length > 100) {
    return { valid: false, message: "Subject is too long." };
  }

  if (message.length < 10 || message.length > 2000) {
    return {
      valid: false,
      message: "Message must be between 10 and 2000 characters.",
    };
  }

  return {
    valid: true,
    data: { name, email, subject, message },
  };
};

export const validateTicketStatus = (status) =>
  allowedStatuses.includes(status);
