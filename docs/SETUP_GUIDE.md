# PermaLights DM Quote System: Step-by-Step Setup Guide

This guide is written for someone who has never set up a web app before. Do the parts in order and check each box as you go. Budget about **2–3 hours** for the first setup. Text-message approval from the phone carriers can take **1–2+ weeks**, so start Part 6 early. Email works while you wait.

---

## What you're building (the big picture)

```
Customer fills out "Get a Quote" form (name, email, phone, address, email-or-text)
        │
        ├──► You get an email right away: "New quote request from ___"
        │
        ▼
AI goes to work (about 1 minute):
   1. Google Maps checks the address and fills in the full city / state / ZIP
   2. A map of the house outline is pulled from OpenStreetMap
   3. Claude (AI) searches the county assessor page for square feet, stories, garage
   4. AI works out the roofline linear feet
        │
        ▼
Price is calculated automatically:
   Materials  $3.00/ft + 15%  = $3.45/ft
   Labor      $5.00/ft + 30%  = $6.50/ft
   Customer price             = $9.95 per linear foot
        │
        ▼
Customer gets the quote by EMAIL or TEXT (whichever they picked)
with a link to a page that has [Accept quote] and [Decline quote] buttons
        │
        ├──► Accept  → you get an email + a green "CALL" reminder for the next day on your calendar
        ├──► Decline → you get an email; marked "Declined — ignore"
        └──► No answer → yellow "follow up" reminder on Day 3
        │
        ▼
Employee login (calendar):
   • See how many people submitted each day and click in for their details
   • AI estimate box  vs  Actual box (you type the measured feet)
   • Approve → automatic supplier parts list (email it to your supplier)
   • Send the verified price → customer accepts → customer pays online (Stripe)
   • Every morning you get an email with that day's follow-ups
```

### The services you'll sign up for

| Service | What it does | Cost (check each site for current pricing) |
|---|---|---|
| **GitHub** | Stores your code | Free |
| **Vercel** | Runs the website and connects to GitHub automatically | Free for testing. Real business use needs the Pro plan (about $20/month). |
| **Supabase** | The database that saves every quote | Free tier is plenty |
| **Resend** | Sends the emails | Free tier covers a small business |
| **Twilio** | Sends the text messages | A phone number plus a few cents per text, and a one-time registration fee |
| **Google Maps Platform** | Checks and completes addresses | A free monthly allowance covers a small business |
| **Anthropic (Claude API)** | The AI that looks up the assessor data and estimates the feet | Pay as you go, roughly a few cents to about 15¢ per quote |
| **Stripe** | Online payments | 2.9% + 30¢ per card payment, no monthly fee |

> **Tip:** Make a note in your phone or a notebook called **"PermaLights Keys."** Throughout this guide you'll copy secret codes ("keys"). Paste each one there with its name. You'll need them all in Part 9. **Never share these keys or put them in GitHub.**

---

## PART 1: Put the code on GitHub (15 min)

1. ☐ Go to **github.com** and sign up or log in.
2. ☐ Click the **+** at the top right, then **New repository**.
3. ☐ Fill it in:
   - Repository name: `permalights-quote-system`
   - Choose **Private**
   - Leave everything else alone. Click **Create repository**.
4. ☐ On the next page, click the link that says **"uploading an existing file."**
5. ☐ On your computer, **unzip** `permalights-quote-system.zip` (right-click, then **Extract All** on Windows, or double-click on Mac).
6. ☐ Open the unzipped folder. Select **everything inside it** (`app`, `lib`, `supabase`, `docs`, `package.json`, and the rest) and **drag it all** into the GitHub upload box.
   - ⚠️ Drag the *contents* of the folder, not the folder itself. `package.json` must end up at the top level of the repository.
   - ⚠️ Files that start with a dot (`.gitignore`, `.env.example`) are hidden on Mac. Press **Cmd + Shift + .** to show them. They're nice to have but not required.
7. ☐ Scroll down and click **Commit changes**.
8. ☐ Check: the main repository page should show the folders `app`, `lib`, `supabase` and the file `package.json`.

---

## PART 2: Database on Supabase (10 min)

