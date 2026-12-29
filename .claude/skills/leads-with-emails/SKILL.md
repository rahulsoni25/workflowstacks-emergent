---
name: leads-with-emails
description: B2B lead list with a live email on every row for cold email, with b2bsearch--b2b-leads-finder. ICP filters in (job titles, seniority, country, city, industry, company size, company domains, headline keywords), people with a work or personal address out; people without one are skipped free. Also account-based lists, either people at a list of company domains spread with maxPerCompany, or the ranked decision makers of each domain through b2bsearch/domain-to-decision-makers. Use for "200 VPs of sales at US SaaS companies with emails", "a cold email list for our campaign", "leads for Instantly or Smartlead" (as a CSV), "marketing leads at these 50 domains", "work emails only", "two people per company", "founders at these companies". For mobile numbers use leads-with-phones; for a pasted search URL use import-saved-search.
---

# Leads with emails

`b2bsearch--b2b-leads-finder` returns only people who have an email on record: a work
address at their current employer, else a personal mailbox. Addresses that match only
an earlier employer never count. Each lead also carries the profile URL and the X,
GitHub and Facebook links on record.

| Apify plan | Per 1,000 leads |
|---|---|
| Free | $3 |
| Starter | $2.50 |
| Scale | $2 |
| Business and up | $1.50 |

A mobile number, when asked for and found, adds $5 / $4 / $3.50 / $3 per 1,000. Social
links on lead rows are free until 25 Dec 2026, then $1.50 / $1.25 / $1 / $0.75 per
1,000 leads that have one. People without an email, repeats and note rows are free.
The tool description's price applies if it differs. Free plan: up to 100 rows per run
(25 when an agent starts the run), 500 rows a month per account; see leads-playbook.

## Two ways to run it

Look at the tool's own schema first. When `b2bsearch--b2b-leads-finder` takes `method`,
`path` and `body`, it is a request tool and the split below applies. When it takes the
inputs below directly (with `waitSecs`), it starts a run like `call-actor` does: pass
the inputs as arguments, no 25-lead cap applies, and rows are read with
`get-dataset-items`.

- **The request tool** sends one HTTP request: `method: "POST"`,
  `path: "/"`, `body` = the inputs below. The leads come back in the same response as
  `{ items, summary }`, with no run and no dataset. Up to **25 leads per request**.
- **`call-actor`** with `actor: "b2bsearch/b2b-leads-finder"` and the same inputs starts
  a run: up to 10,000 leads, delivered into a dataset.

Use the request tool for a sample or a list of 25 or fewer. Use `call-actor` for more than 25
leads, for a rerun with `excludeDatasets`, or when the user wants the dataset in the
Apify Console. An account may have two requests open at a time (one on the Free plan);
more get a 429, so send one request per list.

## Workflow

1. Count the segment for free with `b2bsearch--people-database-search`, `mode: "count"`
   (field names in leads-playbook). Expect fewer leads than the count: the README
   measured a live email for 70% of matching US heads and VPs of sales (2026-10-04),
   67% of UK marketing directors in software and 60% of German CTOs at companies under
   200 people.
2. Pick the way from the number the user needs. 25 or fewer: the request tool, with
   `maxResults` set to that number (a sample is `maxResults: 25`). Show rows, check fit.
3. More than 25: `call-actor` with `maxResults` set to the number (default 100, maximum
   10,000), `callOptions.maxTotalChargeUsd` as the spend cap and, when the sample was a
   run, `excludeDatasets` with its dataset. A sample taken through a request leaves no
   dataset, so the full run may deliver those people again. `excludeDatasets` is for
   runs only: a request refuses it.
4. Request: read the leads from `items` and the counts from `summary` (`found`,
   `charged`, `stopped`). Run: read rows with `get-dataset-items`.

A request does not refuse a `maxResults` above 25: it lowers it to 25 and answers. Never
ask it for more and then present 25 leads as the whole list; say that the rest needs a
run.

## Inputs

- `jobTitles` (up to 10) plus `seniority` (`cxo`, `vp`, `director`, `manager`,
  `founder`, `other`, and the title-tag levels `owner`, `head`, `partner`, `senior`,
  `entry`, `intern`; with any of these six chosen, `other` cannot be added) to catch
  every spelling of a level. `titleMatch: "word"` stops
  "cto" from hitting "director"; titles of four letters or fewer match whole words by
  default. `excludeJobTitles` drops junior, assistant, intern.
- `departments`: the function the person works in (`sales`, `marketing`, `engineering`,
  `finance`, `hr`, `operations`, `product`, `it`, `customer_success` and more in the
  schema). `seniority` `vp` plus `departments` `sales` is every VP of sales, whatever
  the title says.
