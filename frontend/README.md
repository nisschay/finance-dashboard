# Finance Dashboard web app

Next.js and TypeScript. Setup steps are in the [main README](../README.md).

| Path | What it is |
|---|---|
| `/login` | Sign in, create an account, reset a password, or open the demo |
| `/demo` | Opens the app with sample data and no account |
| `/dashboard` | Totals, monthly chart, categories and latest records |
| `/records` | Filter, page through, export, add, edit and delete records |
| `/users` | Admins change roles and deactivate accounts |

- `lib/api.ts` is the only place that talks to the API.
- `lib/demo.ts` answers the same requests from sample data in the browser tab, with the same role checks.
- `lib/auth-context.tsx` holds the session. `components/SignedIn.tsx` guards every page that needs one.

`npm test` runs the browser tests against a production build, using your installed Chrome. Run `npm run build` first.
