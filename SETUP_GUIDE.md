# မြန်မာ ဘာဘာ အကယ်ဒမီ (Myanmar Barber Academy Agency) — Setup & Deployment Guide

ဤ Web Application သည် **Firebase (Auth + Firestore)**, **Cloudflare Pages + Functions**, **Cloudflare R2 (Image/File Storage)**, **Resend API (Approval Email)** နှင့် **GitHub Auto-Deploy** တို့ဖြင့် တည်ဆောက်ထားပါသည်။

---

## 1. Firebase Console ပြင်ဆင်ရန် (`mbaa-359c2`)

1. [Firebase Console](https://console.firebase.google.com/) တွင် Project **`mbaa-359c2`** ကို ဖွင့်ပါ။
2. **Authentication** → **Sign-in method** → **Google** ကို **Enable** လုပ်ပါ။
   - **Settings → Authorized domains** တွင် သင်၏ Cloudflare Pages domain (`*.pages.dev` သို့မဟုတ် Custom Domain) ကို ထည့်ပေးပါ။
3. **Firestore Database** → **Create database** (Production mode) ဖွင့်ပါ။
4. **Firestore Security Rules** (`firestore.rules`):
   - `firestore.rules` ဖိုင်ထဲရှိ `'superadmin@gmail.com'` နေရာတွင် သင်၏ တကယ့် **Super Admin Gmail** ကို ပြောင်းထည့်ပါ။
   - Deploy လုပ်ရန်: `npx firebase deploy --only firestore:rules` (သို့မဟုတ် Firebase Console → Firestore → Rules တွင် copy-paste လုပ်ပြီး Publish နှိပ်ပါ)။

---

## 2. Cloudflare R2 & Cloudflare Pages ချိတ်ဆက်ရန်

1. [Cloudflare Dashboard](https://dash.cloudflare.com/) → **R2 Object Storage** → **Create bucket**:
   - Bucket Name: **`mba-agency-media`**
   - Bucket Settings → **Public Access** (R2.dev subdomain သို့မဟုတ် Custom Domain) ကို Enable လုပ်ပြီး Public URL ကို မှတ်ထားပါ (ဥပမာ - `https://pub-xxxx.r2.dev`)။
   - *(R2 Public URL မဖွင့်ရသေးလျှင်လည်း `/api/file?key=...` proxy မှတစ်ဆင့် အလိုအလျောက် ပြသပေးပါသည်)*
2. **Cloudflare Pages** → **Create a project** → **Connect to Git**:
   - GitHub Repository **`boybusiness2024-bot/Myanmar-Barber-Academy-agency`** ကို ရွေးပါ။
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. **Cloudflare Pages → Settings → Functions → R2 bucket bindings**:
   - Variable name: **`MBA_BUCKET`**
   - R2 bucket: **`mba-agency-media`**
4. **Cloudflare Pages → Settings → Environment variables** (Production & Preview) တွင် အောက်ပါတို့ကို ထည့်ပါ:

| Variable Name | Value |
|---|---|
| `VITE_FIREBASE_API_KEY` | `AIzaSyD5i5GkrvYL_mkW1FVDWhBiOkVOdA_uwV8` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `mbaa-359c2.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | `mbaa-359c2` |
| `VITE_FIREBASE_STORAGE_BUCKET` | `mbaa-359c2.firebasestorage.app` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `1029407968924` |
| `VITE_FIREBASE_APP_ID` | `1:1029407968924:web:cb8ffebfd8d1e6dda1a759` |
| `VITE_FIREBASE_MEASUREMENT_ID` | `G-MW4VGMC7J3` |
| `VITE_SUPER_ADMIN_EMAIL` | `lindeveloper1@gmail.com` |
| `R2_PUBLIC_URL` | `https://pub-xxxx.r2.dev` (သို့မဟုတ် blank ထားပါက `/api/file` သုံးမည်) |
| `RESEND_API_KEY` | `re_xxxxxxxxxxxx` ([resend.com](https://resend.com) မှ API Key) |
| `EMAIL_FROM` | `Myanmar Barber Academy <noreply@yourdomain.com>` (စမ်းသပ်ရန် `onboarding@resend.dev`) |

---

## 3. GitHub Auto-Update

GitHub repository (`https://github.com/boybusiness2024-bot/Myanmar-Barber-Academy-agency.git`) သို့ Code အသစ် `git push` လုပ်လိုက်တိုင်း Cloudflare Pages မှ အလိုအလျောက် Build ပြီး Website ကို Auto-Update လုပ်ပေးပါမည်။

```bash
git add .
git commit -m "Update MBA Agency"
git push -u origin main
```

---

## 4. Local စမ်းသပ်ရန်

```bash
npm install
npm run dev
```
- Main Landing Page: `http://localhost:5173/`
- Admin Login: ပင်မစာမျက်နှာ အောက်ဆုံးရှိ သေးသေးလေး **`Admin`** ကို နှိပ်ပါ (သို့မဟုတ် `/admin/login`)။