- `countries` (two-letter codes), `countryGroups` (`eu`, `dach`, `nordics`, `benelux`,
  `latam`, `gcc` and others), `excludeCountries`, `cities` (city or region text).
  Several countries share the order evenly. A country alone is refused: add a title,
  keyword, company, industry or city.
- `industries` (names in either wording, up to 20), `companySizeMin` /
  `companySizeMax`, `companyHqCountries` (people anywhere who work for a company
  headquartered there).
- `keywords`: words in the profile headline ("revops", "fractional cfo"). A run with
  keywords takes about twice as long; put the role in `jobTitles`. `excludeKeywords`
  drops people whose headline has a word (up to 10: "student", "freelance").
- `companyDomains` (up to 1,000) for account-based lists; `excludeCompanyDomains`
  for customers, competitors and the user's own company; `pastCompanyDomains` for
  alumni.
- `emailType`: `any` (default: work at the current employer, else personal), `work`
  (fewer leads; 36% instead of 70% in the measurement above), `personal`.
- `maxPerCompany` (in a request, at most 25), `excludeDatasets` (runs only),
  `updatedAfter`: see leads-playbook.
- `includePhones` (off by default): verified mobile numbers on the leads, charged only
  on leads that have one; see leads-with-phones. Left off, the row says `phoneOnRecord`.
- `includeSocialLinks` (on unless turned off): the X, GitHub and Facebook links, free until
  25 Dec 2026, then charged only on leads that have one. Off, the row says
  `socialLinksOnRecord`.
- `apolloUrl`: see import-saved-search.

## Account-based lists

| Need | Tool | Price |
|---|---|---|
| People at these domains, filtered by title or seniority, an email on every row | `b2bsearch--b2b-leads-finder` with `companyDomains`, `seniority` and `maxPerCompany` | per lead, as above |
| The top of each company, ranked: founder and CEO first, then the rest of the C-level, VPs, directors | `b2bsearch/domain-to-decision-makers` via `call-actor` | $3.20 per 1,000 people found, plus $4.80 per 1,000 delivered with an email ($4.30 Scale, $3.80 Business and up) |

`b2bsearch/domain-to-decision-makers` input: `domains` (up to 500 per run, URLs are
reduced to the domain), `roles` (`cxo`, `founder`, `vp`, `director`; default all
four), `maxPerCompany` (default 10, maximum 100; the spend cap per company),
`titleKeywords` (marketing, finance...). Each row has `email` and `emailType` when an
address that reaches the person is on record, and `hasWorkEmail` / `hasPersonalEmail`.
Every person delivered is charged the row price, and the email price is added only
for people delivered with an address. `includeEmails` (on by default) set to `false`
returns rows without addresses and without that charge; `hasWorkEmail` and
`hasPersonalEmail` still say what is on record. Domains with nobody found are free
rows. Use it when the order matters ("who runs this company"); use the leads
finder when every row needs an email.

## Output

`fullName`, `firstName`, `lastName`, `jobTitle`, `headline`, `email`, `emailType`
(`work` or `personal`), `workEmail` and `personalEmail` when both are on record,
`companyName`, `companyDomain`, `companySize`, `companyIndustry`, `location`,
`countryCode`, the profile URL and social links, `phoneOnRecord`, `personId`,
`updatedAt`. At the same price each lead also carries, when on record: `seniority`,
`positionStartYear`, `currentTenureYears`, `totalExperienceYears`, `connectionsCount`,
`languages`, the employer's `companyWebsite`, `companyFounded`, `companyCity`,
`companyCountry`, `companyDescription` and its funding (`fundingStage`,
`lastFundingDate`, `lastFundingAmountUsd`). The dataset's "Emails for outreach tools" view in the Apify Console
exports name, first and last name, email and company domain for an outreach tool or a
CSV.

## Rules

- Say which emails are work and which are personal.
- Do not promise deliverability: the address is on record, not verified at run time.
  Before a large send, suggest the user's own bounce check.
- Flag `_employerUnconfirmed: true` rows: the profile no longer lists the matched
  employer, so the work address may be stale.
- B2B outbound only.

<!-- actor-links:start -->
## Actor pages

- [B2B Leads Finder & Scraper](https://apify.com/b2bsearch/b2b-leads-finder)
- [LinkedIn Decision Maker Email Finder by Domain](https://apify.com/b2bsearch/domain-to-decision-makers)
- [LinkedIn People Search Scraper](https://apify.com/b2bsearch/people-database-search)
<!-- actor-links:end -->
