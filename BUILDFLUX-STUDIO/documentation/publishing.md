# Publishing

Nothing has been published. These are the steps for when you decide to.

## Before

- [ ] Read the texts once more as if you were a client
- [ ] Decide on the address (domain)
- [ ] Legal notice and privacy text, see [Privacy and legal](privacy-and-legal.md)
- [ ] Send yourself a test brief from `/contact`

## Vercel

1. New project from this repository, with **Root Directory** set to `BUILDFLUX-STUDIO`. The older site in the repository root is a different project.
2. Framework: Next.js. No other settings are needed.
3. Environment variable `NEXT_PUBLIC_SITE_URL` = the final address, for example `https://example.com`. Until it is set the site asks search engines to stay away, which is right for previews.
4. Deploy, open the preview, then connect the domain.

The variable is read while building, so deploy again after changing it.

Any host that runs Node.js works too: `npm install && npm run build && npm start`. The pages are static, and only `/api/inquiry` needs a server.

## Inquiries

As delivered, a brief opens in the visitor's email application, addressed to the address in `src/content/site.ts`. This needs no account, stores nothing and cannot fail silently.

To receive briefs without the visitor's email application:

1. Get an endpoint that accepts a POST with JSON and sends you an email: an automation tool or an email service. It receives `to`, `replyTo`, `subject`, `text` and the single fields in `brief`.
2. Set `INQUIRY_WEBHOOK_URL`, and `INQUIRY_WEBHOOK_TOKEN` if the endpoint wants one.
3. Set `NEXT_PUBLIC_INQUIRY_MODE=server` and deploy.
4. Send a test brief and check that it arrives. If delivery fails, visitors see that it failed and get the email way instead.
5. Add a rate limit for `/api/inquiry` at your host. The route has a hidden field against simple robots and refuses other websites, but it does not count requests.
6. Update the privacy text, because briefs then pass through your server and that service.

## After

- Test the share pictures by sending the link to yourself
- Submit `/sitemap.xml` to the search engines
- Measure on real phones. The numbers in [Verification](verification.md) come from an emulated one

## Later changes

Adding analytics, embedded videos or fonts from elsewhere needs a change to the Content-Security-Policy in `next.config.ts`, otherwise the browser blocks them. It probably also needs a consent dialog.
