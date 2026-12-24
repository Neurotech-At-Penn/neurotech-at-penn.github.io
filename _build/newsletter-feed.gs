/* =========================================================================
   Neurotech@Penn: puts new issues of the newsletter on the website by itself
   -------------------------------------------------------------------------
   This is a Google Apps Script. It runs in the club's Google account, looks
   for newsletters that were sent to the Google Group, and hands them to the
   website as plain text. It can read mail but not send, change or delete it,
   and it only ever answers with mail that was sent to the group by one of the
   SENDERS below.

   Set it up once (README.md has the same steps):
     1. Sign in to the Google account that sends or receives the newsletter.
        Use the club's account, not a personal one.
     2. script.google.com, New project. Paste this file over the sample code.
     3. Project Settings (the gear): tick "Show appsscript.json". Open that
        file in the editor and paste the text at the very bottom of this file.
     4. Fill in SENDERS below. Save. Run the function "test" once and allow
        the access it asks for. The log lists the issues it found.
     5. Deploy, New deployment, Web app, access "Anyone". Copy the address
        and paste it into assets/js/content.js as newsletterFeed.
   After a change: Deploy, Manage deployments, Edit, New version. That keeps
   the address.
   ========================================================================= */

const SETTINGS = {
  SENDERS: [],                                    // who writes the newsletter: ["club@gmail.com", "editor@example.edu"]
  GROUP: "neurotech_at_penn@googlegroups.com",
  AFTER: "2026/11/19",                            // everything up to this day is already on the website; move it forward once a year
  REMEMBER_MINUTES: 30                            // how long an answer is reused before the mail is read again
};

