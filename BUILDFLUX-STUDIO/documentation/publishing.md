# Publishing

The site runs at **https://www.buildflux.dev**, and `buildflux.dev` redirects there. The host is Vercel, project `buildflux-web`.

## How a change goes live

A push to `main` is built and published automatically. A push to any other branch becomes a preview that only people with access to the Vercel team can open, and that asks search engines to stay away.

To go back one version, open the project in Vercel and choose **Instant Rollback** on the previous production deployment. The free Hobby plan allows only this one step. After that, new pushes stay unpublished until you promote a deployment again. For anything older, revert the commits in Git and push.

To bring back the older site, empty the Root Directory setting and deploy `main` again. It is still in the repository root.

## Settings

| Setting in Vercel | Value |
| --- | --- |
| Root Directory | `BUILDFLUX-STUDIO`. The older site in the repository root is no longer built |
| Framework | Next.js, with no other changes |
| `NEXT_PUBLIC_SITE_URL` | `https://www.buildflux.dev`, for Production only |

The address is read while building, so deploy again after changing it. Without it the site asks search engines to stay away.

Any host that runs Node.js works too: `npm install && npm run build && npm start`. The pages are static, and only `/api/inquiry` needs a server.

## Still to do

- [ ] Legal notice and privacy text, see [Privacy and legal](privacy-and-legal.md)
- [ ] Decide on the hosting plan. The account is on the free Hobby plan, which Vercel's [terms](https://vercel.com/legal/terms) (section 4) limit to personal or non-commercial use. A studio site that looks for clients probably needs the Pro plan or another host. Settle this before the first client
- [ ] Read the promises on `/contact` ("What happens next") and under "Good to know" on the home page, and change what does not hold
- [ ] Send yourself a test brief from `/contact`
- [ ] Look at the site on real phones, and in Safari and Firefox. The numbers in [Verification](verification.md) come from an emulated phone
- [ ] Show the home page to somebody who does not know BuildFlux, and ask them after ten seconds who that is and what they do
- [ ] Read the texts once more as if you were a client
- [ ] Test the share pictures by sending the link to yourself
- [ ] Submit `https://www.buildflux.dev/sitemap.xml` to the search engines

## Links for marketplaces

Give marketplaces such as Upwork `https://www.buildflux.dev/portfolio` or a page below it, never the home page. These pages have no contact details, which such platforms do not allow before there is a contract. The rest of the site does have them, so ask the platform's support if you want to be certain that this is enough for them.

`https://www.buildflux.dev/portfolio/vanta#make-your-own` leads straight to the configurator.

## Inquiries

As delivered, a brief opens in the visitor's email application, addressed to the address in `src/content/site.ts`. This needs no account, stores nothing and cannot fail silently.

To receive briefs without the visitor's email application:

1. Get an endpoint that accepts a POST with JSON and sends you an email: an automation tool or an email service. It receives `to`, `replyTo`, `subject`, `text` and the single fields in `brief`.
2. Set `INQUIRY_WEBHOOK_URL`, and `INQUIRY_WEBHOOK_TOKEN` if the endpoint wants one.
3. Set `NEXT_PUBLIC_INQUIRY_MODE=server` and deploy.
4. Send a test brief and check that it arrives. If delivery fails, visitors see that it failed and get the email way instead.
5. Add a rate limit for `/api/inquiry` at your host. The route has a hidden field against simple robots and refuses other websites, but it does not count requests.
6. Update the privacy text, because briefs then pass through your server and that service.

## Later changes

Adding analytics, embedded videos or fonts from elsewhere needs a change to the Content-Security-Policy in `next.config.ts`, otherwise the browser blocks them. It probably also needs a consent dialog.
