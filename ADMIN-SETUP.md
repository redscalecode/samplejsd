# Admin panel setup (one time, about 5 minutes)

The website saves every booking request to a small database, and the admin panel at
`https://www.jsdtravels.in/adminstreet` shows them. Customers still get the WhatsApp message as before.

## Steps in Vercel (project: samplejsd)

1. **Add the database.** Open the project, go to **Storage** (or **Marketplace**), choose **Upstash for Redis**, pick the free plan,
   and connect it to the `samplejsd` project. Vercel adds the connection settings by itself.
2. **Set the admin password.** Go to **Settings, Environment Variables** and add:
   - `ADMIN_PASSWORD` = the password you want to log in with. Use at least 8 characters, with letters and numbers.
     A 4-digit number such as 9803 can be guessed, so it is not recommended.
   - `SESSION_SECRET` (optional) = any long random text. If you skip it, one is made from the password.
3. **Redeploy.** Go to **Deployments**, open the latest one, click the three dots and choose **Redeploy**.
4. Open `https://www.jsdtravels.in/adminstreet` and log in.

## What the panel does
- Lists every booking with name, phone, route, date, time, vehicle and notes. Newest first.
- Call and WhatsApp buttons for each customer. Change the status (New, Confirmed, Done, Cancelled). Delete a booking.
- Search, filter by status, download all bookings as a CSV file for Excel. It refreshes by itself every 30 seconds.

## Safety built in
- The password is never in the website code. It is read from the Vercel setting.
- Five wrong passwords from one device locks login for 15 minutes.
- The login cookie is HttpOnly, Secure and SameSite Strict, and expires after 12 hours.
- Changes in the panel need a special header, so another website cannot trigger them.
- The booking form has a hidden spam trap, a limit of 6 requests per 10 minutes per device, and all text is cleaned before saving.
- The admin page is hidden from Google and cannot be opened inside another website.

## Notes
- The booking copy is saved only when the visitor is on www.jsdtravels.in (or a vercel.app address). The preview on claude.ai cannot save bookings.
- If storage is not set up yet, the form still opens WhatsApp as normal. Nothing breaks.
- Customer phone numbers are stored in the database. Delete old bookings you no longer need.
