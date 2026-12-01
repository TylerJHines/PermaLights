# PermaLights DM Quote System

An automated quoting, follow-up, and payment system for permanent LED exterior lighting.

**👉 Start here: [docs/SETUP_GUIDE.md](docs/SETUP_GUIDE.md)** has plain-English, step-by-step setup instructions.

## What it does
- **Quote form** (`/quote`, or embedded on Webflow): name, email, phone, full install address, and email-or-text preference
- **Instant owner email** to tjames4357@gmail.com on every submission
- **AI estimate:** Google Maps completes and confirms the address, OpenStreetMap supplies the house outline, and Claude reads the county assessor record and estimates roofline linear feet
- **Automatic pricing:** materials $3/ft + 15%, labor $5/ft + 30% ($9.95/ft)
- **Quote sent by email or text** with Accept and Decline buttons, and you're notified of the answer
- **Employee login** (`/admin`): calendar of submissions per day, follow-up reminders (accepted means call the next day, no response means call on day 3), and a daily morning digest email
- **Per-quote tools:** an AI estimate box next to an Actual box, Approve/Deny, an automatic supplier order, sending the verified quote, a payment link, and notes and history
- **Online payment** with Stripe Checkout

## Tech
Next.js 15 (App Router) on Vercel · Supabase (Postgres) · Resend (email) · Twilio (SMS) · Google Geocoding · Anthropic Claude API with web search · Stripe

## Run locally (optional, for developers)
```bash
npm install
cp .env.example .env.local   # fill in values
npm run dev                  # http://localhost:3000
```
