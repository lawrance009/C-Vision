# Putting CVision online

Three parts: the **frontend** on Vercel, the **backend** on Render (as a Docker container, because PDFs need Chromium), and the **database** on MongoDB Atlas.

Expected cost: about **$7 a month** for the Render server, plus AI use, which stops at the cap you set ($10 a month by default). Atlas and Vercel have free plans; check that Vercel's free plan allows your use, because it's for non-commercial projects.

## Before you start

- [ ] Change the database password in Atlas (**Database Access**), then update `CVision-Backend/.env`.
- [ ] Get a real OpenAI key and set a spending limit in the OpenAI dashboard as a second safety net.
- [ ] Get an email service for the sign-in codes (Resend, Brevo, Postmark or Amazon SES). They'll ask you to verify a domain you own.
- [ ] Merge the work into `main` once the GitHub checks are green. Both hosts deploy `main`.

## 1. Backend on Render

1. Check your Atlas cluster's region. Put the closest Render region in `render.yaml` first: it can't be changed later.
2. In Render choose **New → Blueprint** and pick this repository. It reads `render.yaml`.
3. Fill in what it asks for:

| Setting | Value |
|---|---|
| `MONGODB_URI` | The connection string from Atlas, with the new password |
| `OPENAI_API_KEY` | Your key |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD` | From your email service |
| `MAIL_FROM` | `CVision <no-reply@yourdomain.com>` |
| `FRONTEND_ORIGINS` | Your frontend address. Put your best guess now and correct it in step 4 |

`SECRET_KEY` is made for you. If a setting is missing, the server refuses to start and the log names it.

## 2. Let Render into the database

In Render open the service, then **Connect → Outbound**, and copy the IP ranges. Add each one in Atlas under **Network Access**. Those ranges are shared with other Render customers, so the strong database password still matters.

## 3. Frontend on Vercel

1. **Add New → Project**, pick this repository, and set **Root Directory** to `CVision-Frontend`.
2. Add `VITE_API_URL` = the Render address, with no slash at the end. Add `VITE_CONTACT_EMAIL` = a public address for privacy questions.
3. Deploy. These values are built into the page, so redeploy after changing them.

## 4. Connect the two

Set `FRONTEND_ORIGINS` in Render to the exact frontend address, for example `https://cvision.vercel.app`. Separate several with commas.

If you use Google sign-in, set `GOOGLE_CLIENT_ID` in Render and add the frontend address in Google Cloud Console under **Authorized JavaScript origins**.

## 5. Try it

- [ ] Sign up with a real inbox: the code arrives.
- [ ] Upload a CV and check a job.
- [ ] Build a CV and download the PDF.
- [ ] Reload the page on `/dashboard`: it still opens.
- [ ] Open **Account and data**, delete the account, and see that you're signed out.

## 6. Check the proxy setting (don't skip this)

Rate limits count tries per visitor, so the server must know which address is the visitor's. If this is wrong, all visitors share one limit and real people get locked out.

After the first sign-in, search the Render log for `auth.proxy_chain`. It shows `entries`: how many addresses a normal visit arrives with. Set `TRUSTED_PROXY_HOPS` to that number.

## Error reports (optional)

Make a Python project at [sentry.io](https://sentry.io), then set `SENTRY_DSN` in Render. Reports hold the type of error and where it happened, never CV text or emails. A bad OpenAI key, a failed email and a reached AI cap are reported too.

## If something goes wrong

- **The server won't start:** the log says which settings are missing.
- **"CVision can't reach its database":** Render's IP ranges aren't in Atlas, or the password changed.
- **"Can't reach CVision":** `VITE_API_URL` or `FRONTEND_ORIGINS` is wrong.
- **PDFs fail or the server restarts:** it ran out of memory. Move to the `1c-2g` plan.
- **A bad release:** in Render open **Events** and roll back to the last good deploy.
