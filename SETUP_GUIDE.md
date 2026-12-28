# Myanmar Barber Academy Agency — Deployment & Security Guide

All sensitive API keys (`RESEND_API_KEY`, etc.) must be stored **only** in Cloudflare Worker Secrets and never committed to GitHub.

## 1. Security Configuration
- **Cloudflare Worker Secrets** (`Settings → Variables and Secrets`):
  - `RESEND_API_KEY` (Secret)
  - `EMAIL_FROM` (Text, optional custom verified sender domain)
- **Cloudflare R2 Bucket Binding** (`wrangler.toml`):
  - `MBA_BUCKET` → `mbaa`
- **Firestore Security Rules**:
  - Publish `firestore.rules` in Firebase Console → Cloud Firestore → Rules.

## 2. Enable Google Drive & Google Sheets Export
To enable direct one-click **Export to Google Drive** and **Export to Google Sheets**:
1. Open Google Cloud Console for your project (`mbaa-359c2`).
2. Go to **APIs & Services → Library**.
3. Search for **Google Drive API** and click **Enable**.

## 3. Local Development
```bash
npm install
npm run dev
```
