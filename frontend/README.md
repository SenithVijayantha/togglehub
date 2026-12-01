This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_API_URL` to the Express API base URL including `/api/v1`. Next.js embeds this public setting during the build. For the repository's local backend on port 3000, run Next.js on the allowed frontend origin:

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

## Authentication

`/register` creates an account and sends the user to `/login`. Login and reload both fetch the profile from `/auth/me` before showing the requested workspace or the default `/projects` listing. Put future management routes in `app/(protected)` and keep their UI in feature components. The layout guards navigation while Express checks authorization on every protected endpoint.

Use localhost on both sides in development. The frontend origin must exactly match Express `CORS_ORIGIN`. In production use HTTPS and deploy the browser and API on the same site so the host-only, HTTP-only, SameSite=Lax refresh cookie can be sent to `/api/v1/auth`. The browser sets Origin and manages the cookie.

The tab holds its access token in memory. Restoration and eligible 401 responses share one refresh promise. A delayed response can retry once with a more recent token. Session changes cancel queries and clear private cached data. Temporary failures expose a retry action.

Cookie-changing operations share a Web Lock across same-origin tabs in supporting browsers. Storage events announce login and logout through a nonsecret session-change marker. A pending logout marker prevents automatic restoration after a failed logout, including after reload. Retry completes server-side revocation. Coordination requires available origin storage. Browsers without Web Locks still serialize operations within each tab, but simultaneous refreshes in different tabs can trigger backend reuse detection.

Run `npm test` for the authentication and project management regression tests.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
