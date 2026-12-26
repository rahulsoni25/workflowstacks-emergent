// Standalone landing pages: static sites under public/sites/<dir>/ — plain
// HTML with their own CSS, JS and media, no Next layout, header or footer.
//
// Each one is served at `path` on the main site (its canonical URL, listed in
// app/sitemap.js) and, once the hostname is attached to the Vercel project,
// at "/" on `host` as well. `host` is a regex (Next anchors it with ^…$); the
// localhost alternative lets you preview the hostname variant at
// http://founder-avatar.localhost:3001/ under `npm run dev`. Pages link their
// media by absolute /sites/<dir>/… paths so one file works on both URLs.
// `host` is optional: a page without one is served at `path` only.
// See docs/subdomain-landing-pages.md.
const LANDING_PAGES = [
  {
    path: '/ai-avatar',
    dir: 'founder-avatar-studio',
    host: 'founder-avatar\\.(?:workflowstacks\\.com|localhost)',
  },
  {
    // Use cases of the avatar service. Nested under /ai-avatar, so the
    // founder-avatar host's catch-all (which skips paths starting with
    // "ai-avatar") leaves it alone and the rule for `path` serves it there too.
    path: '/ai-avatar/use-cases',
    dir: 'founder-avatar-studio/use-cases',
  },
  {
    // Rahul Soni's digital business card: the link behind his QR code and NFC
    // tag (futuristic "Digital Twin" design; the earlier card is classic.html).
    // Plays the use-case videos from founder-avatar-studio/use-cases/.
    path: '/rahul',
    dir: 'rahul',
  },
  {
    // Print That Talks: QR-linked video for printed materials (cards, menus,
    // packaging, invites), sold direct and through partner print studios.
    path: '/print-that-talks',
    dir: 'print-that-talks',
  },
  {
    // Talking Menus: QR video menus for restaurants and cafés, a WorkflowStacks
    // product of its own (same Talking Codes platform as Print That Talks).
    // Sample: /t/MENU01. Its images and print PDFs live in the same folder.
    path: '/talking-menus',
    dir: 'talking-menus',
  },
  {
    // FluoDigital case studies: a hub plus one folder per case study, each
    // with its own index.html and media (what we did, how, results).
    path: '/case-studies',
    dir: 'case-studies',
  },
  {
    path: '/case-studies/zydus-liver-ki-suno',
    dir: 'case-studies/zydus-liver-ki-suno',
  },
  { path: '/case-studies/national-pageant-performance', dir: 'case-studies/national-pageant-performance' },
  { path: '/case-studies/city-cans-social-listening', dir: 'case-studies/city-cans-social-listening' },
  { path: '/case-studies/china-eye-care-benchmark', dir: 'case-studies/china-eye-care-benchmark' },
  { path: '/case-studies/celebrity-fit-tamil-nadu', dir: 'case-studies/celebrity-fit-tamil-nadu' },
  {
    // FluoDigital product catalogue: every service with published prices.
    path: '/catalogue',
    dir: 'catalogue',
  },
  {
    // Pitch deck for Techies Infotech (AI avatar meeting), as a web page.
    // noindex: prospect-specific, shared by link only; not in the sitemap.
    path: '/techies-infotech',
    dir: 'techies-infotech',
  },
]

