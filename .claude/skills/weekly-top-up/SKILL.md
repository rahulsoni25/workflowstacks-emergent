---
name: weekly-top-up
description: New leads every week without repeats, into a sheet or a CRM such as HubSpot, Pipedrive, Salesforce or Attio. Reruns the same search on b2bsearch--b2b-leads-finder, b2bsearch--b2b-leads-with-phones, b2bsearch--people-database-search or b2bsearch--sales-navigator-search with excludeDatasets set to every earlier run, so nobody already delivered is delivered or charged again; checks the free count first, keeps a small ledger of dataset ids, and pushes the new rows through the sheet or CRM connector the user names, or as a CSV to import. Use for "new leads every week", "top up my list", "only people I don't have yet", "refresh the list monthly", "add this week's leads to my sheet", "send the new leads to HubSpot".
---

# Weekly top-up

`excludeDatasets` takes datasets of earlier runs of the same Actor: everyone in them is
left out and never charged again. It only covers the datasets listed, so every top-up
lists every earlier dataset of that search.

## The ledger

Keep one small record per search:

- the tool and the input, without `excludeDatasets`;
- every dataset id of that search (samples too), with the date and rows delivered;
- where the rows go (sheet, CRM) and the agreed weekly cap in rows and dollars.

Store it where the client allows: a file in the project in Cursor or Claude Code (for
example `leads/<search-name>.json`), the routine's instructions in Grok Bot, or a tab in
the user's sheet. The run summary carries the dataset id.

## Each top-up

1. **Count, free.** Same filters, `b2bsearch--people-database-search` with
   `mode: "count"` (for a Sales Navigator URL, `mode: "count"` on
   `b2bsearch--sales-navigator-search`). Subtract the rows already delivered. If what is
   left is less than this week's number, say so and propose widening before paying:
   another city or country, an adjacent title, a wider size band.
2. **Run.** Same input, `excludeDatasets` with every id in the ledger, `maxResults` set
   to this week's number. If `b2bsearch--b2b-leads-finder` is a request tool in this
   client (its schema takes `method`, `path` and `body`), a rerun with `excludeDatasets`
   must go through `call-actor` with `b2bsearch/b2b-leads-finder`: a request refuses
   `excludeDatasets`, charges nothing and cannot read the user's datasets. Say the cost first, unless it is inside the agreed cap.
3. **Record.** Add the new dataset id, the date and the rows delivered to the ledger.
4. **Push.** See below. Report: delivered, skipped and why (the `_note` rows), charged.

`maxPerCompany` counts within one run. To keep a company at N people across weeks, add
companies that reached N to `excludeCompanyDomains`.

## Push to a sheet or CRM

This plugin has no sheet or CRM tool of its own. Use the connector for the destination
the user names that is connected in this client (a spreadsheet, CRM or outreach-tool
MCP server or plugin). Confirm the destination the first time; never write anywhere
the user did not name.

- Columns: first name, last name, email, email type (work or personal), title, company,
  company domain, phone when present, profile URL, date added, source dataset id.
- Before appending, read the destination's email column and skip addresses already
  there.
- No connector: the user exports the dataset from the Apify Console (Storage, Datasets,
  the run's dataset, Export as CSV or Excel) and imports it; the "Emails for outreach
  tools" view holds the outreach columns.

## Scheduling

If the client runs scheduled tasks (a routine, a scheduled agent), save these steps and
the ledger's location in the task. Agree the weekly cap once; each scheduled run counts
first, stays inside the cap and reports what it did. A fixed-input schedule in the
Apify Console does not add new datasets to `excludeDatasets`, so it would repeat
people; let the agent run the top-up.

<!-- actor-links:start -->
## Actor pages

- [B2B Leads Finder & Scraper](https://apify.com/b2bsearch/b2b-leads-finder)
- [Leads Scraper with Mobile Numbers & Emails](https://apify.com/b2bsearch/b2b-leads-with-phones)
- [LinkedIn People Search Scraper](https://apify.com/b2bsearch/people-database-search)
- [LinkedIn Sales Navigator Scraper with Emails](https://apify.com/b2bsearch/sales-navigator-search)
<!-- actor-links:end -->
