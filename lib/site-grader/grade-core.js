/* WorkflowStacks Site Grader: scoring core.
 * One file, no dependencies. Runs in Node (require) and in the browser (window.WSGrader).
 * extractPage(html, url, meta) turns one HTML document into signals.
 * grade(site) turns site signals into SEO, AEO and GEO scores with evidence for every check.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.WSGrader = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var VERSION = "0.2.0";
  var WEIGHTS = { seo: 0.5, aeo: 0.25, geo: 0.25 };

  /* ---------- small helpers ---------- */

  function decode(s) {
    return String(s || "")
      .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"').replace(/&#0*39;|&apos;|&#x27;/gi, "'")
      .replace(/&copy;/gi, "\u00a9").replace(/&ndash;|&mdash;/gi, "-")
      .replace(/&#(\d+);/g, function (_, n) { try { return String.fromCodePoint(+n); } catch (e) { return " "; } })
      .replace(/&#x([0-9a-f]+);/gi, function (_, n) { try { return String.fromCodePoint(parseInt(n, 16)); } catch (e) { return " "; } });
  }
  function textOf(html) { return decode(String(html || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim(); }
  function wordCount(s) { var m = String(s || "").match(/[A-Za-z0-9\u00c0-\uffff][A-Za-z0-9\u00c0-\uffff'’-]*/g); return m ? m.length : 0; }
  function attr(tag, name) {
    var m = tag.match(new RegExp("[\\s\"']" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i"));
    return m ? decode(m[1] != null ? m[1] : m[2] != null ? m[2] : m[3]) : null;
  }
  function stripBlocks(html, tags) {
    var out = html;
    tags.forEach(function (t) { out = out.replace(new RegExp("<" + t + "\\b[\\s\\S]*?<\\/" + t + "\\s*>", "gi"), " "); });
    return out;
  }
  function median(nums) {
    var a = nums.filter(function (n) { return typeof n === "number" && isFinite(n); }).sort(function (x, y) { return x - y; });
    if (!a.length) return null;
    var m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  function share(arr, f) { return arr.length ? arr.filter(f).length / arr.length : null; }
  function mean(arr, f) { return arr.length ? arr.reduce(function (s, p) { return s + f(p); }, 0) / arr.length : null; }
  function cap(x, full) { return x == null ? null : Math.min(1, x / full); }
  function pct(x) { return x == null ? "n/a" : Math.round(x * 100) + "%"; }
  function normHost(h) { return String(h || "").toLowerCase().replace(/^www\./, ""); }
  function normPath(p) { p = String(p || "/").split("#")[0].split("?")[0]; return p.length > 1 ? p.replace(/\/+$/, "") : "/"; }
  function kb(n) { return Math.round(n / 1024) + " KB"; }

  var KEY = {
    about: /(^|\/)(about|about-us|company|our-story|who-we-are|team)(\/|$)/i,
    contact: /(^|\/)(contact|contact-us|support|get-in-touch)(\/|$)/i,
    privacy: /privacy/i,
    terms: /(terms|conditions|(^|\/)tos(\/|$)|(^|\/)legal(\/|$))/i,
    blog: /(^|\/)(blog|blogs|guides?|resources|articles|news|learn|insights|journal|stories)(\/|$)/i,
    press: /(^|\/)(press|media|newsroom|in-the-news)(\/|$)/i,
    faq: /(^|\/)(faq|faqs|help|help-center|questions)(\/|$)/i,
    pricing: /(^|\/)(pricing|prices|plans|fees|cost)(\/|$)/i,
    compare: /(-vs-|\/vs\/|compare|comparison|alternatives?)/i,
    research: /(^|\/)(research|reports?|statistics|stats|studies|surveys?|benchmarks?|state-of)[^/]*(\/|$)/i
  };
  var SOCIAL = /(^|\.)(linkedin\.com|facebook\.com|instagram\.com|x\.com|twitter\.com|youtube\.com|tiktok\.com|threads\.net|pinterest\.com)$/i;
  var TRUST = /(^|\.)(trustpilot\.com|productreview\.com\.au|g2\.com|capterra\.com|crunchbase\.com|wikipedia\.org|wikidata\.org|yelp\.com|github\.com|producthunt\.com|glassdoor\.com|bbb\.org|apps\.apple\.com|play\.google\.com|g\.page|goo\.gl|linkedin\.com|facebook\.com|youtube\.com)$/i;
  var AI_BOTS = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "anthropic-ai", "PerplexityBot", "Google-Extended", "CCBot"];
  var ANSWER_TYPES = ["HowTo", "QAPage", "Article", "BlogPosting", "NewsArticle", "Product", "Service", "Offer", "AggregateOffer", "Review", "AggregateRating", "LocalBusiness", "Person", "ProfilePage", "Event", "Course", "SoftwareApplication", "VideoObject", "Recipe", "JobPosting"];

  /* ---------- sitemap path summary ---------- */

  function summarizePaths(paths) {
    var prefixes = {}, key = {}, blogCount = 0;
    Object.keys(KEY).forEach(function (k) { key[k] = false; });
    paths.forEach(function (raw) {
      var p = normPath(raw);
      var seg = p.split("/").filter(Boolean);
      if (seg.length >= 2) prefixes["/" + seg[0]] = (prefixes["/" + seg[0]] || 0) + 1;
      Object.keys(KEY).forEach(function (k) { if (KEY[k].test(p)) key[k] = true; });
      if (KEY.blog.test(p) && seg.length >= 2) blogCount++;
    });
    var top = Object.keys(prefixes).map(function (k) { return [k, prefixes[k]]; })
      .sort(function (a, b) { return b[1] - a[1]; }).slice(0, 25);
    return { prefixes: top, key: key, blogCount: blogCount };
  }

  /* ---------- robots.txt ---------- */

  function parseRobots(text) {
    var groups = [], cur = null, lastUA = false, sitemaps = [];
    String(text || "").split(/\r?\n/).forEach(function (line) {
      line = line.replace(/#.*/, "").trim();
      var m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
      if (!m) return;
      var k = m[1].toLowerCase(), v = m[2].trim();
      if (k === "user-agent") {
        if (!cur || !lastUA) { cur = { agents: [], rules: [] }; groups.push(cur); }
        cur.agents.push(v.toLowerCase()); lastUA = true;
      } else {
        lastUA = false;
        if (k === "sitemap") sitemaps.push(v);
        else if (cur && (k === "disallow" || k === "allow")) cur.rules.push([k, v]);
      }
    });
    return { groups: groups, sitemaps: sitemaps };
  }
  function botBlocked(robots, bot) {
    bot = bot.toLowerCase();
    var own = robots.groups.filter(function (g) { return g.agents.indexOf(bot) >= 0; });
    var use = own.length ? own : robots.groups.filter(function (g) { return g.agents.indexOf("*") >= 0; });
    var blocked = false, allowRoot = false;
    use.forEach(function (g) {
      g.rules.forEach(function (r) {
        if (r[0] === "disallow" && (r[1] === "/" || r[1] === "/*")) blocked = true;
        if (r[0] === "allow" && (r[1] === "/" || r[1] === "/*")) allowRoot = true;
      });
    });
    return blocked && !allowRoot;
  }

  // Registered company names in running text, e.g. "Acme Holdings Pty Ltd".
  function legalEntities(text) {
    var out = [], m, re = /\b((?:[A-Z][A-Za-z0-9&'-]*\s){1,5}(?:Pty\.?\s?Ltd|Pvt\.?\s?Ltd|Ltd|Limited|Inc|LLC|LLP|GmbH|PLC|Corp|Corporation))\b/g;
    while ((m = re.exec(String(text || ""))) && out.length < 4) {
      var name = m[1].replace(/\s+/g, " ").trim();
      if (out.indexOf(name) < 0) out.push(name);
    }
    return out;
  }

  /* ---------- page extraction ---------- */

  function walkLd(node, acc, depth) {
    if (!node || depth > 12) return;
    if (Array.isArray(node)) { node.forEach(function (n) { walkLd(n, acc, depth + 1); }); return; }
    if (typeof node !== "object") return;
    var types = node["@type"] ? (Array.isArray(node["@type"]) ? node["@type"] : [node["@type"]]) : [];
    types.forEach(function (t) { if (typeof t === "string" && acc.types.indexOf(t) < 0) acc.types.push(t); });
    var isOrg = types.some(function (t) { return /Organization$|^Corporation$|Business$|^NGO$|^Brand$/.test(String(t)); });
    if (isOrg && !acc.org) {
      var sa = node.sameAs ? (Array.isArray(node.sameAs) ? node.sameAs : [node.sameAs]) : [];
      acc.org = {
        name: typeof node.name === "string" ? node.name : null,
        legalName: typeof node.legalName === "string" ? node.legalName : null,
        url: !!node.url, logo: !!node.logo, description: !!node.description,
        address: !!node.address, foundingDate: !!node.foundingDate,
        contact: !!(node.contactPoint || node.telephone || node.email),
        sameAs: sa.filter(function (x) { return typeof x === "string"; }).slice(0, 20)
      };
    }
    if (types.indexOf("FAQPage") >= 0) {
      var me = node.mainEntity; acc.faqCount += Array.isArray(me) ? me.length : me ? 1 : 0;
    }
    if (node.dateModified || node.datePublished) acc.hasDate = true;
    if (node.author) acc.hasAuthor = true;
    if (node.aggregateRating || node.review || types.indexOf("Review") >= 0 || types.indexOf("AggregateRating") >= 0) acc.hasRating = true;
    if (node.offers || node.priceRange || node.price || types.indexOf("Offer") >= 0 || types.indexOf("AggregateOffer") >= 0) acc.hasOffers = true;
    Object.keys(node).forEach(function (k) { if (k !== "@context" && typeof node[k] === "object") walkLd(node[k], acc, depth + 1); });
  }

  function extractPage(html, url, meta) {
    html = String(html || ""); meta = meta || {};
    var u; try { u = new URL(url); } catch (e) { u = null; }
    var host = u ? normHost(u.hostname) : "";

    // JSON-LD first, before scripts are stripped
    var ld = { types: [], org: null, faqCount: 0, hasDate: false, hasAuthor: false, hasRating: false, hasOffers: false, blocks: 0, errors: 0 };
    var ldRe = /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi, lm;
    while ((lm = ldRe.exec(html))) {
      ld.blocks++;
      try { walkLd(JSON.parse(lm[1].trim()), ld, 0); } catch (e) { ld.errors++; }
    }

    var extScripts = (html.match(/<script\b[^>]*\bsrc\s*=/gi) || []).length;
    var noScript = stripBlocks(html.replace(/<!--[\s\S]*?-->/g, " "), ["script", "style", "noscript", "svg", "template"]);
    var head = (html.match(/<head\b[\s\S]*?<\/head>/i) || [html.slice(0, 30000)])[0];
    var mainHtml = stripBlocks(noScript.replace(/<head\b[\s\S]*?<\/head>/i, " "), ["nav", "header", "footer"]);
    var fullText = textOf(noScript.replace(/<head\b[\s\S]*?<\/head>/i, " "));
    var mainText = textOf(mainHtml);
    if (wordCount(mainText) < 40) { mainHtml = noScript.replace(/<head\b[\s\S]*?<\/head>/i, " "); mainText = fullText; }

    // head tags
    var metas = {}, mt, metaRe = /<meta\b[^>]*>/gi;
    // Frameworks that stream metadata can emit <meta> and <title> outside <head>, so scan the whole document.
    while ((mt = metaRe.exec(html))) {
      var key = attr(mt[0], "name") || attr(mt[0], "property") || attr(mt[0], "http-equiv");
      var val = attr(mt[0], "content");
      if (key && val != null && metas[key.toLowerCase()] == null) metas[key.toLowerCase()] = val.trim();
    }
    var canonical = null, favicon = false, feed = false, lk, linkRe = /<link\b[^>]*>/gi;
    while ((lk = linkRe.exec(html))) {
      var rel = (attr(lk[0], "rel") || "").toLowerCase(), href = attr(lk[0], "href");
      if (rel === "canonical" && href && !canonical) canonical = href.trim();
      if (/\bicon\b/.test(rel) && href) favicon = true;
      if (rel === "alternate" && /rss|atom/i.test(attr(lk[0], "type") || "")) feed = true;
    }
    var titleM = head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || noScript.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    var title = titleM ? textOf(titleM[1]) : "";
    var htmlTag = (html.match(/<html\b[^>]*>/i) || [""])[0];

    // headings
    var h1 = [], h2 = [], h3 = 0, hm, hRe = /<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi, firstH1End = -1, heads = [];
    while ((hm = hRe.exec(noScript))) {
      var t = textOf(hm[2]); if (!t) continue;
      heads.push(t);
      if (hm[1] === "1") { h1.push(t.slice(0, 160)); if (firstH1End < 0) firstH1End = hRe.lastIndex; }
      else if (hm[1] === "2") { if (h2.length < 40) h2.push(t.slice(0, 160)); }
      else if (hm[1] === "3") h3++;
    }
    // question-style prompts: headings plus FAQ accordion labels
    var qTexts = heads.slice(), qm, qRe = /<(summary|dt|button)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi;
    while ((qm = qRe.exec(mainHtml))) { var qt = textOf(qm[2]); if (qt && qt.length < 200) qTexts.push(qt); }
    var questions = qTexts.filter(function (x) {
      return /\?\s*$/.test(x) || (wordCount(x) >= 4 && /^(how\s+(to|do|does|much|many|long|can|is|are|should|often)|what\s+(is|are|does|do|happens|if)|why\s|when\s+(is|are|do|does|should|can)|where\s+(is|are|do|can)|which\s|who\s+(is|are|can)|can\s+(i|you|we)|do\s+(i|you|we)|does\s|is\s+(it|there)|should\s+i)/i.test(x));
    }).length;
    var faqHeading = heads.some(function (x) { return /\bfaqs?\b|frequently asked|common questions/i.test(x); });

    // first answer after the H1
    var answerWords = null;
    if (firstH1End >= 0) {
      var rest = noScript.slice(firstH1End), nextH = rest.search(/<h[1-6]\b/i);
      var chunk = nextH >= 0 ? rest.slice(0, nextH) : rest.slice(0, 6000);
      var pm, pRe = /<p\b[^>]*>([\s\S]*?)<\/p\s*>/gi;
      while ((pm = pRe.exec(chunk))) { var w = wordCount(textOf(pm[1])); if (w >= 8) { answerWords = w; break; } }
      if (answerWords == null) { var cw = wordCount(textOf(chunk)); answerWords = cw >= 8 ? cw : 0; }
    }

    // body counts
    var imgs = noScript.match(/<img\b[^>]*>/gi) || [];
    var imgAlt = imgs.filter(function (i) { return /[\s"']alt\s*=/i.test(i); }).length;
    var tables = (mainHtml.match(/<table\b/gi) || []).length;
    var lists = (mainHtml.match(/<(ul|ol)\b/gi) || []).length;
    var ols = (mainHtml.match(/<ol\b/gi) || []).length;
    var stepHeads = heads.filter(function (x) { return /^step\s*\d|^\d+[.)]\s/i.test(x); }).length;

    // links
    var internal = {}, extHosts = {}, maps = false, am, aRe = /<a\b[^>]*>/gi;
    while ((am = aRe.exec(noScript))) {
      var h = attr(am[0], "href"); if (!h || /^(#|javascript:|mailto:|tel:)/i.test(h)) continue;
      var lu; try { lu = new URL(h, url); } catch (e) { continue; }
      if (!/^https?:$/.test(lu.protocol)) continue;
      var lh = normHost(lu.hostname);
      if (lh === host) internal[normPath(lu.pathname)] = 1;
      else { extHosts[lh] = 1; if (/google\.[a-z.]+$/.test(lh) && /^\/maps/.test(lu.pathname)) maps = true; }
    }

    // text signals
    var stats = (mainText.match(/(\d[\d,.]*\s?%|[$£€₹]\s?\d[\d,.]*|\b\d{1,3}(,\d{3})+\b|\b\d+(\.\d+)?\s?(million|billion|thousand)\b)/gi) || []).length;
    var timeTags = (noScript.match(/<time\b/gi) || []).length;
    var dateText = /\b(last\s+)?(updated|reviewed|published)\s*(on|:)?\s*\d|\b\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+20\d\d\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2},?\s+20\d\d\b|\b20\d\d-\d\d-\d\d\b/i.test(mainText);
    var byline = /rel\s*=\s*["']?author/i.test(noScript) || /\b(written|reviewed)\s+by\s+[A-Z]|\bBy\s+[A-Z][a-z]+\s+[A-Z][a-z]+/.test(mainText);
    var email = /mailto:/i.test(html) || /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(fullText);
    var phone = /href\s*=\s*["']?tel:/i.test(html);
    var cr = fullText.match(/(?:\u00a9|\(c\)|copyright)\s*(?:\u00a9\s*)?(?:(\d{4})\s*[-\u2013]\s*)?(\d{4})?\s*([^|\u00b7\u2022]{0,70})/i);
    var copyrightYear = cr && cr[2] ? +cr[2] : null;
    var copyrightHolder = cr && cr[3] ? cr[3].replace(/\b(all rights reserved|abn|acn|privacy|terms)\b[\s\S]*$/i, "").replace(/[.,\s]+$/, "").trim().slice(0, 60) : null;
    if (copyrightHolder && wordCount(copyrightHolder) > 7) copyrightHolder = null;
    var legalNames = legalEntities(fullText);

    var ogCount = ["og:title", "og:description", "og:image"].filter(function (k) { return metas[k]; }).length;
    var robotsMeta = (metas["robots"] || "") + " " + (metas["googlebot"] || "") + " " + (meta.xRobots || "");

    return {
      url: url, path: u ? normPath(u.pathname) : "/", isHome: !!meta.isHome,
      status: meta.status != null ? meta.status : 200, ttfbMs: meta.ttfbMs != null ? meta.ttfbMs : null,
      bytes: meta.bytes != null ? meta.bytes : html.length,
      cacheControl: meta.cacheControl || null, cdnCache: meta.cdnCache || null,
      encoding: meta.encoding || null, lastModified: !!meta.lastModified,
      title: title.slice(0, 200), desc: (metas["description"] || "").slice(0, 320), canonical: canonical,
      noindex: /noindex/i.test(robotsMeta), lang: attr(htmlTag, "lang"), viewport: !!metas["viewport"],
      ogCount: ogCount, siteName: metas["og:site_name"] || null,
      h1: h1.slice(0, 5), h2: h2, h3: h3, questions: questions, faqHeading: faqHeading, answerWords: answerWords,
      words: wordCount(mainText), tables: tables, lists: lists, ols: ols, stepHeads: stepHeads,
      imgs: imgs.length, imgAlt: imgAlt, extScripts: extScripts,
      internal: Object.keys(internal).slice(0, 200), extHosts: Object.keys(extHosts).slice(0, 60), maps: maps,
      ld: ld, stats: stats, timeTags: timeTags, dateText: dateText, byline: byline,
      email: email, phone: phone, copyrightYear: copyrightYear, copyrightHolder: copyrightHolder, legalNames: legalNames,
      favicon: favicon, feed: feed
    };
  }

  /* ---------- rubric ---------- */

  function tier(v, steps, lowerIsBetter) {
    if (v == null) return null;
    for (var i = 0; i < steps.length; i++) {
      if (lowerIsBetter ? v <= steps[i][0] : v >= steps[i][0]) return steps[i][1];
    }
    return steps[steps.length - 1][2] != null ? steps[steps.length - 1][2] : 0.1;
  }
  function sameSite(a, b) {
    try { var x = new URL(a), y = new URL(b); return normHost(x.hostname) === normHost(y.hostname) && normPath(x.pathname) === normPath(y.pathname); }
    catch (e) { return false; }
  }
  function brandKey(s) {
    return String(s || "").toLowerCase().replace(/\b(pty|ltd|limited|inc|llc|corp|corporation|gmbh|plc|co)\b\.?/g, "").replace(/[^a-z0-9]/g, "");
  }
  function titleBrand(pages) {
    var count = {};
    pages.forEach(function (p) {
      var seg = (p.title || "").split(/\s[|\-\u2013\u2014\u00b7:]\s/).map(function (s) { return s.trim(); }).filter(Boolean);
      if (seg.length < 2) return;
      [seg[0], seg[seg.length - 1]].forEach(function (s) { count[s] = (count[s] || 0) + 1; });
    });
    var best = null; Object.keys(count).forEach(function (k) { if (count[k] >= 2 && (!best || count[k] > count[best])) best = k; });
    return best;
  }
  var STOP = "the and for with your you our are from that this have has will can not all any how what why when where who get more best new one into about over out per its near find book learn".split(" ");
  function topicWords(s) {
    return (String(s || "").toLowerCase().match(/[a-z0-9]{4,}/g) || []).filter(function (w) { return STOP.indexOf(w) < 0; });
  }

  function popularityCheck(c) {
    var t = c.site.external && c.site.external.tranco;
    if (!t || !t.tested) return [null, "Needs the crawler; not measured here"];
    if (!t.rank) return [0.05, "Not in the Tranco top million"];
    return [t.rank <= 10000 ? 1 : t.rank <= 100000 ? 0.8 : t.rank <= 500000 ? 0.6 : 0.45, "Tranco rank " + t.rank.toLocaleString("en-US") + (t.date ? " on " + t.date : "")];
  }
  function ageCheck(c) {
    var w = c.site.external && c.site.external.wayback;
    if (!w || !w.tested) return [null, "Needs the crawler; not measured here"];
    if (!w.first) return [0.05, "No Internet Archive capture found"];
    var first = new Date(w.first.slice(0, 4) + "-" + w.first.slice(4, 6) + "-" + w.first.slice(6, 8));
    var years = ((c.site.fetchedAt ? new Date(c.site.fetchedAt) : new Date()) - first) / 31557600000;
    return [years >= 5 ? 1 : years >= 2 ? 0.7 : years >= 1 ? 0.4 : 0.2, "First captured " + first.toISOString().slice(0, 10) + ", " + years.toFixed(1) + " years ago"];
  }

  // Every check: id, pillar, category, weight (points out of 100 in its pillar), what it measures,
  // how it is scored, the fix, and run(ctx) -> [score 0..1 or null when not measurable, evidence].
  var CHECKS = [
    /* ===== SEO ===== */
    { id: "seo.https", p: "seo", cat: "Crawl and index", w: 2, title: "HTTPS with redirect from HTTP",
      how: "Full marks when the site loads on HTTPS and the HTTP address redirects to it.",
      fix: "Serve every page on HTTPS and 301 the HTTP address to it.",
      run: function (c) {
        if (!c.site.origin) return [null, "Not checked in single-page mode"];
        var https = /^https:/.test(c.site.origin), r = c.site.httpRedirect;
        if (!https) return [0, "Site is served over HTTP"];
        if (!r || !r.tested) return [0.7, "HTTPS in use; HTTP redirect not tested"];
        return [r.toHttps ? 1 : 0.5, r.toHttps ? "HTTP redirects to HTTPS" : "HTTP address does not redirect to HTTPS"];
      } },
    { id: "seo.robots", p: "seo", cat: "Crawl and index", w: 2, title: "robots.txt present and open",
      how: "Full marks for a reachable robots.txt that does not block the whole site. Missing file scores 0.3.",
      fix: "Publish /robots.txt that allows crawling and lists the sitemap.",
      run: function (c) {
        var r = c.site.robots; if (!r) return [null, "Not checked in single-page mode"];
        if (r.status !== 200) return [0.3, "robots.txt returned " + r.status];
        return botBlocked(c.robots, "googlebot") ? [0, "robots.txt disallows the whole site"] : [1, "robots.txt found; crawling allowed"];
      } },
    { id: "seo.sitemap", p: "seo", cat: "Crawl and index", w: 3, title: "XML sitemap found and declared",
      how: "0.7 for a sitemap with URLs, plus 0.3 when robots.txt points to it.",
      fix: "Generate /sitemap.xml with every indexable URL and add a Sitemap: line to robots.txt.",
      run: function (c) {
        var s = c.site.sitemap; if (!s) return [null, "Not checked in single-page mode"];
        if (!s.count) return [0, "No sitemap found"];
        return [0.7 + (s.declared ? 0.3 : 0), s.count + (s.truncated ? "+" : "") + " URLs" + (s.declared ? ", declared in robots.txt" : ", not declared in robots.txt")];
      } },
    { id: "seo.lastmod", p: "seo", cat: "Crawl and index", w: 1, title: "Sitemap carries lastmod dates",
      how: "Pass when sitemap entries include lastmod.", fix: "Add an accurate lastmod to every sitemap entry.",
      run: function (c) { var s = c.site.sitemap; if (!s || !s.count) return [null, "No sitemap to check"]; return [s.hasLastmod ? 1 : 0, s.hasLastmod ? "lastmod present" : "No lastmod in sitemap"]; } },
    { id: "seo.status", p: "seo", cat: "Crawl and index", w: 3, title: "Sampled pages return 200",
      how: "Share of sampled URLs that returned HTTP 200.", fix: "Fix or redirect broken URLs and remove them from the sitemap.",
      run: function (c) {
        if (!c.all.length) return [null, "No pages sampled"];
        var bad = c.all.filter(function (p) { return p.status !== 200; });
        return [1 - bad.length / c.all.length, bad.length ? bad.length + " of " + c.all.length + " failed, e.g. " + bad[0].path + " (" + bad[0].status + ")" : "All " + c.all.length + " sampled pages returned 200"];
      } },
    { id: "seo.canonical", p: "seo", cat: "Crawl and index", w: 4, title: "Self-referencing canonical on every page",
      how: "Share of pages whose canonical tag points to their own URL.",
      fix: "Add a self-referencing rel=canonical in the shared layout.",
      run: function (c) {
        var ok = c.pages.filter(function (p) { return p.canonical && sameSite(new URL(p.canonical, p.url).href, p.url); });
        var miss = c.pages.filter(function (p) { return !p.canonical; });
        return [ok.length / c.N, ok.length + " of " + c.N + " pages" + (miss.length ? "; missing on " + miss.slice(0, 3).map(function (p) { return p.path; }).join(", ") : "")];
      } },
    { id: "seo.noindex", p: "seo", cat: "Crawl and index", w: 2, title: "No accidental noindex",
      how: "Share of sampled pages that are indexable.", fix: "Remove noindex from pages that should rank.",
      run: function (c) { var n = c.pages.filter(function (p) { return p.noindex; }); return [1 - n.length / c.N, n.length ? "noindex on " + n.slice(0, 3).map(function (p) { return p.path; }).join(", ") : "No sampled page is noindexed"]; } },
    { id: "seo.dup", p: "seo", cat: "Crawl and index", w: 1, title: "Trailing-slash duplicates resolved",
      how: "Pass when the slash variant of an inner URL redirects or carries a canonical to the main URL.",
      fix: "301 one slash variant to the other.",
      run: function (c) {
        var d = c.site.slashDup; if (!d || !d.tested) return [null, "Not tested"];
        return [d.duplicate ? 0 : 1, d.duplicate ? d.path + " and its slash variant both return 200 with no canonical" : "Slash variant resolves to one URL"];
      } },

    { id: "seo.title", p: "seo", cat: "On-page", w: 5, title: "Title tags sized for search results",
      how: "Full marks per page for a 30 to 65 character title; 0.4 for a title outside that range; 0 when missing.",
      fix: "Write a 50 to 60 character title with the page's main search phrase first.",
      run: function (c) {
        var s = mean(c.pages, function (p) { var l = p.title.length; return !l ? 0 : l >= 30 && l <= 65 ? 1 : 0.4; });
        var lens = c.pages.map(function (p) { return p.title.length; });
        return [s, "Lengths " + Math.min.apply(null, lens) + " to " + Math.max.apply(null, lens) + " characters; " + c.pages.filter(function (p) { return p.title.length >= 30 && p.title.length <= 65; }).length + " of " + c.N + " in range"];
      } },
    { id: "seo.titleUnique", p: "seo", cat: "On-page", w: 1, title: "Titles are unique",
      how: "Distinct titles divided by pages sampled.", fix: "Give every page its own title.",
      run: function (c) { if (c.N < 2) return [null, "Needs more than one page"]; var set = {}; c.pages.forEach(function (p) { set[p.title] = 1; }); var n = Object.keys(set).length; return [n / c.N, n + " distinct titles across " + c.N + " pages"]; } },
    { id: "seo.desc", p: "seo", cat: "On-page", w: 3, title: "Meta descriptions present and sized",
      how: "Full marks per page for a 70 to 165 character description; half marks outside that range.",
      fix: "Write a 120 to 155 character description that answers the page's query.",
      run: function (c) {
        var s = mean(c.pages, function (p) { var l = p.desc.length; return !l ? 0 : l >= 70 && l <= 165 ? 1 : 0.5; });
        return [s, c.pages.filter(function (p) { return p.desc; }).length + " of " + c.N + " pages have one"];
      } },
    { id: "seo.h1", p: "seo", cat: "On-page", w: 3, title: "Exactly one H1 per page",
      how: "Share of pages with a single H1.", fix: "Use one H1 per page and demote the rest to H2.",
      run: function (c) {
        var bad = c.pages.filter(function (p) { return p.h1.length !== 1; });
        return [1 - bad.length / c.N, bad.length ? bad.slice(0, 3).map(function (p) { return p.path + " has " + p.h1.length; }).join("; ") : "One H1 on every sampled page"];
      } },
    { id: "seo.h1topic", p: "seo", cat: "On-page", w: 1, title: "H1 states the page topic",
      how: "Share of pages whose H1 shares a topic word with the title tag.",
      fix: "Put the search phrase in the H1; move slogans to a sub-heading.",
      run: function (c) {
        var ok = c.pages.filter(function (p) { var t = topicWords(p.title); return topicWords(p.h1[0]).some(function (w) { return t.indexOf(w) >= 0; }); });
        var miss = c.pages.filter(function (p) { return ok.indexOf(p) < 0; })[0];
        return [ok.length / c.N, ok.length + " of " + c.N + " pages" + (miss && miss.h1[0] ? "; e.g. " + miss.path + " H1 \u201c" + miss.h1[0].slice(0, 50) + "\u201d" : "")];
      } },
    { id: "seo.alt", p: "seo", cat: "On-page", w: 1, title: "Images have alt text",
      how: "Images with an alt attribute divided by all images.", fix: "Add descriptive alt text to content images.",
      run: function (c) {
        var t = c.pages.reduce(function (s, p) { return s + p.imgs; }, 0), a = c.pages.reduce(function (s, p) { return s + p.imgAlt; }, 0);
        return t ? [a / t, a + " of " + t + " images"] : [null, "No <img> tags found"];
      } },
    { id: "seo.lang", p: "seo", cat: "On-page", w: 1, title: "Language declared",
      how: "Pass when <html> has a lang attribute.", fix: "Set lang on <html>, with region where it matters (en-AU, en-GB).",
      run: function (c) { return [c.home.lang ? 1 : 0, c.home.lang ? "lang=\"" + c.home.lang + "\"" : "No lang attribute"]; } },
    { id: "seo.viewport", p: "seo", cat: "On-page", w: 1, title: "Mobile viewport set",
      how: "Pass when the viewport meta tag is present.", fix: "Add <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">.",
      run: function (c) { return [c.home.viewport ? 1 : 0, c.home.viewport ? "Viewport meta present" : "No viewport meta"]; } },

    { id: "seo.footprint", p: "seo", cat: "Content", w: 9, title: "Indexable footprint",
      how: "Sitemap URL count: 500 or more scores 1, 100 scores 0.8, 30 scores 0.55, 15 scores 0.3, fewer scores 0.1.",
      fix: "Publish pages for each product, service, location and question people search for.",
      run: function (c) {
        if (!c.site.sitemap && c.site.mode === "page") return [null, "Not checked in single-page mode"];
        var n = c.urlCount;
        return [tier(n, [[500, 1], [100, 0.8], [30, 0.55], [15, 0.3, 0.1]]), n + (c.site.sitemap && c.site.sitemap.truncated ? "+" : "") + " URLs " + (c.site.sitemap && c.site.sitemap.count ? "in the sitemap" : "found by following links")];
      } },
    { id: "seo.depth", p: "seo", cat: "Content", w: 5, title: "Pages have enough copy",
      how: "Median words per page: 600 scores 1, 300 scores 0.7, 150 scores 0.4.",
      fix: "Give thin pages a real answer: who it is for, price, steps, FAQs.",
      run: function (c) { var m = median(c.pages.map(function (p) { return p.words; })); return [tier(m, [[600, 1], [300, 0.7], [150, 0.4, 0.15]]), "Median " + Math.round(m) + " words per page"]; } },
    { id: "seo.templates", p: "seo", cat: "Content", w: 6, title: "Scalable page sets",
      how: "Pass when one URL folder holds 10 or more pages (locations, categories, products, posts). Half marks at 5.",
      fix: "Build a templated page set for the dimension people search by, such as suburb or category.",
      run: function (c) {
        if (!c.paths.prefixes.length && c.site.mode === "page") return [null, "Not checked in single-page mode"];
        var top = c.paths.prefixes[0];
        if (!top) return [0, "No folder holds more than one page"];
        return [top[1] >= 10 ? 1 : top[1] >= 5 ? 0.5 : 0, "Largest folder " + top[0] + "/ has " + top[1] + " pages"];
      } },
    { id: "seo.blog", p: "seo", cat: "Content", w: 4, title: "Editorial section with posts",
      how: "Pass with 3 or more posts under a blog, guides or resources folder. An empty section scores 0.3.",
      fix: "Publish guides that answer the questions buyers ask; hide the section until it has posts.",
      run: function (c) {
        if (c.site.mode === "page") return [null, "Not checked in single-page mode"];
        var n = c.paths.blogCount;
        return [n >= 3 ? 1 : c.paths.key.blog ? 0.3 : 0, n ? n + " posts found" : c.paths.key.blog ? "Section exists with no posts found" : "No blog or guides section"];
      } },

    { id: "seo.ttfb", p: "seo", cat: "Performance", w: 5, title: "Server response time",
      how: "Median time to first byte: 200 ms scores 1, 500 ms 0.75, 800 ms 0.5, 1200 ms 0.3. One test location.",
      fix: "Serve pages statically or from cache at the edge.",
      run: function (c) { var m = median(c.pages.map(function (p) { return p.ttfbMs; })); return m == null ? [null, "Not measured"] : [tier(m, [[200, 1], [500, 0.75], [800, 0.5], [1200, 0.3, 0.1]], true), "Median " + Math.round(m) + " ms"]; } },
    { id: "seo.cache", p: "seo", cat: "Performance", w: 2, title: "HTML is cacheable",
      how: "Share of pages served with a cacheable Cache-Control header or a CDN cache hit.",
      fix: "Send s-maxage with stale-while-revalidate on public pages instead of no-store.",
      run: function (c) {
        var known = c.pages.filter(function (p) { return p.cacheControl != null || p.cdnCache; });
        if (!known.length) return [null, "Headers not available"];
        var ok = known.filter(function (p) { return /hit|stale|revalidated/i.test(p.cdnCache || "") || (/(s-maxage|max-age)\s*=\s*[1-9]/i.test(p.cacheControl || "") && !/no-store|private/i.test(p.cacheControl || "")); });
        return [ok.length / known.length, ok.length + " of " + known.length + " pages; home sends \u201c" + String(c.home.cacheControl || "none").slice(0, 60) + "\u201d"];
      } },
    { id: "seo.weight", p: "seo", cat: "Performance", w: 2, title: "HTML weight",
      how: "Median HTML size: 100 KB scores 1, 200 KB 0.6, 400 KB 0.3.",
      fix: "Trim inlined data and unused markup from the HTML payload.",
      run: function (c) { var m = median(c.pages.map(function (p) { return p.bytes; })); return [tier(m, [[102400, 1], [204800, 0.6], [409600, 0.3, 0.1]], true), "Median " + kb(m)]; } },
    { id: "seo.scripts", p: "seo", cat: "Performance", w: 2, title: "Script count",
      how: "Median external scripts per page: 10 scores 1, 20 scores 0.6, 35 scores 0.3.",
      fix: "Remove unused scripts and defer third-party tags.",
      run: function (c) { var m = median(c.pages.map(function (p) { return p.extScripts; })); return [tier(m, [[10, 1], [20, 0.6], [35, 0.3, 0.1]], true), "Median " + m + " external scripts"]; } },
    { id: "seo.compress", p: "seo", cat: "Performance", w: 1, title: "Text compression",
      how: "Pass when HTML is served with Brotli or gzip.", fix: "Turn on Brotli or gzip at the server or CDN.",
      run: function (c) { if (c.home.encoding == null) return [null, "Header not available"]; return [/br|gzip|zstd/i.test(c.home.encoding) ? 1 : 0, "content-encoding: " + (c.home.encoding || "none")]; } },

    { id: "seo.jsonld", p: "seo", cat: "Structured data", w: 2, title: "JSON-LD on pages",
      how: "Share of pages carrying at least one JSON-LD block.", fix: "Add JSON-LD that describes each page type.",
      run: function (c) { var s = share(c.pages, function (p) { return p.ld.blocks > 0; }); return [s, Math.round(s * c.N) + " of " + c.N + " pages; types: " + (c.ldTypes.slice(0, 8).join(", ") || "none")]; } },
    { id: "seo.orgSchema", p: "seo", cat: "Structured data", w: 2, title: "Organization and WebSite schema on home",
      how: "0.7 for Organization (or LocalBusiness), 0.3 for WebSite.", fix: "Add Organization and WebSite JSON-LD to the home page.",
      run: function (c) { var o = !!c.home.ld.org, w = c.home.ld.types.indexOf("WebSite") >= 0; return [(o ? 0.7 : 0) + (w ? 0.3 : 0), (o ? "Organization found" : "No Organization") + "; " + (w ? "WebSite found" : "no WebSite")]; } },
    { id: "seo.breadcrumb", p: "seo", cat: "Structured data", w: 2, title: "Breadcrumb schema on inner pages",
      how: "Share of inner pages with BreadcrumbList.", fix: "Add BreadcrumbList JSON-LD to every inner page.",
      run: function (c) { if (!c.inner.length) return [null, "No inner pages sampled"]; var s = share(c.inner, function (p) { return p.ld.types.indexOf("BreadcrumbList") >= 0; }); return [s, Math.round(s * c.inner.length) + " of " + c.inner.length + " inner pages"]; } },
    { id: "seo.schemaValid", p: "seo", cat: "Structured data", w: 2, title: "JSON-LD parses cleanly",
      how: "Share of JSON-LD blocks that are valid JSON.", fix: "Fix the JSON syntax in the broken blocks.",
      run: function (c) { var b = c.pages.reduce(function (s, p) { return s + p.ld.blocks; }, 0), e = c.pages.reduce(function (s, p) { return s + p.ld.errors; }, 0); return b ? [1 - e / b, e ? e + " of " + b + " blocks fail to parse" : b + " blocks, all valid"] : [null, "No JSON-LD to validate"]; } },

    { id: "seo.keyPages", p: "seo", cat: "Trust and links", w: 3, title: "About, contact, privacy and terms pages",
      how: "A quarter of the marks for each page that exists.", fix: "Publish the missing pages and link them in the footer.",
      run: function (c) {
        var need = ["about", "contact", "privacy", "terms"], have = need.filter(function (k) { return c.paths.key[k]; });
        return [have.length / 4, have.length === 4 ? "All four found" : "Missing: " + need.filter(function (k) { return have.indexOf(k) < 0; }).join(", ")];
      } },
    { id: "seo.internal", p: "seo", cat: "Trust and links", w: 2, title: "Internal linking",
      how: "Median internal links per page: 20 scores 1, 10 scores 0.7, 5 scores 0.4.",
      fix: "Link related pages to each other from body copy and the footer.",
      run: function (c) { var m = median(c.pages.map(function (p) { return p.internal.length; })); return [tier(m, [[20, 1], [10, 0.7], [5, 0.4, 0.15]]), "Median " + m + " internal links per page"]; } },
    { id: "seo.contact", p: "seo", cat: "Trust and links", w: 1, title: "Contact details in the HTML",
      how: "Half marks each for an email address and a phone link.", fix: "Show a real email and phone number in the footer or contact page.",
      run: function (c) { var e = c.pages.some(function (p) { return p.email; }), t = c.pages.some(function (p) { return p.phone; }); return [(e ? 0.5 : 0) + (t ? 0.5 : 0), (e ? "Email found" : "No email") + "; " + (t ? "phone link found" : "no phone link")]; } },
    { id: "seo.og", p: "seo", cat: "Trust and links", w: 1, title: "Open Graph tags",
      how: "Average share of og:title, og:description and og:image present.", fix: "Add the three core Open Graph tags to the shared layout.",
      run: function (c) { var s = mean(c.pages, function (p) { return p.ogCount / 3; }); return [s, pct(s) + " of core tags present across pages"]; } },
    { id: "seo.favicon", p: "seo", cat: "Trust and links", w: 1, title: "Favicon resolves",
      how: "Pass when a favicon is linked or /favicon.ico returns 200.", fix: "Add a favicon and link it in <head>.",
      run: function (c) { var f = c.site.favicon; var linked = c.home.favicon; if (!f && !linked) return [c.site.mode === "page" ? 0 : 0, "No favicon link"]; return [linked || (f && f.status === 200) ? 1 : 0, linked ? "Favicon linked in <head>" : "/favicon.ico returned " + f.status]; } },
    { id: "seo.popularity", p: "seo", cat: "Authority", w: 9, title: "Domain popularity rank",
      how: "Tranco rank, a research list of the million most-visited domains: top 10,000 scores 1, top 100,000 0.8, top 500,000 0.6, top million 0.45, unranked 0.05. A proxy for authority, not a backlink count.",
      fix: "Earn links and mentions: directories, partners, press, and data pages others cite.",
      run: popularityCheck },
    { id: "seo.age", p: "seo", cat: "Authority", w: 5, title: "Domain history", noFix: true,
      how: "Years since the Internet Archive first captured the domain: 5 years scores 1, 2 years 0.7, 1 year 0.4, under a year 0.2, never captured 0.05.",
      fix: "Nothing to fix. A young domain needs stronger signals everywhere else.",
      run: ageCheck },

    /* ===== AEO ===== */
    { id: "aeo.questions", p: "aeo", cat: "Question-led content", w: 8, title: "Headings phrased as questions",
      how: "Share of pages with two or more question-style headings; half the pages earns full marks.",
      fix: "Rewrite H2s as the questions people ask, each followed by a short answer.",
      run: function (c) { var s = share(c.pages, function (p) { return p.questions >= 2; }); return [cap(s, 0.5), Math.round(s * c.N) + " of " + c.N + " pages"]; } },
    { id: "aeo.answer", p: "aeo", cat: "Question-led content", w: 8, title: "Short answer straight after the H1",
      how: "Per page: 1 when the first paragraph after the H1 has 20 to 80 words, 0.5 up to 150 words. 60% of pages earns full marks.",
      fix: "Open each page with a 40 to 60 word answer to the page's main question.",
      run: function (c) {
        var s = mean(c.pages, function (p) { var w = p.answerWords; return w == null ? 0 : w >= 20 && w <= 80 ? 1 : w > 80 && w <= 150 ? 0.5 : 0; });
        return [cap(s, 0.6), c.pages.filter(function (p) { return p.answerWords >= 20 && p.answerWords <= 80; }).length + " of " + c.N + " pages open with a 20 to 80 word answer"];
      } },
    { id: "aeo.faqBlock", p: "aeo", cat: "Question-led content", w: 6, title: "FAQ blocks on pages",
      how: "Share of pages with a FAQ section (FAQ heading, FAQ schema or four question headings); 30% earns full marks.",
      fix: "Add a 4 to 8 question FAQ block to each money page.",
      run: function (c) { var s = share(c.pages, function (p) { return p.faqHeading || p.ld.faqCount > 0 || p.questions >= 4; }); return [cap(s, 0.3), Math.round(s * c.N) + " of " + c.N + " pages"]; } },

    { id: "aeo.answerPages", p: "aeo", cat: "Question-led content", w: 12, title: "Answer pages published",
      how: "Guides, posts and help pages found (plus one for a FAQ page): 30 or more scores 1, 10 scores 0.7, 3 scores 0.4, 1 scores 0.2.",
      fix: "Publish one page per question buyers ask: price, process, requirements, comparisons.",
      run: function (c) {
        if (c.site.mode === "page") return [null, "Not checked in single-page mode"];
        var n = c.paths.blogCount + (c.paths.key.faq ? 1 : 0);
        return [n >= 30 ? 1 : n >= 10 ? 0.7 : n >= 3 ? 0.4 : n >= 1 ? 0.2 : 0, n + " answer pages found"];
      } },

    { id: "aeo.faqSchema", p: "aeo", cat: "Answer schema", w: 8, title: "FAQPage schema",
      how: "Share of pages with FAQPage JSON-LD; 30% earns full marks.",
      fix: "Mark up every visible FAQ block with FAQPage JSON-LD.",
      run: function (c) { var s = share(c.pages, function (p) { return p.ld.faqCount > 0; }); var q = c.pages.reduce(function (t, p) { return t + p.ld.faqCount; }, 0); return [cap(s, 0.3), Math.round(s * c.N) + " of " + c.N + " pages, " + q + " questions marked up"]; } },
    { id: "aeo.richTypes", p: "aeo", cat: "Answer schema", w: 7, title: "Answer-ready schema types",
      how: "Distinct types such as Article, Product, Service, HowTo, Review, LocalBusiness, Person: four or more scores 1, a quarter for each.",
      fix: "Add the schema type that matches each page: Service, Product, Article, HowTo, Review.",
      run: function (c) { var t = c.ldTypes.filter(function (x) { return ANSWER_TYPES.indexOf(x) >= 0; }); return [Math.min(1, t.length / 4), t.length ? t.join(", ") : "None found"]; } },
    { id: "aeo.offers", p: "aeo", cat: "Answer schema", w: 2, title: "Price or offer data in schema",
      how: "Pass when any page exposes offers, price or priceRange in JSON-LD.", fix: "Add Offer or AggregateOffer with price and currency.",
      run: function (c) { var s = c.pages.some(function (p) { return p.ld.hasOffers; }); return [s ? 1 : 0, s ? "Offer data found" : "No price data in schema"]; } },
    { id: "aeo.schemaDepth", p: "aeo", cat: "Answer schema", w: 3, title: "Schema depth per page",
      how: "Average schema types per page; three or more earns full marks.", fix: "Describe the page, its breadcrumb and its main entity in JSON-LD.",
      run: function (c) { var m = mean(c.pages, function (p) { return p.ld.types.length; }); return [cap(m, 3), "Average " + m.toFixed(1) + " types per page"]; } },

    { id: "aeo.tables", p: "aeo", cat: "Extractable formats", w: 6, title: "Tables for comparable facts",
      how: "Share of pages with an HTML table; 25% earns full marks.", fix: "Put prices, plans and comparisons in real <table> markup.",
      run: function (c) { var s = share(c.pages, function (p) { return p.tables > 0; }); return [cap(s, 0.25), Math.round(s * c.N) + " of " + c.N + " pages"]; } },
    { id: "aeo.lists", p: "aeo", cat: "Extractable formats", w: 4, title: "Lists in body copy",
      how: "Share of pages with two or more lists outside navigation; half the pages earns full marks.", fix: "Break features, requirements and steps into lists.",
      run: function (c) { var s = share(c.pages, function (p) { return p.lists >= 2; }); return [cap(s, 0.5), Math.round(s * c.N) + " of " + c.N + " pages"]; } },
    { id: "aeo.steps", p: "aeo", cat: "Extractable formats", w: 4, title: "Step-by-step content",
      how: "Share of pages with an ordered list, numbered step headings or HowTo schema; 20% earns full marks.", fix: "Write processes as numbered steps.",
      run: function (c) { var s = share(c.pages, function (p) { return p.ols > 0 || p.stepHeads >= 2 || p.ld.types.indexOf("HowTo") >= 0; }); return [cap(s, 0.2), Math.round(s * c.N) + " of " + c.N + " pages"]; } },
    { id: "aeo.chunks", p: "aeo", cat: "Extractable formats", w: 4, title: "Copy is chunked under headings",
      how: "Median words per H2 or H3: 250 or fewer scores 1, 500 scores 0.6.", fix: "Add a descriptive sub-heading every 150 to 250 words.",
      run: function (c) {
        var v = c.pages.filter(function (p) { return p.words >= 100; }).map(function (p) { return p.words / Math.max(1, p.h2.length + p.h3); });
        var m = median(v); return m == null ? [null, "Pages too short to judge"] : [tier(m, [[250, 1], [500, 0.6, 0.3]], true), "Median " + Math.round(m) + " words per sub-heading"];
      } },

    { id: "aeo.lastmod", p: "aeo", cat: "Freshness", w: 4, title: "Sitemap lastmod",
      how: "Pass when the sitemap carries lastmod dates.", fix: "Add lastmod so engines know what changed.",
      run: function (c) { var s = c.site.sitemap; if (!s || !s.count) return [c.site.mode === "page" ? null : 0, "No sitemap"]; return [s.hasLastmod ? 1 : 0, s.hasLastmod ? "lastmod present" : "No lastmod"]; } },
    { id: "aeo.dates", p: "aeo", cat: "Freshness", w: 6, title: "Dates visible on pages",
      how: "Share of pages with a <time> tag, a visible date or dateModified in schema; half the pages earns full marks.",
      fix: "Show a last-updated date on content pages and mirror it in schema.",
      run: function (c) { var s = share(c.pages, function (p) { return p.timeTags > 0 || p.dateText || p.ld.hasDate; }); return [cap(s, 0.5), Math.round(s * c.N) + " of " + c.N + " pages"]; } },
    { id: "aeo.validators", p: "aeo", cat: "Freshness", w: 2, title: "Last-Modified header",
      how: "Share of pages sending Last-Modified.", fix: "Send Last-Modified on HTML responses.",
      run: function (c) { if (c.home.cacheControl == null && !c.home.lastModified && c.site.mode === "page") return [null, "Headers not available"]; var s = share(c.pages, function (p) { return p.lastModified; }); return [s, Math.round(s * c.N) + " of " + c.N + " pages"]; } },
    { id: "aeo.copyright", p: "aeo", cat: "Freshness", w: 2, title: "Footer year is current",
      how: "Pass when the copyright year is this year or last.", fix: "Update the footer year, or generate it.",
      run: function (c) { var y = c.home.copyrightYear; if (!y) return [null, "No copyright year found"]; return [y >= c.year - 1 ? 1 : 0, "\u00a9 " + y]; } },

    { id: "aeo.ssr", p: "aeo", cat: "Snippet readiness", w: 8, title: "Content is in the raw HTML",
      how: "Share of pages with 150 or more words before any JavaScript runs.", fix: "Server-render the main copy of every page.",
      run: function (c) { var s = share(c.pages, function (p) { return p.words >= 150; }); var thin = c.pages.filter(function (p) { return p.words < 150; })[0]; return [s, Math.round(s * c.N) + " of " + c.N + " pages" + (thin ? "; " + thin.path + " has " + thin.words + " words" : "")]; } },
    { id: "aeo.desc", p: "aeo", cat: "Snippet readiness", w: 3, title: "Meta description on every page",
      how: "Share of pages with a meta description.", fix: "Write a description for each page.",
      run: function (c) { var s = share(c.pages, function (p) { return !!p.desc; }); return [s, Math.round(s * c.N) + " of " + c.N + " pages"]; } },
    { id: "aeo.titles", p: "aeo", cat: "Snippet readiness", w: 3, title: "Descriptive titles",
      how: "Share of pages whose title has four or more words.", fix: "Say what the page offers and for whom in the title.",
      run: function (c) { var s = share(c.pages, function (p) { return wordCount(p.title) >= 4; }); return [s, Math.round(s * c.N) + " of " + c.N + " pages"]; } },

    /* ===== GEO ===== */
    { id: "geo.bots", p: "geo", cat: "AI crawler access", w: 10, title: "AI crawlers are allowed",
      how: "Share of eight AI user agents not blocked in robots.txt: " + AI_BOTS.join(", ") + ".",
      fix: "Remove Disallow rules for the AI crawlers you want citing you.",
      run: function (c) {
        var r = c.site.robots; if (!r) return [null, "Not checked in single-page mode"];
        if (r.status !== 200) return [1, "No robots.txt, so nothing is blocked"];
        var blocked = AI_BOTS.filter(function (b) { return botBlocked(c.robots, b); });
        return [1 - blocked.length / AI_BOTS.length, blocked.length ? "Blocked: " + blocked.join(", ") : "None of the 8 AI crawlers is blocked"];
      } },
    { id: "geo.ssr", p: "geo", cat: "AI crawler access", w: 6, title: "Readable without JavaScript",
      how: "Share of pages with 150 or more words in the raw HTML. Most AI crawlers do not run scripts.",
      fix: "Server-render content; do not load it client-side only.",
      run: function (c) { var s = share(c.pages, function (p) { return p.words >= 150; }); return [s, Math.round(s * c.N) + " of " + c.N + " pages"]; } },

    { id: "geo.llms", p: "geo", cat: "Machine-readable files", w: 5, title: "llms.txt published",
      how: "Pass for a plain-text /llms.txt of 200 bytes or more. A stub scores 0.5.",
      fix: "Publish /llms.txt: who you are, what you offer, key facts and links.",
      run: function (c) { var l = c.site.llms; if (!l) return [null, "Not checked in single-page mode"]; if (l.status !== 200 || l.isHtml) return [0, "No /llms.txt"]; return [l.bytes >= 200 ? 1 : 0.5, kb(l.bytes) + ", " + (l.links || 0) + " links"]; } },
    { id: "geo.llmsDepth", p: "geo", cat: "Machine-readable files", w: 2, title: "llms.txt has structure",
      how: "Pass with two or more headings and five or more links.", fix: "Add sections and links to your key pages in llms.txt.",
      run: function (c) { var l = c.site.llms; if (!l) return [null, "Not checked in single-page mode"]; if (l.status !== 200 || l.isHtml) return [0, "No /llms.txt"]; var ok = (l.headings || 0) >= 2 && (l.links || 0) >= 5; return [ok ? 1 : 0.4, (l.headings || 0) + " headings, " + (l.links || 0) + " links"]; } },
    { id: "geo.llmsFull", p: "geo", cat: "Machine-readable files", w: 1, title: "Full-text file for models",
      how: "Pass when /llms-full.txt exists.", fix: "Publish /llms-full.txt with the full text of your key pages.",
      run: function (c) { var l = c.site.llmsFull; if (!l) return [null, "Not checked in single-page mode"]; var ok = l.status === 200 && !l.isHtml; return [ok ? 1 : 0, ok ? kb(l.bytes) : "Not found"]; } },
    { id: "geo.feed", p: "geo", cat: "Machine-readable files", w: 2, title: "RSS or Atom feed",
      how: "Pass when a page links a feed.", fix: "Expose an RSS feed for posts or updates.",
      run: function (c) { var s = c.pages.some(function (p) { return p.feed; }); return [s ? 1 : 0, s ? "Feed linked" : "No feed link"]; } },

    { id: "geo.org", p: "geo", cat: "Entity clarity", w: 5, title: "Organization schema basics",
      how: "A third each for name, url and logo on the home page Organization.", fix: "Add Organization JSON-LD with name, url and logo.",
      run: function (c) { var o = c.org; if (!o) return [0, "No Organization schema"]; var n = (o.name ? 1 : 0) + (o.url ? 1 : 0) + (o.logo ? 1 : 0); return [n / 3, "name " + (o.name ? "yes" : "no") + ", url " + (o.url ? "yes" : "no") + ", logo " + (o.logo ? "yes" : "no")]; } },
    { id: "geo.orgDepth", p: "geo", cat: "Entity clarity", w: 4, title: "Organization facts",
      how: "A fifth each for legalName, address, foundingDate, contact and description.", fix: "Add the legal name, address, founding date and contact point to the schema.",
      run: function (c) {
        var o = c.org; if (!o) return [0, "No Organization schema"];
        var f = { legalName: !!o.legalName, address: o.address, foundingDate: o.foundingDate, contact: o.contact, description: o.description };
        var miss = Object.keys(f).filter(function (k) { return !f[k]; });
        return [1 - miss.length / 5, miss.length ? "Missing: " + miss.join(", ") : "All five present"];
      } },
    { id: "geo.sameAs", p: "geo", cat: "Entity clarity", w: 5, title: "sameAs links to brand profiles",
      how: "Four or more sameAs URLs scores 1; a quarter for each.", fix: "List LinkedIn, Crunchbase, Wikidata and social profiles in sameAs.",
      run: function (c) { var n = c.org ? c.org.sameAs.length : 0; return [Math.min(1, n / 4), n + " sameAs links"]; } },
    { id: "geo.about", p: "geo", cat: "Entity clarity", w: 4, title: "About page with substance",
      how: "Half for an About page that exists, full marks when it has 250 or more words.", fix: "Write an About page with who runs the company, where, and since when.",
      run: function (c) {
        var a = c.pages.filter(function (p) { return KEY.about.test(p.path); })[0];
        if (a) return [a.words >= 250 ? 1 : 0.5, a.path + " has " + a.words + " words"];
        return c.paths.key.about ? [0.5, "About page exists; not sampled"] : [0, "No About page found"];
      } },
    { id: "geo.name", p: "geo", cat: "Entity clarity", w: 4, title: "One brand name everywhere",
      how: "Brand names in og:site_name, Organization schema and title tags must agree: one name scores 1, two 0.4, three or more 0.1. The score is then multiplied by 0.3 when pages, schema and llms.txt name two different registered companies.",
      fix: "Use one brand and one legal name across schema, titles, footer and llms.txt.",
      run: function (c) {
        var src = [];
        if (c.home.siteName) src.push(c.home.siteName);
        if (c.org && c.org.name) src.push(c.org.name);
        var tb = titleBrand(c.pages); if (tb) src.push(tb);
        var legal = [];
        if (c.org && c.org.legalName) legal.push(c.org.legalName);
        c.pages.forEach(function (p) { (p.legalNames || []).forEach(function (n) { legal.push(n); }); });
        ((c.site.llms && c.site.llms.legalNames) || []).forEach(function (n) { legal.push(n); });
        if (src.length + legal.length < 2) return [null, "Fewer than two name sources found"];
        function cluster(names) {
          var cl = [];
          names.forEach(function (name) {
            var k = brandKey(name); if (!k) return;
            var hit = cl.filter(function (x) { return x.keys.some(function (y) { return y.indexOf(k) >= 0 || k.indexOf(y) >= 0; }); })[0];
            if (hit) hit.keys.push(k); else cl.push({ keys: [k], name: name });
          });
          return cl;
        }
        var brands = cluster(src), companies = cluster(legal);
        var base = brands.length <= 1 ? 1 : brands.length === 2 ? 0.4 : 0.1;
        var ev = brands.length <= 1 ? "Brand \u201c" + (src[0] || legal[0]) + "\u201d used consistently" : "Brand names differ: " + brands.map(function (b) { return "\u201c" + b.name + "\u201d"; }).join(" vs ");
        if (companies.length >= 2) return [base * 0.3, ev + "; two registered companies named: " + companies.slice(0, 3).map(function (b) { return "\u201c" + b.name + "\u201d"; }).join(" vs ")];
        return [base, ev + (companies.length ? "; company \u201c" + companies[0].name + "\u201d" : "")];
      } },

    { id: "geo.stats", p: "geo", cat: "Citable content", w: 6, title: "Specific numbers in copy",
      how: "Share of pages with three or more figures (percentages, prices, counts); half the pages earns full marks.",
      fix: "State prices, counts and results as numbers with a date and source.",
      run: function (c) { var s = share(c.pages, function (p) { return p.stats >= 3; }); return [cap(s, 0.5), Math.round(s * c.N) + " of " + c.N + " pages"]; } },
    { id: "geo.authors", p: "geo", cat: "Citable content", w: 4, title: "Named authors",
      how: "Share of pages with a byline or author in schema; 30% earns full marks.", fix: "Add a named author with credentials to guides and posts.",
      run: function (c) { var s = share(c.pages, function (p) { return p.byline || p.ld.hasAuthor; }); return [cap(s, 0.3), Math.round(s * c.N) + " of " + c.N + " pages"]; } },
    { id: "geo.sources", p: "geo", cat: "Citable content", w: 4, title: "Outbound citations",
      how: "Share of pages linking to an outside source that is not a social network; 30% earns full marks.", fix: "Link claims to the primary source: regulator, study, dataset.",
      run: function (c) { var s = share(c.pages, function (p) { return p.extHosts.some(function (h) { return !SOCIAL.test(h) && !/google|apple\.com|gstatic|cloudflare/.test(h); }); }); return [cap(s, 0.3), Math.round(s * c.N) + " of " + c.N + " pages"]; } },
    { id: "geo.compare", p: "geo", cat: "Citable content", w: 4, title: "Comparison content",
      how: "Pass when a comparison, versus or alternatives page exists.", fix: "Publish an honest comparison with your main alternatives.",
      run: function (c) { if (c.site.mode === "page") return [null, "Not checked in single-page mode"]; return [c.paths.key.compare ? 1 : 0, c.paths.key.compare ? "Comparison page found" : "No comparison page"]; } },
    { id: "geo.research", p: "geo", cat: "Citable content", w: 4, title: "Original data or research",
      how: "Pass when a research, report or statistics page exists.", fix: "Publish one data page others can cite, such as prices by area.",
      run: function (c) { if (c.site.mode === "page") return [null, "Not checked in single-page mode"]; return [c.paths.key.research ? 1 : 0, c.paths.key.research ? "Research or data page found" : "No research or data page"]; } },

    { id: "geo.reviews", p: "geo", cat: "On-site trust", w: 4, title: "Review or rating schema",
      how: "Pass when any page carries Review or AggregateRating.", fix: "Publish real reviews with dates and mark them up.",
      run: function (c) { var s = c.pages.some(function (p) { return p.ld.hasRating; }); return [s ? 1 : 0, s ? "Rating markup found" : "No review markup"]; } },
    { id: "geo.profiles", p: "geo", cat: "On-site trust", w: 4, title: "Links to third-party profiles",
      how: "Distinct outside profiles linked or in sameAs (LinkedIn, Trustpilot, Google Business, Crunchbase, Wikipedia, app stores): four scores 1, a quarter each.",
      fix: "Create and link the profiles where others can verify you.",
      run: function (c) {
        var hosts = c.extHosts.slice();
        if (c.org) c.org.sameAs.forEach(function (u) { try { hosts.push(normHost(new URL(u).hostname)); } catch (e) {} });
        var set = {}; hosts.forEach(function (h) { if (TRUST.test(h)) set[h.split(".").slice(-2).join(".")] = 1; });
        if (c.pages.some(function (p) { return p.maps; })) set["google maps"] = 1;
        var n = Object.keys(set).length; return [Math.min(1, n / 4), n ? Object.keys(set).join(", ") : "None linked"];
      } },
    { id: "geo.press", p: "geo", cat: "On-site trust", w: 2, title: "Press or media page",
      how: "Pass when a press, media or newsroom page exists.", fix: "Publish a press page with facts, logos and a contact.",
      run: function (c) { if (c.site.mode === "page") return [null, "Not checked in single-page mode"]; return [c.paths.key.press ? 1 : 0, c.paths.key.press ? "Press page found" : "No press page"]; } },
    { id: "geo.policies", p: "geo", cat: "On-site trust", w: 1, title: "Privacy and terms published",
      how: "Half each for privacy and terms pages.", fix: "Publish both and link them in the footer.",
      run: function (c) { var a = c.paths.key.privacy, b = c.paths.key.terms; return [(a ? 0.5 : 0) + (b ? 0.5 : 0), (a ? "Privacy found" : "No privacy page") + "; " + (b ? "terms found" : "no terms page")]; } },
    { id: "geo.contact", p: "geo", cat: "On-site trust", w: 1, title: "A way to reach the company",
      how: "Pass with a contact page, an email or a phone link.", fix: "Add a contact page with a monitored address.",
      run: function (c) { var s = c.paths.key.contact || c.pages.some(function (p) { return p.email || p.phone; }); return [s ? 1 : 0, s ? "Contact route found" : "No contact route found"]; } },

    { id: "geo.wikidata", p: "geo", cat: "Off-site presence", w: 6, title: "Wikidata entity for the site",
      how: "Pass when a Wikidata item lists this domain as its official website.",
      fix: "Once independent sources cover the company, create a Wikidata item with the official website, founding date and identifiers.",
      run: function (c) {
        var w = c.site.external && c.site.external.wikidata;
        if (!w || !w.tested) return [null, "Needs the crawler; not measured here"];
        return [w.found ? 1 : 0, w.found ? "Item found: " + (w.label || w.id) : "No Wikidata item lists this domain as official website"];
      } },
    { id: "geo.popularity", p: "geo", cat: "Off-site presence", w: 8, title: "Domain popularity rank",
      how: "Same Tranco tiers as the SEO check. Models learn more about, and retrieve more often, the domains people already visit.",
      fix: "Build demand and mentions outside the site: press, partners, communities, reviews.",
      run: popularityCheck },
    { id: "geo.age", p: "geo", cat: "Off-site presence", w: 4, title: "Domain history", noFix: true,
      how: "Same Internet Archive tiers as the SEO check. A domain with no history is unlikely to be in model training data.",
      fix: "Nothing to fix. Compensate with crawlable facts and outside mentions.",
      run: ageCheck }
  ];

  var NOT_MEASURED = [
    ["Backlinks and referring domains", "Needs a link index such as Ahrefs or Search Console links. The Tranco rank stands in as a rough proxy."],
    ["Core Web Vitals field data", "Needs CrUX or PageSpeed Insights; the grader only times the server response."],
    ["Rankings, impressions and clicks", "Needs Search Console access."],
    ["Mentions on other sites", "Needs a brand search across press, directories, forums and review sites."],
    ["Whether AI engines cite the site", "Needs a fixed set of prompts run on ChatGPT, Perplexity, Gemini and Claude."],
    ["Review volume off-site", "Needs Google Business Profile, Trustpilot or a local equivalent."],
    ["Whether on-site claims are true and consistent", "Needs a human read: counts, prices, legal entity, testimonials."]
  ];

  function letter(score) {
    if (score == null) return "n/a";
    return score >= 85 ? "A" : score >= 75 ? "B+" : score >= 65 ? "B" : score >= 57 ? "C+" : score >= 50 ? "C" : score >= 45 ? "D+" : score >= 35 ? "D" : "F";
  }

  function grade(site) {
    site = site || {};
    var all = (site.pages || []).filter(Boolean);
    var pages = all.filter(function (p) { return p.status === 200; });
    if (!pages.length) return { error: "No page could be read. The site may block automated requests.", version: VERSION };
    var home = pages.filter(function (p) { return p.isHome; })[0] || pages[0];
    var inner = pages.filter(function (p) { return p !== home; });
    var linkSet = {}; pages.forEach(function (p) { p.internal.forEach(function (x) { linkSet[x] = 1; }); linkSet[p.path] = 1; });
    var linkPaths = Object.keys(linkSet);
    var paths = summarizePaths(linkPaths);
    var sm = site.sitemap;
    if (sm && sm.count) {
      // sitemap is the better source for folder sizes; key pages may come from either
      var merged = { prefixes: sm.prefixes && sm.prefixes.length ? sm.prefixes : paths.prefixes, key: {}, blogCount: Math.max(sm.blogCount || 0, paths.blogCount) };
      Object.keys(KEY).forEach(function (k) { merged.key[k] = !!((sm.key && sm.key[k]) || paths.key[k]); });
      paths = merged;
    }
    var ext = {}; pages.forEach(function (p) { p.extHosts.forEach(function (h) { ext[h] = 1; }); });
    var types = {}; pages.forEach(function (p) { p.ld.types.forEach(function (t) { types[t] = 1; }); });
    var org = home.ld.org || (pages.filter(function (p) { return p.ld.org; })[0] || { ld: {} }).ld.org || null;
    var ctx = {
      site: site, all: all, pages: pages, N: pages.length, home: home, inner: inner, paths: paths,
      urlCount: sm && sm.count ? sm.count : linkPaths.length, extHosts: Object.keys(ext), ldTypes: Object.keys(types),
      org: org, robots: parseRobots(site.robots && site.robots.status === 200 ? site.robots.text : ""),
      year: site.fetchedAt ? new Date(site.fetchedAt).getFullYear() : new Date().getFullYear()
    };

    var pillars = {};
    ["seo", "aeo", "geo"].forEach(function (p) { pillars[p] = { score: null, measured: 0, cats: [], checks: [] }; });
    CHECKS.forEach(function (ch) {
      var r; try { r = ch.run(ctx); } catch (e) { r = [null, "Could not evaluate (" + e.message + ")"]; }
      var s = r[0] == null || isNaN(r[0]) ? null : Math.max(0, Math.min(1, r[0]));
      pillars[ch.p].checks.push({
        id: ch.id, cat: ch.cat, title: ch.title, w: ch.w, score: s, evidence: r[1], how: ch.how, fix: ch.fix,
        status: s == null ? "na" : s >= 0.8 ? "pass" : s >= 0.4 ? "partial" : "fail",
        earned: s == null ? null : +(ch.w * s).toFixed(2), noFix: !!ch.noFix
      });
    });
    Object.keys(pillars).forEach(function (p) {
      var P = pillars[p], got = 0, max = 0, cats = {}, order = [];
      P.checks.forEach(function (c) {
        if (!cats[c.cat]) { cats[c.cat] = { name: c.cat, got: 0, max: 0, total: 0 }; order.push(c.cat); }
        cats[c.cat].total += c.w;
        if (c.score != null) { got += c.earned; max += c.w; cats[c.cat].got += c.earned; cats[c.cat].max += c.w; }
      });
      P.measured = max;
      P.score = max ? Math.round(100 * got / max) : null;
      P.grade = letter(P.score);
      P.cats = order.map(function (k) { var c = cats[k]; c.score = c.max ? Math.round(100 * c.got / c.max) : null; return c; });
    });
    var parts = ["seo", "aeo", "geo"].filter(function (p) { return pillars[p].score != null; });
    var wsum = parts.reduce(function (s, p) { return s + WEIGHTS[p]; }, 0);
    var combined = wsum ? Math.round(parts.reduce(function (s, p) { return s + pillars[p].score * WEIGHTS[p]; }, 0) / wsum) : null;

    var fixes = [];
    Object.keys(pillars).forEach(function (p) {
      pillars[p].checks.forEach(function (c) {
        if (c.score == null || c.score >= 0.8 || c.noFix) return;
        var lost = c.w * (1 - c.score);
        fixes.push({ id: c.id, pillar: p, title: c.title, fix: c.fix, evidence: c.evidence, lost: +lost.toFixed(1), impact: +(lost * WEIGHTS[p]).toFixed(2) });
      });
    });
    fixes.sort(function (a, b) { return b.impact - a.impact; });

    return {
      version: VERSION, host: site.host || null, url: site.url || home.url, fetchedAt: site.fetchedAt || null,
      mode: site.mode || "site", pagesRead: pages.length, urlCount: ctx.urlCount,
      combined: combined, grade: letter(combined), pillars: pillars, fixes: fixes,
      coverage: Math.round((pillars.seo.measured + pillars.aeo.measured + pillars.geo.measured) / 3),
      notMeasured: NOT_MEASURED
    };
  }

  function rubric() {
    return CHECKS.map(function (c) { return { id: c.id, pillar: c.p, cat: c.cat, w: c.w, title: c.title, how: c.how, fix: c.fix }; });
  }

  return {
    VERSION: VERSION, WEIGHTS: WEIGHTS, AI_BOTS: AI_BOTS, KEY: KEY,
    extractPage: extractPage, grade: grade, rubric: rubric, letter: letter,
    summarizePaths: summarizePaths, parseRobots: parseRobots, legalEntities: legalEntities, normPath: normPath, normHost: normHost
  };
});
