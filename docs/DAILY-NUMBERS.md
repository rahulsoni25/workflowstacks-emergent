# Daily numbers

`.github/workflows/seo-report.yml` runs every day at 02:23 UTC and commits:

- `reports/seo/daily/latest.md`: the newest day in tables. Read this one.
- `reports/seo/daily/<date>.md` and `<date>.json`: one pair per day.

GitHub starts scheduled runs here several hours late. The Monday report set for
05:15 UTC on 21 Dec 2026 ran at 12:58 UTC. To get a fresh report at any time:
Actions, "SEO report (Search Console)", Run workflow.

A source that is not connected is written as "not connected", never as zero.

## Connect visits (Google Analytics)

The goal is 10,000 visits a month, and only Analytics counts visits.

1. In Google Cloud, in the project that owns the Search Console service
   account, enable "Google Analytics Data API".
2. In Google Analytics: Admin, Property access management, add the service
   account's email as a Viewer. It is the email already listed under Search
   Console, Settings, Users and permissions.
3. In Google Analytics: Admin, Property details, copy the property ID (digits
   only, not the G- code).
4. In Vercel, add `GA4_PROPERTY_ID` with that number, then run "Release to
   production" with force ticked, because environment variables reach the site
   only on a new deploy.

The code has been run against a stand-in for Google's API, not the real one.
Check the first report after connecting.

## Connect Bing (it also feeds ChatGPT search and Copilot)

1. Bing Webmaster Tools, Settings, API access, generate an API key.
2. GitHub, repository Settings, Secrets and variables, Actions, add
   `BING_WEBMASTER_API_KEY`.

This call has not been run with a real key yet.
