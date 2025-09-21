# Agreements Mini-Service (Node/Express)

Endpoints:
- POST /api/agreements/accept  -> takes { html_snapshot, client_name, client_email, ... } and returns {receipt_id, pdf_url}
- POST /api/agreements/email   -> takes { receipt_id, to } and emails the PDF via SMTP
- GET  /api/agreements/pdf/:id -> downloads the PDF by receipt id
- GET  /health                 -> health check

Run locally:
```
npm install
node server.js
```

Render deploy:
- Connect this folder to a new Render Web Service
- Environment: Node
- Build: `npm install`
- Start: `node server.js`
- Set env vars: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, FROM_EMAIL, CORS_ORIGIN