/* The website calls this. */
function doGet() {
  const cache = CacheService.getScriptCache();
  let json = cache.get("issues");
  if (!json) {
    json = JSON.stringify({ issues: collect() });
    if (json.length < 90000) cache.put("issues", json, SETTINGS.REMEMBER_MINUTES * 60);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

/* Run this one by hand to see whether it works. */
function test() {
  const issues = collect();
  console.log(issues.length + " issue(s) found");
  issues.forEach((i) => console.log(i.date + "  " + i.title + "  (" + i.body.length + " characters)"));
}

function collect() {
  if (!SETTINGS.SENDERS.length) throw new Error("Fill in SENDERS at the top of the script first.");
  const senders = SETTINGS.SENDERS.map((s) => s.toLowerCase());
  const query = "{list:" + SETTINGS.GROUP.replace("@", ".") + " to:" + SETTINGS.GROUP + "} after:" + SETTINGS.AFTER;
  const found = Gmail.Users.Messages.list("me", { q: query, maxResults: 60 }).messages || [];
  const issues = {};
  found.forEach((m) => {
    const mail = Gmail.Users.Messages.get("me", m.id, { format: "full" });
    const head = (name) => ((mail.payload.headers || []).find((h) => h.name.toLowerCase() === name) || {}).value || "";
    const from = (head("from").match(/<([^>]+)>/) || [0, head("from")])[1].trim().toLowerCase();
    if (senders.indexOf(from) < 0 || /^(re|fwd?|aw):/i.test(head("subject")) || /\[private\]/i.test(head("subject"))) return;
    const html = findHtml(mail.payload);
    if (!html) return;
    const date = Utilities.formatDate(new Date(Number(mail.internalDate)), "America/New_York", "yyyy-MM-dd");
    const issue = convertNewsletter(html, head("subject"), date);
    if (issues[issue.id] && issues[issue.id].date !== date) issue.id = date;   // two issues with the same number happen
    if (issue.body) issues[issue.id] = issue;                                  // a second copy of the same mail replaces the first
  });
  return Object.keys(issues).map((k) => issues[k]).sort((a, b) => (a.date < b.date ? 1 : -1));
}

function findHtml(part) {
  if (part.mimeType === "text/html" && part.body && part.body.data) {
    const d = part.body.data;
    return Utilities.newBlob(typeof d === "string" ? Utilities.base64DecodeWebSafe(d) : d).getDataAsString("UTF-8");
  }
  for (const p of part.parts || []) { const h = findHtml(p); if (h) return h; }
  return "";
}

/* -------------------------------------------------------------------------
   From here on nothing needs Google: this part turns the HTML of an email
   into { id, date, issue, title, body }. The body is simple Markdown:
   "## heading", "- list", "**bold**", "[text](address)", "![text](picture)".
   ------------------------------------------------------------------------- */
function convertNewsletter(html, subject, date) {
  const blocks = dropRepeats(readBlocks(html));
  const plain = (b) => b.runs.map((r) => r.t).join("").trim();

  // "Spring 2026 Issue #7" comes from the subject, or else from the first lines of the mail
  const name = /(Spring|Summer|Fall|Winter)\s+(20\d\d)\s+(?:Final\s+)?Issue\s*#?\s*(\d+)/i;
  const label = subject.match(name) || blocks.map((b) => (b.runs ? plain(b).match(new RegExp("^" + name.source, "i")) : null)).find(Boolean);
  const id = label ? [label[1], label[2], label[3]].join("-").toLowerCase() : date;
  const issue = label ? label[1] + " " + label[2] + ", issue " + label[3] : "";
  const title = subject.replace(/^\s*\[[^\]]*\]\s*/, "")
    .replace(/^\s*(penn neurotech society\s+)?(newsletter\s*)?((spring|summer|fall|winter)(\s+20\d\d)?(\s+final)?(\s+issue)?\s*#?\s*\d*)?\s*[:–-]\s*/i, "").replace(/\s+/g, " ").trim();

  // leave out the masthead, the table of contents and the small print at the end
  const masthead = /^(neurotech\s*@\s*penn|neurotech weekly|(spring|summer|fall|winter) 20\d\d( final)? issue.*|\w{3} \d{1,2}, 20\d\d)$/i;
  const smallPrint = /^(to unsubscribe from this group|view this message in a browser|you received this message because|university of pennsylvania\s*·|reach us at)/i;
  const discord = /^(discord\s*[➔➜→]?|please join our discord channel.*)$/i;   // these invites run out, and the website has its own link
  let out = [], contents = false, started = false;
  for (const b of blocks) {
    const text = b.runs ? plain(b) : "";
    if (b.runs && smallPrint.test(text)) { if (started) break; continue; }
    if (b.runs && (masthead.test(text) || discord.test(text))) continue;
    if (b.runs && /^(contents|in this issue)$/i.test(text)) { contents = true; continue; }
    if (contents) { if (b.kind === "li") continue; contents = false; }
    if (!started && !b.runs) continue;         // the crest, and the news photo next to the contents, which isn't ours
    started = true; out.push(b);
  }

  let body = "", list = false, least = 1;
  out.forEach((b, k) => {
    const isLi = b.kind === "li"; let line;
    if (isLi && !list) { least = 9; for (let j = k; j < out.length && out[j].kind === "li"; j++) least = Math.min(least, out[j].level); }
    if (!b.runs) line = picture(b);
    else if (isLi) line = inline(b.runs);
    else {
      const text = plain(b), linked = b.runs.some((r) => r.h), bold = b.runs.every((r) => r.b || !r.t.trim());
      const heading = bold && !linked && text.length < 110 && (b.size >= 18 || /news of the week|journal club$/i.test(text));
      line = heading ? "## " + text : inline(b.runs);
      if (!heading && bold && !linked && line) line = "**" + line + "**";
    }
    if (!line || !line.replace(/[-\s#*]/g, "")) return;
    if (isLi) line = "  ".repeat(b.level - least) + "- " + line;
    body += (body ? (isLi && list ? "\n" : "\n\n") : "") + line; list = isLi;
  });
  return { id: id, date: date, issue: issue, title: name.test(title) || /^(penn neurotech society )?newsletter\b[\w\s#]{0,24}$/i.test(title) ? "" : title, body: body };
}

function picture(b) {
  if (!/^https:\/\//.test(b.src) || /\.gif($|\?)/i.test(b.src) || (b.w && b.w < 140) || (b.h && b.h < 60)) return "";
  return "![" + b.alt.replace(/[\[\]\n]/g, " ").trim() + "](" + b.src + ")";
}

/* Bold and links of one paragraph. Meeting rooms never make it to the website. */
function inline(runs) {
  const parts = [];
  runs.forEach((r) => {
    let href = cleanLink(r.h), text = r.t.replace(MEETING, "");
    // mail programs turn "g.tec" and "disorders.This" into links; undo that
    if (href && isDomainByAccident(text, href)) { href = ""; text = text.replace(/^(\s*[a-z]+\.)([A-Z][a-z]+\s*)$/, "$1 $2"); }
    if (href && /^\s*https?:\/\/\S+\s*$/.test(text)) text = href.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
    const last = parts[parts.length - 1];
    if (last && last.h === href && (last.b === r.b || !text.trim())) last.t += text; else parts.push({ t: text, b: r.b, h: href });
  });
  const allBold = parts.every((p) => p.b || !p.t.trim());
  const line = parts.map((p) => {
    const m = p.t.replace(/[\[\]]/g, (c) => (c === "[" ? "(" : ")")).match(/^(\s*)([\s\S]*?)(\s*)$/);
    if (!m[2]) return m[1] + m[3];
    let s = m[2].replace(/\s*[➔➜→]$/, ""); if (p.b && !allBold) s = "**" + s + "**"; if (p.h) s = "[" + s + "](" + p.h + ")";
    return m[1] + s + m[3];
  }).join("");
  return line.replace(/\*\*\s*\*\*/g, " ")
    .replace(/([a-z*):,;])(\[)/g, "$1 $2").replace(/([a-z]):([A-Z])/g, "$1: $2").replace(/(\d)(January|February|March|April|May|June|July|August|September|October|November|December)\b/g, "$1 $2")
    .replace(/\s+/g, " ").trim().replace(/^([-#])/, "\\$1")
    .replace(/^[*\s]*(zoom|google meet|teams|webex|(zoom |meeting )?link)[*\s:]*$/i, "");
}

const MEETING = /https?:\/\/([\w-]+\.)*(zoom\.us|zoom\.com|teams\.microsoft\.com|teams\.live\.com|meet\.google\.com|webex\.com)\S*/gi;

function isDomainByAccident(text, href) {
  const t = text.trim().toLowerCase(), host = href.replace(/^https?:\/\//, "").replace(/\/$/, "").toLowerCase();
  return t === host && !/\.(com|org|edu|gov|net|io|ai|co|uk|ch|de|eu|app|dev|bio|health|ca|info)$/.test(host);
}

function cleanLink(href) {
  let h = (href || "").trim();
  const wrapped = h.match(/^https?:\/\/(?:www\.)?google\.com\/url\?(?:.*&)?(?:q|url)=([^&]+)/); if (wrapped) h = decodeURIComponent(wrapped[1]);
  if (!/^https?:\/\//.test(h) || h.search(MEETING) === 0) return "";
  if (/^https?:\/\/groups\.google\.com\/.*(unsubscribe|optout|msgid)/i.test(h)) return "";
  h = h.replace(/([?&])(utm_\w+|fbclid|mc_\w+)=[^&#]*/g, "$1").replace(/\?&+/, "?").replace(/&&+/g, "&").replace(/[?&]+(?=#|$)/, "");
  h = h.replace(/^https?:\/\/doi-org\.proxy\.library\.upenn\.edu/, "https://doi.org");
  return h.replace(/[()\s]/g, (c) => "%" + c.charCodeAt(0).toString(16));
}

/* Reads the HTML tag by tag and returns paragraphs, list items, buttons and pictures. */
function readBlocks(html) {
  const BLOCK = /^(table|tbody|thead|tr|td|th|div|p|ul|ol|li|h[1-6]|center|section|article|blockquote|hr)$/;
  const VOID = /^(br|img|hr|meta|link|input|col|wbr|area|base|source)$/;
  const out = []; let run = [];
  let stack = [{ tag: "", size: 0, bold: false, li: 0, href: "", hidden: false }];
  const top = () => stack[stack.length - 1];
  const flush = (li, button) => {
    const text = run.map((r) => r.t).join("").replace(/[\u00a0\s]+/g, " ").trim();
    if (text) {
      const seen = run.filter((r) => r.t.trim());
      out.push({ kind: button ? "button" : li ? "li" : "p", level: li || 0, size: Math.max.apply(null, seen.map((r) => r.s)), runs: run.map((r) => ({ t: r.t.replace(/[\u00a0\s]+/g, " "), b: r.b, h: r.h })) });
    }
    run = [];
  };
  const close = () => {
    const e = stack.pop();
    if (e.button) flush(0, true); else if (BLOCK.test(e.tag)) {
      // a bullet that sits in a table cell of its own turns the rest of the row into a list item
      if (e.tag === "td" && e.first && out.length === e.outAt) {
        const mark = run.slice(e.runAt).map((r) => r.t).join("").trim();
        if (/^(•|○|▪|■|◦|●|[-–]|\d+[.)])$/.test(mark)) { run.length = e.runAt; const row = stack.filter((x) => x.tag === "tr").pop(); row.li = /^(•|●|\d)/.test(mark) ? 1 : /^(○|◦)/.test(mark) ? 2 : 3; return; }
      }
      flush(e.li);
    }
  };
  const token = /<!--[\s\S]*?-->|<(style|script|title)\b[\s\S]*?<\/\1\s*>|<(\/?)([a-z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)|</gi;
  let m;
  while ((m = token.exec(html))) {
    if (m[5] !== undefined || m[0] === "<") {
      const e = top(); if (!e.hidden) run.push({ t: unescapeHtml(m[0]), b: e.bold, s: e.size, h: e.href }); continue;
    }
    if (!m[3]) continue;
    const tag = m[3].toLowerCase();
    if (m[2]) {
      if (stack.some((x) => x.tag === tag)) { while (top().tag !== tag) close(); close(); }
      continue;
    }
    const attr = (name) => { const a = m[4].match(new RegExp("(?:^|\\s)" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i")); return a ? unescapeHtml(a[1] || a[2] || a[3] || "") : ""; };
    const up = top(), style = attr("style"), size = style.match(/font-size:\s*([\d.]+)px/i), weight = style.match(/font-weight:\s*(\w+)/i);
    const hidden = up.hidden || /display:\s*none/i.test(style) || (size && Number(size[1]) <= 1 && tag !== "table" && tag !== "td" && tag !== "tr" && tag !== "div" && tag !== "tbody");
    if (tag === "br") { if (!hidden) flush(up.li); continue; }
    if (tag === "img") { if (!hidden) { flush(up.li); out.push({ kind: "img", src: attr("src"), alt: attr("alt"), w: Number(attr("width")) || 0, h: Number(attr("height")) || 0 }); } continue; }
    if (BLOCK.test(tag)) flush(up.li);
    if (VOID.test(tag)) continue;
    const e = {
      tag: tag, hidden: hidden, li: tag === "li" ? 1 : up.li, href: tag === "a" ? attr("href") : up.href,
      size: size && Number(size[1]) > 0 ? Number(size[1]) : up.size,
      bold: weight ? /^(bold|bolder|[6-9]00)$/i.test(weight[1]) : /^(b|strong|h[1-6])$/.test(tag) ? true : tag === "table" ? false : up.bold
    };
    if (tag === "tr") e.cells = 0;
    if (tag === "td") { const row = stack.filter((x) => x.tag === "tr").pop(); if (row) { e.first = !row.cells++; e.li = row.li; } e.outAt = out.length; e.runAt = run.length; }
    if (tag === "a" && /display:\s*(inline-)?block/i.test(style)) { flush(up.li); e.button = true; }
    stack.push(e);
  }
  while (stack.length > 1) close();
  flush(0);
  return out;
}

/* Emails often hold everything twice, once for phones and once for computers. */
function dropRepeats(b) {
  const key = (x) => (x.runs ? x.kind + x.runs.map((r) => r.t).join("").trim() : "img" + x.src);
  for (let i = 0; i < b.length; i++) for (let n = Math.min(14, (b.length - i) >> 1); n > 0; n--) {
    let same = true; for (let j = 0; j < n && same; j++) same = key(b[i + j]) === key(b[i + n + j]);
    if (same) { b.splice(i + n, n); n = Math.min(14, (b.length - i) >> 1) + 1; }
  }
  return b;
}

function unescapeHtml(s) {
  const named = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: "\u00a0", ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", hellip: "…", bull: "•", middot: "·", copy: "©", zwnj: "", shy: "", eacute: "é" };
  return s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, c) => (c[0] === "#" ? String.fromCodePoint(/^#x/i.test(c) ? parseInt(c.slice(2), 16) : Number(c.slice(1))) : c in named ? named[c] : all));
}

/* The text for appsscript.json (step 3):
{
  "timeZone": "America/New_York",
  "runtimeVersion": "V8",
  "exceptionLogging": "STACKDRIVER",
  "oauthScopes": ["https://www.googleapis.com/auth/gmail.readonly"],
  "dependencies": { "enabledAdvancedServices": [{ "userSymbol": "Gmail", "serviceId": "gmail", "version": "v1" }] },
  "webapp": { "executeAs": "USER_DEPLOYING", "access": "ANYONE_ANONYMOUS" }
}
*/
