---
name: import-saved-search
description: Apollo and Sales Navigator search import. Run a saved people search from a pasted URL, without a seat, login or cookies. An Apollo people-search URL goes into b2bsearch--b2b-leads-finder (apolloUrl) and comes back as leads with a live email on every row; a Sales Navigator lead-search URL goes into b2bsearch--sales-navigator-search (salesNavigatorUrl) with a free count first. The filters written in the URL are read and the rows come from the b2bsearch database. Use when the user pastes an app.apollo.io/#/people link or a /sales/search/people link, or says "export my Apollo search", "Apollo alternative", "Sales Navigator export with emails", "run my saved search", "get emails for this search", "I built the list in another tool".
---

# Import a saved search

Tell the user plainly, once: the filters written in the URL are read, and the rows come
from the b2bsearch database, not from the app where the search was built. No seat,
login or cookies are used. Totals will not match the number that app shows.

A filter the tool cannot read stops the run by name before anything is charged. Remove
it in the app, copy the URL again and rerun.

## Apollo people-search URL: `b2bsearch--b2b-leads-finder`

Put the address of the results page (`https://app.apollo.io/#/people?...`) in
`apolloUrl`. What is read:

| In the app's sidebar | Read as |
|---|---|
| Job titles, excluded job titles | `jobTitles`, `excludeJobTitles` |
| Seniority: owner, founder, C-suite, VP, director, manager | `seniority` |
| Person location: a country, "California, US", a city | `countries`, `cities` |
| Company location: a country | `companyHqCountries` |
| Number of employees, adjacent ranges | `companySizeMin`, `companySizeMax` |
| Industry | `industries` |
| Keywords, plain words | `keywords` (profile headline) |
| Company domains | `companyDomains` |

Refused by name, nothing charged: the head, partner, senior and entry levels, company
keyword tags, departments, technologies, buying intent, saved lists, cities in two
countries, and a whole country next to a city abroad.

Next to the URL send only `maxResults`, `emailType`, `titleMatch`, `maxPerCompany`,
`excludeDatasets`, `updatedAfter` and the exclude fields (`excludeJobTitles`,
`excludeCompanyDomains`, `excludeCountries`, which join the URL's). Any other filter
field next to a URL stops the run.

Steps:

1. **Count, free.** This tool has no count mode. URL-decode the query: titles,
   locations and employee ranges are plain text. Map them to
   `b2bsearch--people-database-search` fields (table in leads-playbook) and run
   `mode: "count"`. Industries in the URL are ids; if you cannot read them, count
   without them and call the number a ceiling.
2. **Sample.** `apolloUrl` plus `maxResults: 25`. The run's log and status line open
   with `Apollo URL read as: …` in this tool's field names. Check it against what you
   counted and show it to the user with the rows.
3. **Full list.** Same input, `maxResults` set to the need, `excludeDatasets` with the
   sample. Price as in leads-with-emails; say it first.

The same `apolloUrl` works in `b2bsearch--b2b-leads-with-phones` for a calling list
(see leads-with-phones).

## Sales Navigator lead-search URL: `b2bsearch--sales-navigator-search`

Put the address of the results page, copied from the browser bar, in
`salesNavigatorUrl`. A saved-search link (`savedSearchId=`) carries no filters: open the
saved search and copy the address of its results page.

Read: current company (picked from the suggestions; excluded companies too), current job
title (as text), region (a country, a "City, State, Country" place, or a metro area as
written), industry, company headcount (one range of adjacent bands), keywords (plain
words, matched in the headline). Refused by name, nothing charged: seniority, function,
past company, school, years in role, spotlights, first and last name, groups, boolean
keywords, a company typed as text, continents.

Inputs: `mode` (`count` or `people`), `maxResults` (default 500), `profileDetail`
(`row`, `profile`, `contacts`), `compact` (2 KB rows), `maxPerCompany`,
`excludeDatasets`.

Steps: `mode: "count"` (free), then a 25-row sample with `profileDetail: "row"`, then
the full run with the sample in `excludeDatasets`.

| Tier, per 1,000 people | Free and Starter / Scale / Business and up |
|---|---|
| `row`: name, title, employer, location, email flags | $2 / $1.80 / $1.40 |
| `profile`: full career profile, no contacts | $6 / $5.10 / $3.90 |
| `contacts`: profile plus an email or phone that reaches the person | $10.50 / $9.15 / $7.50 |

On `contacts`, people without a working contact ship at the profile price; phones and
social links on this tier are not charged separately. The tool description's price
applies if it differs.

### When the user wants an email on every row

`contacts` delivers an email or a phone where one is on record, not an email on every
row. If the URL holds only titles, regions, industries, headcount and keywords, rebuild
the same filters in `b2bsearch--b2b-leads-finder` (decode the URL; picked companies need
their website domains for `companyDomains`). Show the translated filters, count both;
if the counts are close, the leads finder delivers only people with an email, from $3
per 1,000 on the Free plan ($2.50 Starter, $2 Scale, $1.50 Business and up), and skips the rest free.

<!-- actor-links:start -->
## Actor pages

- [B2B Leads Finder & Scraper](https://apify.com/b2bsearch/b2b-leads-finder)
- [LinkedIn Sales Navigator Scraper with Emails](https://apify.com/b2bsearch/sales-navigator-search)
- [LinkedIn People Search Scraper](https://apify.com/b2bsearch/people-database-search)
- [Leads Scraper with Mobile Numbers & Emails](https://apify.com/b2bsearch/b2b-leads-with-phones)
<!-- actor-links:end -->
