import express from "express";
import bodyParser from "body-parser";
import cors from "cors";
import crypto from "crypto";
import nodemailer from "nodemailer";
import puppeteer from "puppeteer";

const app = express();
app.use(bodyParser.json({ limit: "10mb" }));

// CORS (lock this to your domain in production)
const ORIGIN = process.env.CORS_ORIGIN || "*";
app.use(cors({ origin: ORIGIN }));

// Simple in-memory store; replace with DB in production
const STORE = new Map(); // receipt_id => { record, pdf }

async function htmlToPdf(html) {
  const browser = await puppeteer.launch({
    args: ["--no-sandbox","--disable-setuid-sandbox"]
  });
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: "networkidle0" });
  const pdf = await page.pdf({ format: "A4", printBackground: true });
  await browser.close();
  return pdf;
}

function saveReceipt(record, pdf) {
  const key = crypto.createHash("sha256")
    .update(record.client_email + Date.now()).digest("hex").slice(0, 16);
  STORE.set(key, { record, pdf });
  return key;
}

app.get("/health", (_, res) => res.json({ ok: true }));

// POST /api/agreements/accept
app.post("/api/agreements/accept", async (req, res) => {
  try {
    const { html_snapshot } = req.body || {};
    if (!html_snapshot) return res.status(400).json({ error: "html_snapshot required" });
    const pdf = await htmlToPdf(html_snapshot);
    const rid = saveReceipt(req.body, pdf);
    res.json({ receipt_id: rid, pdf_url: `/api/agreements/pdf/${rid}` });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "render_failed" });
  }
});

// POST /api/agreements/email
app.post("/api/agreements/email", async (req, res) => {
  try {
    const { receipt_id, to } = req.body || {};
    if (!STORE.has(receipt_id)) return res.status(400).json({ error: "invalid receipt_id" });
    const rec = STORE.get(receipt_id);

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || "587"),
      secure: false,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });

    const info = await transporter.sendMail({
      from: process.env.FROM_EMAIL || "no-reply@lawgate.com.au",
      to,
      subject: "Your Legal Costs & Engagement (LawGate)",
      text: "Attached is your agreement copy.",
      attachments: [{ filename: "LawGate_Costs-Engagement.pdf", content: rec.pdf }]
    });

    res.json({ ok: true, messageId: info.messageId });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "email_failed" });
  }
});

// GET /api/agreements/pdf/:rid
app.get("/api/agreements/pdf/:rid", (req, res) => {
  const rec = STORE.get(req.params.rid);
  if (!rec) return res.status(404).json({ error: "not found" });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", "attachment; filename=LawGate_Costs-Engagement.pdf");
  res.send(rec.pdf);
});

const port = process.env.PORT || 8000;
app.listen(port, () => console.log("Agreements service listening on", port));
