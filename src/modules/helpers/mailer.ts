import nodemailer from "nodemailer";
import sgMail from "@sendgrid/mail";

export type Mail = { to: string; subject: string; text: string };

const from = () => process.env.MAIL_FROM || "noreply@quanti.ca";

// Way the e-mails leave the server: an SMTP server when SMTP_HOST is set, else SendGrid with
// a valid key, else none (development: the caller prints what it needs in the log)
export const mailTransport = (): "smtp" | "sendgrid" | "none" => {
  if (process.env.SMTP_HOST) return "smtp";
  if ((process.env.SENDGRID_API_KEY || "").startsWith("SG.")) return "sendgrid";
  return "none";
};

let smtp: nodemailer.Transporter | undefined;

const smtpTransporter = () => {
  if (!smtp) {
    const port = Number(process.env.SMTP_PORT || 587);
    smtp = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      // SMTP_SECURE: "ssl" (implicit TLS, usually port 465) or "tls" (STARTTLS, usually 587);
      // when empty, deduced from the port
      secure: process.env.SMTP_SECURE
        ? process.env.SMTP_SECURE.toLowerCase() === "ssl"
        : port === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
        : undefined,
    });
  }
  return smtp;
};

// Sends an e-mail; returns false when no transport is configured
export const sendMail = async (mail: Mail): Promise<boolean> => {
  const message = { ...mail, from: from() };
  switch (mailTransport()) {
    case "smtp":
      await smtpTransporter().sendMail(message);
      return true;
    case "sendgrid":
      sgMail.setApiKey(process.env.SENDGRID_API_KEY as string);
      await sgMail.send(message);
      return true;
    default:
      return false;
  }
};