const nextConfig = {
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  webpack(config, { dev }) {
    if (dev) {
      config.watchOptions = {
        poll: 2000,
        aggregateTimeout: 300,
        ignored: ['**/node_modules'],
      };
    }
    return config;
  },
  async redirects() {
    // Canonical host is the apex (workflowstacks.com) — everything (canonicals,
    // sitemap, JSON-LD) declares it. 308 any www traffic to apex permanently.
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.workflowstacks.com' }],
        destination: 'https://workflowstacks.com/:path*',
        permanent: true,
      },
      {
        // /bundles never existed as an index — only /bundles/[slug] does — yet
        // it was linked from the header nav AND the footer, so every page on
        // the site pointed at a 404. /tools is already that index (it lists
        // every bundle and carries the metadata), so send the URL there rather
        // than build a second one. Exact path only: /bundles/:slug must not
        // be caught by this.
        source: '/bundles',
        destination: '/tools',
        permanent: true,
      },
      // Pages merged on 2026-12-26. Same list as MERGED_OUTCOMES in
      // lib/outcomes.js (an ES module this file cannot require);
      // scripts/quality-check.mjs fails if the two differ.
      { source: '/automate/ai-review-responder', destination: '/automate/automate-review-replies', permanent: true },
      { source: '/automate/meeting-notes-to-email', destination: '/automate/automate-meeting-summaries', permanent: true },
      { source: '/automate/automated-marketing-reports', destination: '/automate/automate-client-reports', permanent: true },
      { source: '/automate/content-repurposing-automation', destination: '/automate/repurpose-blog-to-social', permanent: true },
      { source: '/automate/bulk-product-descriptions-shopify', destination: '/automate/automate-product-descriptions', permanent: true },
      // The Puppeteer MCP package is archived. Playwright does the same job.
      { source: '/mcp/puppeteer', destination: '/mcp/playwright', permanent: true },
      ...LANDING_PAGES.flatMap((site) => [
        // The folder and its index.html are reachable at their real path;
        // fold both onto the canonical path so the page has one indexable URL.
        // Media under /sites/<dir>/ is deliberately left alone.
        { source: `/sites/${site.dir}/index.html`, destination: site.path, permanent: true },
        { source: `/sites/${site.dir}`, destination: site.path, permanent: true },
        // On the hostname, "/" is rewritten to index.html below; /index.html
        // there folds back to "/".
        ...(site.host ? [{ source: '/index.html', has: [{ type: 'host', value: site.host }], destination: '/', permanent: true }] : []),
      ]),
    ]
  },
  async rewrites() {
    return {
      // beforeFiles runs before the filesystem, so these paths reach the
      // static index.html instead of a Next page (or, for "/" on a landing-
      // page host, instead of the WorkflowStacks homepage).
      beforeFiles: LANDING_PAGES.flatMap((site) => {
        // Canonical URL on the main site.
        const canonical = { source: site.path, destination: `/sites/${site.dir}/index.html` }
        if (!site.host) return [canonical]
        const onHost = [{ type: 'host', value: site.host }]
        return [
          canonical,
          // Hostname variant: "/" is the page; every other path on that host is
          // one of the site's own files (robots.txt, sitemap.xml …). _next/
          // stays Next's, sites/ is already the real path (media lives there),
          // and the canonical path is handled by the rule above.
          { source: '/', has: onHost, destination: `/sites/${site.dir}/index.html` },
          { source: `/:path((?!_next/|sites/|${site.path.slice(1)}).*)`, has: onHost, destination: `/sites/${site.dir}/:path` },
        ]
      }),
      // Brand-evolution: 'stacks' is the new term for packs (more accurate for what
      // they are — curated combinations that solve a goal). Both URLs work; canonical
      // remains /packs for now to avoid SEO churn. We'll flip in a future pass.
      afterFiles: [
        { source: '/stacks', destination: '/packs' },
        { source: '/stacks/:id', destination: '/packs/:id' },
      ],
    }
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          // CSP: the directives here are the ones that can be tightened without
          // nonces. script-src is deliberately NOT set — Next.js injects inline
          // hydration scripts, so a script-src without a per-request nonce would
          // either need 'unsafe-inline' (pointless) or white-screen the site.
          // Adding a nonce-based script-src via middleware is a separate,
          // riskier change that needs a report-only rollout first.
          //   object-src   — blocks <object>/<embed> plugin injection
          //   base-uri     — blocks <base> tag hijacking of every relative URL
          //   form-action  — forms are all JS-handled, none post cross-origin
          //   frame-ancestors — unchanged, blocks clickjacking
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self';",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
        ],
      },
      {
        // CORS only on the API, not the whole site. The catalog is a public
        // read API (and /docs promises POST /api/agent-templates), so the
        // origin stays open unless CORS_ORIGINS narrows it — but nothing
        // cross-origin needs PUT/DELETE or arbitrary request headers, and a
        // wildcard origin combined with wildcard methods+headers is the
        // sloppy part. Our own pages are same-origin and never hit CORS;
        // server-side consumers (MCP connector, npx CLI, curl) aren't subject
        // to it at all, so tightening this breaks no supported client.
        source: "/api/(.*)",
        headers: [
          { key: "Access-Control-Allow-Origin", value: process.env.CORS_ORIGINS || "*" },
          { key: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type, Authorization" },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