1. ☐ Go to **supabase.com**, click **Start your project**, and sign in with GitHub.
2. ☐ Click **New project**.
   - Name: `permalights`
   - Database password: click **Generate a password** and save it in your Keys note
   - Region: **East US** or **Central US** (whichever is closest)
   - Click **Create new project** and wait about 2 minutes.
3. ☐ In the left menu, click **SQL Editor**, then **New query**.
4. ☐ On GitHub (or in your unzipped folder), open `supabase/schema.sql`. Copy **all** of it and paste it into the Supabase editor.
5. ☐ Click **Run**. You should see **"Success. No rows returned."**
6. ☐ Check: in the left menu, click **Table Editor**. You should see two tables, `quotes` and `quote_events`.
7. ☐ Get your keys. Click **Project Settings** (gear icon), then **API** (it may be named **API Keys** or **Data API**). Copy these into your Keys note:
   - **Project URL** (looks like `https://abcdxyz.supabase.co`). Save it as `SUPABASE_URL`.
   - The **service_role** key (click **Reveal**; it's a long code, possibly listed as a "secret" key). Save it as `SUPABASE_SERVICE_ROLE_KEY`.
   - ⚠️ The service_role key is like a master key. Never put it on your Webflow site or in GitHub.

---

## PART 3: Google Maps key (10 min)

This is what fills in the full city, state and ZIP and confirms the address is real.

1. ☐ Go to **console.cloud.google.com** and sign in with your Google account.
2. ☐ At the top, click the project dropdown, then **New Project**. Name it `PermaLights` and click **Create**, then select it.
3. ☐ Set up billing if asked (Google requires a card on file, but small usage falls inside the free monthly allowance).
4. ☐ In the search bar, type **Geocoding API**, click it, then click **Enable**.
5. ☐ Go to **APIs & Services**, then **Credentials**, then **+ Create credentials**, then **API key**. Copy it and save it as `GOOGLE_MAPS_API_KEY`.
6. ☐ (Recommended) Click the key, then under **API restrictions** choose **Restrict key**, check **Geocoding API**, and click **Save**.

---

## PART 4: Claude AI key (5 min)

This is the AI that reads the assessor page and estimates the linear feet.

1. ☐ Go to **console.anthropic.com** and sign up.
2. ☐ Go to **Billing** and add a card. Add about $10–20 of credit to start.
3. ☐ Go to **API Keys**, then **Create Key**. Name it `permalights`, copy it, and save it as `ANTHROPIC_API_KEY`.
4. ☐ The AI uses web search to read the assessor page. If your organization settings show a **Web search** option, make sure it's turned on.

---

## PART 5: Email with Resend (15 min, plus waiting for DNS)

1. ☐ Go to **resend.com** and sign up **using tjames4357@gmail.com**. This matters for testing: until your domain is verified, Resend will only send to the email you signed up with.
2. ☐ Go to **API Keys**, then **Create API Key** (Full access). Copy it and save it as `RESEND_API_KEY`.
3. ☐ **For testing right now:** you'll use `FROM_EMAIL = PermaLights DM <onboarding@resend.dev>`. Emails to *you* will work, but emails to customers won't until step 4 is done.
4. ☐ **To email customers (needed before going live):**
   - In Resend, go to **Domains**, then **Add Domain**, and type `permalightsdm.com`.
   - Resend shows 3–4 **DNS records** (TXT and MX). Log in to wherever you bought permalightsdm.com (GoDaddy, Namecheap, Squarespace, Cloudflare, etc.), open **DNS settings**, and add each record exactly as shown.
   - Back in Resend, click **Verify**. It can take a few minutes to a few hours.
   - Once it says **Verified**, change `FROM_EMAIL` to `PermaLights DM <quotes@permalightsdm.com>` in Vercel (Part 9) and redeploy.

---

## PART 6: Text messages with Twilio (20 min, then 1–2+ weeks of carrier approval)

US phone carriers require every business that sends texts to register first (this is called **"A2P 10DLC"**). Until you're approved, texts may be blocked. **Don't worry: if a text fails, the system automatically emails the customer instead.**

1. ☐ Go to **twilio.com** and sign up. Verify your email and phone.
2. ☐ Go to **Phone Numbers**, then **Buy a number**. Search area code **515**, check **SMS**, and buy one. Save it as `TWILIO_FROM_NUMBER` in the format `+15155551234`.
3. ☐ On the **Console dashboard**, copy the **Account SID** (save as `TWILIO_ACCOUNT_SID`) and the **Auth Token** (save as `TWILIO_AUTH_TOKEN`).
4. ☐ Register for texting. Go to **Messaging**, then **Regulatory Compliance** (or **Trust Hub**), then **A2P 10DLC**.
   - **No EIN (sole proprietor):** choose **Sole Proprietor**.
   - **Have an EIN:** choose **Low-Volume Standard**.
   - Campaign use case: **Customer Care** or **Mixed**.
   - Sample message: *"PermaLights DM: Hi Jane, your estimate for permanent lights is $1,990.00 (200 linear ft). Accept or decline here: [link]. Reply STOP to opt out."*
   - How customers opt in: *"Customers choose 'Text message' on our quote form at permalightsdm.com and check a consent box agreeing to receive texts about their quote."*
   - Link your phone number to the campaign when asked.
5. ☐ Wait for the approval email. You can finish all the other parts in the meantime.

> **While on a Twilio trial account,** you can only text phone numbers you've verified in Twilio (add your own cell under **Verified Caller IDs** to test).

---

## PART 7: Online payments with Stripe (10 min)

1. ☐ Go to **stripe.com** and sign up. You can test everything before giving them bank info.
2. ☐ Make sure the **Test mode** toggle (top right) is **ON** for now.
3. ☐ Go to **Developers**, then **API keys**. Copy the **Secret key** (starts with `sk_test_`) and save it as `STRIPE_SECRET_KEY`.
4. ☐ You'll come back for the webhook in Part 10.

> If you already take payments another way on your current site, you can keep that. Customers can still pay the old way, and you'd press **"Mark paid (cash/check)"** in the dashboard.

---

## PART 8: Make your passwords and secrets (5 min)

Make up and save these in your Keys note:

- ☐ `EMPLOYEE_LOGINS`: the login for the employee dashboard, written as `email:password`. For more than one person, separate with commas:
  `tjames4357@gmail.com:SomeStrongPassword1,helper@gmail.com:AnotherPassword2`
  (Don't use commas or colons inside a password.)
- ☐ `SESSION_SECRET`: any long random text, **at least 32 characters**. Mash the keyboard or use a password generator.
- ☐ `CRON_SECRET`: another random string, for the daily email.

---

## PART 9: Launch on Vercel (15 min)

1. ☐ Go to **vercel.com**, click **Sign Up**, and choose **Continue with GitHub**.
2. ☐ Click **Add New…**, then **Project**. Find `permalights-quote-system` and click **Import**. (If it's not listed, click **Adjust GitHub App Permissions** and give Vercel access to that repo.)
3. ☐ Framework should say **Next.js**. Don't change any build settings.
4. ☐ Open **Environment Variables**. Add each of these (Name on the left, value on the right, then click **Add**):

| Name | Value |
|---|---|
| `SITE_URL` | leave as `https://example.com` for now; you'll fix it in step 6 |
| `SUPABASE_URL` | from Part 2 |
| `SUPABASE_SERVICE_ROLE_KEY` | from Part 2 |
| `GOOGLE_MAPS_API_KEY` | from Part 3 |
| `ANTHROPIC_API_KEY` | from Part 4 |
| `RESEND_API_KEY` | from Part 5 |
| `FROM_EMAIL` | `PermaLights DM <onboarding@resend.dev>` (for now) |
| `OWNER_EMAIL` | `tjames4357@gmail.com` |
| `TWILIO_ACCOUNT_SID` | from Part 6 |
| `TWILIO_AUTH_TOKEN` | from Part 6 |
| `TWILIO_FROM_NUMBER` | from Part 6, like `+15155551234` |
| `STRIPE_SECRET_KEY` | from Part 7 |
| `EMPLOYEE_LOGINS` | from Part 8 |
| `SESSION_SECRET` | from Part 8 |
| `CRON_SECRET` | from Part 8 |
| `ALLOWED_ORIGINS` | `https://permalightsdm.com,https://www.permalightsdm.com` |
| `BUSINESS_PHONE` | your business phone, like `515-555-1234` |
| `SUPPLIER_EMAIL` | your supplier's order email (optional) |
| `SUPPLIER_NAME` | your supplier's name (optional) |

   **Tip:** You can also paste many at once. Copy the lines from `.env.example`, fill in the values, and paste the whole block into the first Name box. Vercel splits them up for you.

5. ☐ Click **Deploy** and wait about 2 minutes. You'll see confetti 🎉.
6. ☐ Click **Continue to Dashboard**. Under **Domains**, copy your web address (like `https://permalights-quote-system.vercel.app`).
   - Go to **Settings**, then **Environment Variables**. Edit `SITE_URL` and paste that address (**no slash at the end**). Save.
   - Go to the **Deployments** tab. On the top deployment, click **⋯**, then **Redeploy**. (**Any time you change an environment variable, you must redeploy.**)
7. ☐ Check: open `https://YOUR-ADDRESS.vercel.app/quote`. You should see the quote form.
8. ☐ Check: open `https://YOUR-ADDRESS.vercel.app/admin`. You should see the employee login. Log in with your `EMPLOYEE_LOGINS` email and password. You should see the calendar.

> **Optional, nicer address:** In Vercel go to **Settings**, then **Domains**, and add `quote.permalightsdm.com`. Vercel tells you the one DNS record to add at your domain company. Then update `SITE_URL` to `https://quote.permalightsdm.com` and redeploy.

---

## PART 10: Connect Stripe payments to the app (5 min)

This lets the app know automatically when someone pays.

1. ☐ In Stripe (still in **Test mode**), go to **Developers**, then **Webhooks**, then **Add endpoint** (or **Add destination**).
2. ☐ Endpoint URL: `https://YOUR-ADDRESS.vercel.app/api/stripe/webhook`
3. ☐ Events to send: search for and choose **`checkout.session.completed`**. Click **Add endpoint**.
4. ☐ On the endpoint page, click **Reveal** under **Signing secret** (starts with `whsec_`). Copy it.
5. ☐ In Vercel, add the environment variable `STRIPE_WEBHOOK_SECRET` with that value, then **Redeploy**.

---

## PART 11: Hook it up to your Webflow site (10 min)

Pick **one** option.

### Option A (easiest): send the buttons to the new quote page
1. ☐ In the Webflow Designer, click your **"Get a Quote"** button(s).
2. ☐ In the link settings, set the URL to `https://YOUR-ADDRESS.vercel.app/quote`.
3. ☐ Do the same for any other quote buttons, then click **Publish**.

### Option B: keep the form on your own page
1. ☐ In Webflow, find the existing contact form (`#wf-form-contact-form`). Select the **Form Block** and **delete** it (or set it to hidden).
2. ☐ In its place, add an **Embed** element (**Add panel**, then **Components**, then **Code Embed**).
3. ☐ Open `webflow-embed.html` from the code, copy **everything**, and paste it into the Embed.
4. ☐ In what you pasted, find `var APP_URL = 'https://YOUR-APP.vercel.app';` and change it to your Vercel address.
5. ☐ Click **Save & Close**, then **Publish**.
6. ☐ Make sure `ALLOWED_ORIGINS` in Vercel lists your Webflow domain(s) exactly, including `https://`. If you also test on the `something.webflow.io` address, add that too, comma-separated, and redeploy.

---

## PART 12: Test everything (20 min)

Use **your own** name, email, cell phone and a real address (your house is perfect).

1. ☐ **Submit the form.** Choose **Email**. Within seconds you should get **"New quote request from …"** at tjames4357@gmail.com.
2. ☐ **Wait 1–2 minutes.** You should get **"Quote sent to …"** with the AI linear feet, price, your cost and profit. You (as the customer) should get the quote email.
   - If you got **"AI could not estimate"** instead, the email says why. See Troubleshooting.
3. ☐ **Click the link in the customer email.** You should see the price with **Accept** and **Decline** buttons. Click **Accept**.
   - You should get **"✅ … ACCEPTED"** in your email.
4. ☐ **Log in at /admin.** Today shows **"1 new"**, and tomorrow shows a green **"1 call"** badge. Click today, then **Open**.
5. ☐ **On the quote page:**
   - Look at the **AI estimate** box: feet, price, sources (links to the assessor page it used).
   - Click **✓ Approve**. A **Supplier order** box appears and you get it by email.
   - In the **Actual** box, type a different number of feet. The price updates live. Click **Save actual**, then **Send to customer**.
6. ☐ **As the customer**, open the new email. It now says **"Verified measurement."** Click **Accept**. A **Pay online** button appears.
7. ☐ **Click Pay online.** On the Stripe page use the test card **4242 4242 4242 4242**, any future date, any 3-digit CVC, and any ZIP.
   - You should land on **"Payment received 🎉"**, get a **"💵 … paid"** email, and the quote should show **Paid** in the dashboard.
8. ☐ **Text test** (after Twilio approval, or with your own verified number on a trial): submit again choosing **Text message**. The quote should arrive by text.
9. ☐ **Follow-up test:** submit one more and *don't* accept or decline. On the calendar, a yellow **"follow-up"** badge appears 3 days later. Click **Mark followed up** to clear it.
10. ☐ **Daily email:** every morning around **7 AM Central** you'll get "Today: X follow-up(s)". To test it now, open `https://YOUR-ADDRESS.vercel.app/api/cron/daily` in a browser. It will say *Unauthorized*, which is correct because only Vercel's scheduler is allowed in. In Vercel, go to **Settings**, then **Cron Jobs**, and click **Run** next to the job to trigger it for real.

---

## PART 13: How to use it every day

### The calendar (`/admin`)
- **Blue "X new"** = quote requests submitted that day. Click the day to see each person's name, address, phone, email, and status.
- **Yellow "follow-up"** = they haven't accepted or declined after 3 days, or the AI needs you to quote manually. **Call them.**
- **Green "call"** = they **accepted** yesterday. Call them to schedule your measuring visit.
- The **"📞 Follow-ups due now"** box at the top lists everything due today or overdue.
- After you call, open the quote and press **Mark followed up** (you can type a note, like "left voicemail").

### The job flow, start to finish
1. Customer submits, the AI quote goes out automatically, and you're emailed.
2. Customer **accepts**, and the calendar tells you to call the next day.
3. You press **✓ Approve**. The supplier parts list is built from the feet.
4. You go out and **measure**. Type the real feet in the **Actual** box (or type a custom price), then **Save actual**.
5. Press **Send to customer**. They get the verified price and accept again.
6. They **pay online**, or you press **Send payment link** to remind them, or **Mark paid (cash/check)**.
7. Press **Email to supplier** (or **Copy** and send it however you normally order), then **Mark materials ordered**.
8. After the install, press **Mark installed**.

Customer **declined**? It's marked **"Declined — ignore"** and drops off your follow-up list. Press **✗ Deny / close** to close out any quote you won't pursue.

---

## PART 14: Changing things later

**Change prices without touching code.** In Vercel, go to **Settings**, then **Environment Variables**, add any of these, then **Redeploy**:

| Name | Default | Meaning |
|---|---|---|
| `MATERIAL_COST_PER_FT` | `3` | Your material cost per foot |
| `MATERIAL_MARKUP` | `0.15` | 15% upcharge on materials |
| `LABOR_COST_PER_FT` | `5` | Your labor cost per foot |
| `LABOR_MARKUP` | `0.30` | 30% upcharge on labor |
| `ONLINE_PAYMENT_PERCENT` | `100` | Use `50` to take a 50% deposit online instead of the full amount |
| `AUTO_SEND_QUOTES` | `true` | Use `false` if you want to review every AI quote before the customer sees it |
| `ESTIMATE_COVERAGE` | `full` | Use `front` to quote only the front roofline |

Low-confidence AI estimates are **never** sent automatically. You get them to review first.

**Change the supplier parts math** (track length, strand length, light spacing, power supplies per foot):
1. On GitHub, open `lib/config.js` and click the ✏️ pencil icon.
2. Edit the numbers in the `SUPPLIER` section (each one has a plain-English note).
3. Click **Commit changes**. Vercel redeploys automatically in about 2 minutes.

**Any code change on GitHub goes live automatically.** That's the GitHub to Vercel connection doing its job.

---

## PART 15: Going live checklist

- ☐ Resend domain **verified** and `FROM_EMAIL` changed to `quotes@permalightsdm.com` (Part 5)
- ☐ Twilio A2P registration **approved** (Part 6)
- ☐ Stripe: activate your account (add bank info), switch **Test mode OFF**, then copy the **live** secret key (`sk_live_…`) into `STRIPE_SECRET_KEY`. Create the webhook again in live mode (Part 10) and update `STRIPE_WEBHOOK_SECRET`. Redeploy.
- ☐ Vercel: upgrade to **Pro**. Vercel's free Hobby plan is for personal, non-commercial use only.
- ☐ Change your `EMPLOYEE_LOGINS` password to something strong.
- ☐ Run one more complete test (Part 12).

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Vercel build failed (red) | Click the failed deployment and read the red line. Most often `package.json` isn't at the top level of the repository (Part 1, step 6). |
| "Missing SUPABASE_URL…" | An environment variable is missing or misspelled. Add it and **Redeploy**. |
| Login says "Login is not set up" | Add `SESSION_SECRET` (32+ characters) and `EMPLOYEE_LOGINS`, then **Redeploy**. |
| No emails at all | Check `RESEND_API_KEY`. In Resend, open **Emails** or **Logs** to see errors. Before domain verification, Resend only delivers to the email you signed up with. |
| Customer didn't get email but you did | Verify your domain in Resend (Part 5, step 4). |
| Texts not arriving | A2P registration isn't approved yet, or you're on a Twilio trial. Customers automatically get email instead. Check Twilio, then **Monitor**, then **Logs**. |
| "AI could not estimate" | Open the quote. The reason is in the AI box. Usually Google couldn't find the address (check the `GOOGLE_MAPS_API_KEY` and that the Geocoding API is enabled) or the Anthropic account is out of credit. Press **Re-run AI**, or just measure and use the **Actual** box. |
| AI feet look way off | Normal now and then, since it's working from public records. That's why the **Actual** box exists. If it's often off one way, switch `ESTIMATE_COVERAGE`, or have me adjust the AI instructions in `lib/estimate.js`. |
| Webflow form says "Failed to fetch" | `ALLOWED_ORIGINS` doesn't exactly match your site address, or `APP_URL` in the embed is wrong. Fix it and redeploy. |
| Payment worked but quote not marked Paid | The Stripe webhook isn't set up or `STRIPE_WEBHOOK_SECRET` is wrong (Part 10). In Stripe, open **Webhooks** and look for failed attempts. |
| Where are the error logs? | In Vercel, open your project, then **Logs**. Every error shows up there. |

---

## A note on the AI estimate (please read)

County assessor pages list things like square footage, number of stories, and garage size. **They don't list roofline linear feet.** The AI combines the assessor numbers with the house outline from the map to *estimate* the feet. That's why the customer's first quote is labeled **"Estimate"** and says you'll confirm the measurement on-site, and why you have the **Actual** box to lock in the real number before the customer pays. Expect most estimates to be in the right ballpark, with occasional misses on complicated rooflines.

---

## Where things live in the code (for later)

| File | What it controls |
|---|---|
| `lib/config.js` | Prices, markups, follow-up days, supplier math |
| `lib/estimate.js` | How the AI looks up the house and estimates feet |
| `lib/notify.js` | Wording of emails and texts |
| `lib/followups.js` | Calendar reminder rules |
| `app/quote/page.js` | The quote form |
| `app/q/[token]/page.js` | The page customers see (Accept / Decline / Pay) |
| `app/admin/page.js` | Employee calendar |
| `app/admin/quotes/[id]/page.js` | Employee quote detail page |
| `supabase/schema.sql` | Database tables |
| `vercel.json` | Daily email time (`0 13 * * *` = 13:00 UTC, which is 7 AM Central in winter and 8 AM in summer) |
