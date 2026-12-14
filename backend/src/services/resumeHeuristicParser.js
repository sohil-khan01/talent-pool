/**
 * Rule-based resume parser. Works with no AI key.
 *
 * Input : plain text of a resume (from resumeTextExtractor)
 * Output: { name, email, phone, location, title, linkedin, github, portfolio,
 *           professionalSummary, totalExperience, skills[], softSkills[],
 *           education[], experience[], projects[], certifications[], achievements[] }
 *
 * The approach: split the text into sections by their headings (Education, Experience, ...),
 * then read each section with patterns for dates, degrees, bullet points and so on.
 * It is deliberately forgiving: a field it cannot find is left empty, never invented.
 */

// ─── small helpers ───────────────────────────────────────────────────────────
const clean = (s = '') => String(s).replace(/\s+/g, ' ').trim();
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const uniqCI = (arr) => {
  const seen = new Set();
  return arr.filter((x) => {
    const k = String(x).toLowerCase();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};
const wordCount = (s) => clean(s).split(' ').filter(Boolean).length;
const endsSentence = (s) => /[.!?:;]$/.test(s);
/**
 * True when a line looks cut off mid-sentence by the page width, so the next line continues it.
 * Short complete-looking lines ("MongoDB Certified Developer") are not treated as cut off.
 */
const looksWrapped = (s) =>
  !endsSentence(s) && (s.length >= 80 || /[,(&/-]$|\b(?:and|or|of|the|a|an|with|for|to|in|on|by|as|at|from|into|using|via)$/i.test(s));
const titleCaseIfShouting = (s) =>
  s === s.toUpperCase() && /[A-Z]/.test(s)
    ? s.toLowerCase().replace(/(^|[\s'-])([a-z])/g, (_, a, b) => a + b.toUpperCase())
    : s;

// ─── dates ───────────────────────────────────────────────────────────────────
const MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH_RE = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const YEAR_RE = '(?:19|20)\\d{2}';
const PRESENT_RE = '(?:present|current|currently|till\\s+date|to\\s+date|till\\s+now|now|ongoing|today)';
const DATE_RE = `(?:${MONTH_RE}\\.?,?\\s*(?:\\d{1,2}(?:st|nd|rd|th)?,?\\s*)?)?(?:\\d{1,2}[/.-])?${YEAR_RE}`;
const RANGE_RE = new RegExp(`(${DATE_RE})\\s*(?:-|–|—|‒|\\bto\\b|\\buntil\\b|\\btill\\b)\\s*(${DATE_RE}|${PRESENT_RE})`, 'i');
// "April 2024 –" with nothing after the dash: the end date was lost (usually "Present" printed as an icon/hyperlink)
const OPEN_RANGE_RE = new RegExp(`(${DATE_RE})\\s*(?:-|–|—|‒)\\s*$`, 'i');
const PRESENT_ONLY = new RegExp(`^${PRESENT_RE}$`, 'i');

/** { text, start, end } for the first date range in a line, or null. A dangling "Mon YYYY –" counts as ongoing. */
const matchRange = (s) => {
  let m = s.match(RANGE_RE);
  if (m) return { text: m[0], start: clean(m[1]), end: clean(m[2]) };
  m = s.match(OPEN_RANGE_RE);
  if (m) return { text: m[0], start: clean(m[1]), end: 'Present' };
  return null;
};
const removeRange = (s) => {
  const r = matchRange(s);
  return r ? s.replace(r.text, ' ') : s;
};

const parseDatePart = (s) => {
  const t = clean(s);
  if (PRESENT_ONLY.test(t)) return { present: true };
  const year = Number((t.match(new RegExp(YEAR_RE)) || [])[0]);
  if (!year) return null;
  let month = null;
  const named = t.match(new RegExp(MONTH_RE, 'i'));
  if (named) month = MONTH_NAMES.indexOf(named[0].slice(0, 3).toLowerCase());
  else {
    const num = t.match(/(\d{1,2})[/.-]\d{4}/);
    if (num && Number(num[1]) >= 1 && Number(num[1]) <= 12) month = Number(num[1]) - 1;
  }
  return { year, month };
};

const normaliseRange = (r) => `${r.start} – ${PRESENT_ONLY.test(r.end) ? 'Present' : r.end}`;

/** Total months worked, with overlapping jobs counted once. */
const monthsWorked = (ranges, now = new Date()) => {
  const nowIdx = now.getFullYear() * 12 + now.getMonth();
  const spans = [];
  for (const [a, b] of ranges) {
    const s = parseDatePart(a), e = parseDatePart(b);
    if (!s || s.present || !e) continue;
    const start = s.year * 12 + (s.month ?? 6);
    const end = e.present ? nowIdx : e.year * 12 + (e.month ?? 6);
    const exact = s.month != null && (e.present || e.month != null);
    if (end < start) continue;
    spans.push([start, end + (exact ? 1 : 0)]);
  }
  spans.sort((x, y) => x[0] - y[0]);
  let total = 0, curS = null, curE = null;
  for (const [s, e] of spans) {
    if (curS === null) { curS = s; curE = e; }
    else if (s <= curE) curE = Math.max(curE, e);
    else { total += curE - curS; curS = s; curE = e; }
  }
  if (curS !== null) total += curE - curS;
  return total;
};

const formatExperience = (months) => {
  if (!months || months < 1) return '';
  if (months < 12) return `${months} month${months === 1 ? '' : 's'}`;
  const years = Math.round((months / 12) * 10) / 10;
  return `${years} ${years === 1 ? 'year' : 'years'}`;
};

// ─── sections ────────────────────────────────────────────────────────────────
const SECTION_TITLES = {
  summary: ['summary', 'professional summary', 'career summary', 'executive summary', 'profile', 'professional profile', 'profile summary', 'about me', 'about', 'objective', 'career objective', 'personal statement', 'overview'],
  experience: ['experience', 'work experience', 'professional experience', 'employment history', 'employment', 'work history', 'internship', 'internships', 'internship experience', 'relevant experience', 'career history', 'industrial experience', 'work experience and internships'],
  education: ['education', 'academic background', 'academic qualifications', 'academic qualification', 'educational qualifications', 'educational qualification', 'qualifications', 'academics', 'academic details', 'education and training', 'educational background', 'academic profile'],
  skills: ['skills', 'skill', 'technical skills', 'technical skill', 'key skills', 'core competencies', 'skills and tools', 'technical proficiency', 'technologies', 'tech stack', 'areas of expertise', 'technical expertise', 'skill set', 'it skills', 'professional skills', 'technical summary', 'core skills', 'skills and technologies', 'tools and technologies', 'computer skills'],
  projects: ['projects', 'project', 'academic projects', 'personal projects', 'key projects', 'project experience', 'selected projects', 'notable projects', 'project work', 'major projects', 'projects undertaken'],
  certifications: ['certifications', 'certification', 'certificates', 'certificate', 'licenses and certifications', 'courses', 'training', 'courses and certifications', 'training and certifications', 'professional certifications', 'courses and training', 'online courses'],
  achievements: ['achievements', 'achievement', 'accomplishments', 'awards', 'honors and awards', 'awards and achievements', 'honours', 'awards and honors', 'awards and recognition', 'achievements and awards', 'extracurricular activities', 'extracurricular', 'positions of responsibility', 'co curricular activities'],
  other: ['languages', 'language', 'language proficiency', 'languages known', 'hobbies', 'interests', 'hobbies and interests', 'references', 'reference', 'declaration', 'personal details', 'personal information', 'personal profile', 'personal data', 'strengths', 'activities', 'volunteer experience', 'volunteering', 'publications', 'contact', 'contact details', 'contact information', 'links', 'social links'],
};
const TITLE_TO_KEY = new Map();
for (const [key, titles] of Object.entries(SECTION_TITLES)) for (const t of titles) TITLE_TO_KEY.set(t, key);
const INLINE_OK = new Set(['skills', 'summary', 'certifications', 'achievements', 'other']);
const TITLE_ADJECTIVES = /^(?:key|major|relevant|notable|selected|core|professional|technical|additional|other|academic)\s+/;

const normHeader = (line) => {
  let n = line.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^(?:[a-z] )+[a-z]$/.test(n)) n = n.replace(/ /g, ''); // "S K I L L S" -> "skills"
  return n;
};
const lookupTitle = (n) => TITLE_TO_KEY.get(n) ?? TITLE_TO_KEY.get(n.replace(TITLE_ADJECTIVES, '')) ?? null;

const matchHeader = (line) => {
  const t = line.trim();
  if (!t || t.length > 60) return null;
  const n = normHeader(t);
  if (n && n.split(' ').length <= 6 && !/[.!?]$/.test(t)) {
    const key = lookupTitle(n);
    if (key) return { key, rest: '' };
  }
  const m = t.match(/^([A-Za-z][A-Za-z &/]{2,40}?)\s*[:–—-]\s+(.+)$/);
  if (m) {
    const key = lookupTitle(normHeader(m[1]));
    if (key && INLINE_OK.has(key)) return { key, rest: m[2] };
  }
  return null;
};

const splitSections = (lines) => {
  const sections = { header: [] };
  let current = 'header';
  for (const raw of lines) {
    const h = matchHeader(raw);
    // Inside "Skills", a line such as "Languages: Java, SQL" is a category label, not a new section.
    const isSkillCategory = h && h.rest && h.key === 'other' && current === 'skills';
    if (h && !isSkillCategory) {
      current = h.key;
      sections[current] ||= [];
      if (h.rest) sections[current].push(h.rest);
      continue;
    }
    (sections[current] ||= []).push(raw);
  }
  return sections;
};

// ─── bullets / blocks ────────────────────────────────────────────────────────
const BULLET_RE = /^\s*(?:[•●▪■◦○◆◇►▶➢➤✓✔·*]|[-–—](?=\s)|\d{1,2}[.)](?=\s))\s*/;
const isBullet = (l) => BULLET_RE.test(l);
const stripBullet = (l) => l.replace(BULLET_RE, '').trim();

/**
 * Separates a block's lines into bullet points and plain paragraph text.
 * A line that follows text which has not ended yet (no full stop etc.) is a wrapped
 * continuation and is joined to it, so one sentence never turns into two entries.
 */
const splitBody = (lines) => {
  const bullets = [], paras = [];
  let last = null;
  for (const raw of lines) {
    if (!raw) { last = null; continue; }
    if (isBullet(raw)) { bullets.push(stripBullet(raw)); last = 'bullet'; continue; }
    const target = last === 'bullet' ? bullets : last === 'para' ? paras : null;
    if (target && (/^[a-z(]/.test(raw) || looksWrapped(target[target.length - 1]))) {
      target[target.length - 1] += ' ' + raw;
      continue;
    }
    paras.push(raw);
    last = 'para';
  }
  const cleanParas = paras.map(clean).filter(Boolean);
  // Some PDFs drop the bullet glyphs: several separate sentence-lines with no marker are the bullet list
  if (!bullets.length && cleanParas.length >= 2) return { bullets: cleanParas, paragraph: '' };
  return { bullets: bullets.map(clean).filter(Boolean), paragraph: clean(cleanParas.join(' ')) };
};

/** Lines of a list-like section (certifications, achievements) as clean one-line items. */
const listItems = (lines, max = 30) => {
  const items = [];
  let continuing = false;
  for (const raw of lines) {
    if (!raw) { continuing = false; continue; }
    const text = stripBullet(raw);
    if (!text) continue;
    const bullet = isBullet(raw);
    if (continuing && !bullet && items.length && (/^[a-z(]/.test(text) || looksWrapped(items[items.length - 1]))) items[items.length - 1] += ' ' + text;
    else items.push(text);
    continuing = true;
  }
  return uniqCI(items.map(clean).filter((t) => t.length >= 3 && t.length <= 300)).slice(0, max);
};

const TECH_LINE_RE = /^(?:technologies|technology|tech(?:nical)?\s*stack|tools(?:\s*(?:&|and)\s*technologies)?|built\s*with|stack|environment|skills\s*used|languages|frameworks?)(?:\s*used)?\s*[:\-–]\s*(.+)$/i;

/** Splits "a, b (c, d), e" on top-level commas / semicolons / pipes. */
const splitTopLevel = (s) => {
  const out = [];
  let depth = 0, buf = '';
  for (const ch of s) {
    if ('([{'.includes(ch)) depth++;
    else if (')]}'.includes(ch)) depth = Math.max(0, depth - 1);
    if (depth === 0 && /[,;|•·●▪◦]/.test(ch)) { out.push(buf); buf = ''; }
    else buf += ch;
  }
  out.push(buf);
  return out.map(clean).filter(Boolean);
};

/** A short line that can start a block (project / job): capitalised, no closing punctuation, not a "Tech: ..." line. */
const isHeaderLine = (l, max) => !isBullet(l) && /^[A-Z0-9]/.test(l) && l.length <= max && !/[.,;:]$/.test(l) && !TECH_LINE_RE.test(l);

/**
 * Groups lines into {header, body[]} blocks. A header is a short line that comes right after a blank
 * line, a bullet or the start of the section. Wrapped lines of a bullet never start a block.
 */
const splitBlocks = (L, maxHeader = 110) => {
  const blocks = [];
  let cur = null, prev = 'start', lastLine = '';
  for (const l of L) {
    if (!l) { prev = 'blank'; continue; }
    if (isBullet(l)) { cur?.body.push(l); prev = 'bullet'; lastLine = l; continue; }
    // Right after a finished sentence (no blank line), a short title-like line ("Weather App | React | 2023") also starts a block
    const afterSentence = prev === 'text' && endsSentence(lastLine) && l.length <= 90 && (/[|–—]/.test(l) || wordCount(l) <= 6);
    if (((prev === 'start' || prev === 'blank' || prev === 'bullet') || afterSentence) && isHeaderLine(l, maxHeader)) {
      cur = { header: l, body: [] };
      blocks.push(cur);
      prev = 'header';
    } else {
      cur?.body.push(l);
      prev = prev === 'bullet' ? 'bullet' : 'text'; // a wrapped bullet line keeps the "inside a bullet" state
    }
    lastLine = l;
  }
  return blocks;
};

// ─── contact details ─────────────────────────────────────────────────────────
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

const findEmail = (text) => {
  const m = text.match(EMAIL_RE);
  if (!m) return '';
  let email = m[0].replace(/[.]+$/, '');
  // PDF text sometimes runs the next word into the address: "a@b.comMobile". A real domain ending is
  // all lowercase, so only cut where lowercase turns into a capital letter (".com" | "Mobile").
  const glued = email.split('.').pop().match(/^([a-z]{2,6})([A-Z][A-Za-z]*)$/);
  if (glued) email = email.slice(0, email.length - glued[2].length);
  return email.toLowerCase();
};

// Separators are spaces/dots/dashes only (never a line break), so digits from two different lines can never be joined.
const PHONE_PATTERNS = [
  { re: /(?:\+|(?<!\d)00)\d{1,3}[ \t.-]?\(?\d{2,5}\)?(?:[ \t.-]?\d{2,5}){1,3}/g, kind: 'intl' },  // +91-9571908706, +1 (415) 555-2671
  { re: /(?<!\d)(?:91[ \t.-]?|0)?[6-9]\d{4}[ \t.-]?\d{5}(?!\d)/g, kind: 'india' },                  // Indian mobile
  { re: /(?<!\d)\(?\d{3}\)?[ \t.-]?\d{3}[ \t.-]?\d{4}(?!\d)/g, kind: 'plain' },                      // 415-555-2671
];
const looksLikeDates = (raw) => raw.split(/[\s.\-()/]+/).filter(Boolean).filter((g) => new RegExp(`^${YEAR_RE}$`).test(g)).length >= 2;

const findPhone = (input) => {
  const text = input.replace(new RegExp(EMAIL_RE.source, 'g'), ' ').replace(/https?:\/\/\S+|www\.\S+|\b[\w.-]+\.(?:com|in|org|net|io|dev)\/\S*/gi, ' ');
  for (const { re, kind } of PHONE_PATTERNS) {
    for (const m of text.matchAll(re)) {
      const raw = m[0].trim();
      const digits = raw.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 15 || looksLikeDates(raw)) continue;
      if (kind === 'intl') return `+${raw.startsWith('00') ? digits.slice(2) : digits}`;
      if (kind === 'india') return digits.length === 12 && digits.startsWith('91') ? `+${digits}` : digits.slice(-10);
      return digits;
    }
  }
  return '';
};

const withProtocol = (u) => (/^https?:\/\//i.test(u) ? u : `https://${u}`);
const trimUrl = (u) => u.replace(/[),.;:]+$/, '');

const findLinks = (headerText, fullText) => {
  const noEmail = headerText.replace(new RegExp(EMAIL_RE.source, 'g'), ' ');
  const li = (fullText.match(/(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/(?:in|pub|company)\/[A-Za-z0-9_\-%.]+\/?/i) || [])[0];
  const gh = (noEmail.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9_-]+/i) ||
              (fullText.match(/github\s*[:\-–]?\s*((?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9_-]+)/i) || []).slice(1))[0];
  // portfolio: a full URL, or a bare "name.netlify.app"-style host, that is not LinkedIn/GitHub
  const hosted = [...noEmail.matchAll(/(?:https?:\/\/|www\.)[^\s|,;()<>]+|\b[a-z0-9-]+\.(?:netlify\.app|vercel\.app|github\.io|web\.app|herokuapp\.com|dev|me|io)\b[^\s|,;()<>]*/gi)].map((m) => trimUrl(m[0]));
  const portfolio = hosted.find((u) => !/linkedin\.com|github\.com|mailto:/i.test(u));
  return {
    linkedin: li ? withProtocol(trimUrl(li)) : '',
    github: gh ? withProtocol(trimUrl(gh)) : '',
    portfolio: portfolio ? withProtocol(portfolio) : '',
  };
};

const CITIES = ['Mumbai', 'Delhi', 'New Delhi', 'Bangalore', 'Bengaluru', 'Hyderabad', 'Chennai', 'Kolkata', 'Pune', 'Ahmedabad', 'Jaipur', 'Surat', 'Lucknow', 'Kanpur', 'Nagpur', 'Indore', 'Bhopal', 'Visakhapatnam', 'Patna', 'Vadodara', 'Ghaziabad', 'Ludhiana', 'Agra', 'Nashik', 'Faridabad', 'Meerut', 'Rajkot', 'Varanasi', 'Srinagar', 'Aurangabad', 'Dhanbad', 'Amritsar', 'Allahabad', 'Prayagraj', 'Ranchi', 'Howrah', 'Coimbatore', 'Jabalpur', 'Gwalior', 'Vijayawada', 'Jodhpur', 'Madurai', 'Raipur', 'Kota', 'Chandigarh', 'Guwahati', 'Noida', 'Greater Noida', 'Gurgaon', 'Gurugram', 'Thane', 'Navi Mumbai', 'Thiruvananthapuram', 'Kochi', 'Mysore', 'Mysuru', 'Mangalore', 'Bhubaneswar', 'Dehradun', 'Udaipur', 'Ajmer', 'Bikaner', 'Sikar', 'Alwar', 'Kolhapur', 'Solapur', 'London', 'New York', 'San Francisco', 'Singapore', 'Dubai', 'Toronto', 'Sydney'];
const STATES = ['Maharashtra', 'Karnataka', 'Tamil Nadu', 'Telangana', 'Andhra Pradesh', 'Kerala', 'Gujarat', 'Rajasthan', 'Uttar Pradesh', 'Madhya Pradesh', 'West Bengal', 'Bihar', 'Punjab', 'Haryana', 'Odisha', 'Jharkhand', 'Chhattisgarh', 'Uttarakhand', 'Assam', 'Goa', 'Delhi', 'India', 'UAE', 'USA', 'UK', 'Singapore', 'Canada', 'Australia'];
const CITY_RE = new RegExp(`\\b(${[...CITIES].sort((a, b) => b.length - a.length).map(escapeRe).join('|')})\\b(?:\\s*,\\s*(${STATES.map(escapeRe).join('|')})\\b)?`, 'i');
const STATE_RE = new RegExp(`^(?:${STATES.map(escapeRe).join('|')})$`, 'i');

const findLocation = (headerLines) => {
  for (const l of headerLines) {
    const lab = l.match(/^(?:current\s+|permanent\s+)?(?:address|location|city|place)\s*[:\-–]\s*(.+)$/i);
    if (lab) return clean(lab[1]).slice(0, 80);
  }
  for (const l of headerLines) {
    const m = l.match(CITY_RE);
    if (m) return clean(m[2] ? `${m[1]}, ${m[2]}` : m[1]);
  }
  // "Austin, TX" style, only on contact lines (they also hold an email, phone or a divider)
  for (const l of headerLines) {
    if (!/[@|•·]|\d{8,}/.test(l)) continue;
    for (const seg of l.split(/[|•·]/).map(clean)) {
      if (/[@\d/]|https?|www\./i.test(seg) || seg.length > 40) continue;
      if (/^[A-Z][A-Za-z.\s]+,\s*[A-Z][A-Za-z.\s]+$/.test(seg)) return seg;
    }
  }
  return '';
};

/** "Acme Pvt Ltd, Jodhpur, Rajasthan" -> "Acme Pvt Ltd" (only strips parts that are known places). */
const stripTrailingLocation = (s) => {
  const parts = s.split(/\s*,\s*/);
  while (parts.length > 1 && (CITY_RE.test(parts[parts.length - 1]) || STATE_RE.test(parts[parts.length - 1]))) parts.pop();
  return parts.join(', ');
};
const isLocationLine = (l) => !!l && !isBullet(l) && wordCount(l) <= 5 && l.length <= 45 && !/[.]$/.test(l) && !ROLE_WORDS_RE().test(l) && (CITY_RE.test(l) || /^(?:remote|on[\s-]?site|hybrid)$/i.test(clean(l)));

// ─── name & title ────────────────────────────────────────────────────────────
const NAME_STOP = new Set(['resume', 'curriculum', 'vitae', 'cv', 'profile', 'contact', 'address', 'email', 'phone', 'mobile', 'summary', 'objective', 'page', 'biodata', 'bio', 'data', 'personal', 'details', 'information', 'declaration', 'name']);
const ROLE_SOURCE = '\\b(developer|engineer|analyst|designer|manager|consultant|intern|architect|tester|administrator|scientist|lead|specialist|executive|officer|programmer|associate|director|trainee|coordinator|assistant|student|fresher|full[\\s-]?stack|front[\\s-]?end|back[\\s-]?end|devops|qa|sde|technician|professional|expert|head|founder|owner|engineering|development)\\b';
const ROLE_WORDS = new RegExp(ROLE_SOURCE, 'i');
function ROLE_WORDS_RE() { return ROLE_WORDS; }
const COMPANY_RE = /\b(?:pvt|private|ltd|limited|llp|inc|incorporated|corp|corporation|technologies|technology|solutions|systems|software|labs|services|consulting|consultancy|group|company|co\.|bank|infotech|infosystems|enterprises|industries|global|digital|networks|studios?|ventures|innovations|analytics|associates|agency|university|institute|hospital|foundation)\b/i;

const looksLikeName = (line) => {
  const t = line.trim().replace(/^(?:full\s*)?name\s*[:\-–]\s*/i, '');
  if (!t || t.length > 50 || /[@\d_:/\\|]/.test(t)) return null;
  const words = t.split(/\s+/);
  if (words.length < 2 || words.length > 5) return null;
  if (!words.every((w) => /^[A-Za-z][A-Za-z.'-]*$/.test(w))) return null;
  if (words.some((w) => NAME_STOP.has(w.toLowerCase().replace(/\./g, '')))) return null;
  if (ROLE_WORDS.test(t) || matchHeader(t)) return null;
  return titleCaseIfShouting(t);
};

const nameFromEmail = (email) => {
  const local = (email.split('@')[0] || '').replace(/[0-9]+/g, ' ').replace(/[._-]+/g, ' ').trim();
  const words = local.split(/\s+/).filter((w) => w.length > 1);
  return words.length ? words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ') : '';
};

// ─── skills ──────────────────────────────────────────────────────────────────
const TECH_VOCAB = ['JavaScript', 'TypeScript', 'Python', 'Java', 'C++', 'C#', 'PHP', 'Ruby', 'Kotlin', 'Swift', 'Scala', 'MATLAB', 'Dart', 'Perl', 'Bash', 'Shell Scripting', 'SQL', 'PL/SQL', 'HTML', 'HTML5', 'CSS', 'CSS3', 'SASS', 'SCSS', 'React', 'React.js', 'Redux', 'Next.js', 'Vue', 'Vue.js', 'Angular', 'AngularJS', 'Svelte', 'jQuery', 'Node.js', 'Express', 'Express.js', 'NestJS', 'Django', 'Flask', 'FastAPI', 'Spring', 'Spring Boot', 'Hibernate', '.NET', 'ASP.NET', 'Laravel', 'Ruby on Rails', 'Flutter', 'React Native', 'Android', 'Tailwind CSS', 'Bootstrap', 'Material UI', 'MongoDB', 'MySQL', 'PostgreSQL', 'SQLite', 'Oracle', 'SQL Server', 'Redis', 'Cassandra', 'DynamoDB', 'Firebase', 'Elasticsearch', 'Neo4j', 'AWS', 'Azure', 'GCP', 'Google Cloud', 'Docker', 'Kubernetes', 'Jenkins', 'Terraform', 'Ansible', 'CI/CD', 'GitHub Actions', 'Git', 'GitHub', 'GitLab', 'Bitbucket', 'Linux', 'Nginx', 'Apache', 'Kafka', 'RabbitMQ', 'Pandas', 'NumPy', 'TensorFlow', 'PyTorch', 'scikit-learn', 'Machine Learning', 'Deep Learning', 'NLP', 'Computer Vision', 'Power BI', 'Tableau', 'Excel', 'Spark', 'Hadoop', 'Airflow', 'Postman', 'Jira', 'Figma', 'Swagger', 'REST API', 'RESTful API', 'GraphQL', 'WebSocket', 'Socket.io', 'Microservices', 'Agile', 'Scrum', 'JUnit', 'Jest', 'Selenium', 'Cypress', 'Mocha', 'JWT', 'OAuth', 'Webpack', 'Vite', 'npm', 'OOP', 'Data Structures', 'Algorithms', 'DevOps', 'SEO', 'WordPress', 'Photoshop', 'UI/UX'];
const SOFT_VOCAB = ['communication', 'communication skills', 'teamwork', 'team work', 'team player', 'leadership', 'problem solving', 'problem-solving', 'time management', 'adaptability', 'creativity', 'critical thinking', 'collaboration', 'work ethic', 'interpersonal skills', 'decision making', 'conflict resolution', 'emotional intelligence', 'flexibility', 'analytical thinking', 'analytical skills', 'attention to detail', 'multitasking', 'negotiation', 'public speaking', 'presentation skills', 'mentoring', 'self-motivated', 'quick learner', 'stakeholder management', 'ownership', 'punctuality', 'project management', 'people management'];
const TECH_CANON = new Map(TECH_VOCAB.map((s) => [s.toLowerCase(), s]));
const SOFT_SET = new Set(SOFT_VOCAB);
// single letters / very short words are only trusted inside a skills section, never when scanning free text
const VOCAB_SCAN = TECH_VOCAB.filter((s) => s.length > 2 || /[+#.]/.test(s));
const vocabRegexes = VOCAB_SCAN.map((s) => [s, new RegExp(`(?<![A-Za-z0-9+#.])${escapeRe(s)}(?![A-Za-z0-9+#])`, 'i')]);

const normaliseSkill = (s) => {
  const t = clean(s).replace(/^[-–—•*]+\s*/, '').replace(/[.:;]+$/, '').trim();
  return TECH_CANON.get(t.toLowerCase()) || t;
};

/** "Python (Pandas, NumPy)" -> Python, Pandas, NumPy.  "Java (Core)" -> Java. */
const expandParens = (item) => {
  const m = item.match(/^(.+?)\s*\((.+)\)$/);
  if (!m) return [item];
  const base = clean(m[1]);
  const inner = splitTopLevel(m[2]);
  if (inner.length > 1) return [base, ...inner];
  return TECH_CANON.has(base.toLowerCase()) && inner[0].length <= 12 ? [base] : [item];
};

const parseSkills = (lines) => {
  const technical = [], soft = [];
  let lastTarget = null, lastLabelled = false, lastText = '';
  for (const raw of lines) {
    if (!raw) { lastLabelled = false; continue; }
    let text = stripBullet(raw);
    const bullet = isBullet(raw);
    const lab = text.match(/^([A-Za-z][A-Za-z &/]{1,40}?)\s*[:–—-]\s+(.+)$/);

    let softLabel = false;
    if (lab && wordCount(lab[1]) <= 5 && !/,/.test(lab[1])) {
      softLabel = /soft|interpersonal|personal|behaviou?r|non[\s-]?technical/i.test(lab[1]);
      text = lab[2];
    }

    let parts = splitTopLevel(text).flatMap(expandParens);
    // "...Middleware, JWT" + wrapped "Authentication, RBAC": the previous line stopped mid-list (no trailing
    // comma), so the first item here finishes the last item there ("JWT Authentication").
    if (!lab && !bullet && lastLabelled && lastTarget?.length && !/[,;]$/.test(lastText) && parts.length && wordCount(parts[0]) <= 3) {
      lastTarget[lastTarget.length - 1] += ' ' + clean(parts.shift());
    }
    for (const part of parts) {
      const skill = normaliseSkill(part);
      if (!skill || skill.length > 40 || wordCount(skill) > 5 || /[@]|https?:/.test(skill) || /^\d+$/.test(skill)) continue;
      lastTarget = softLabel || SOFT_SET.has(skill.toLowerCase()) ? soft : technical;
      lastTarget.push(skill);
    }
    lastLabelled = !!lab || (lastLabelled && !lab && !bullet); // a continuation line keeps the label's "list" alive
    lastText = text;
  }
  return { technical: uniqCI(technical).slice(0, 60), soft: uniqCI(soft).slice(0, 20) };
};

const scanVocabulary = (text) => uniqCI(vocabRegexes.filter(([, re]) => re.test(text)).map(([s]) => s)).slice(0, 40);

// ─── education ───────────────────────────────────────────────────────────────
const DEGREE_LONG_RE = /\b(?:bachelor(?:'?s)?\s+(?:of|in|degree)|master(?:'?s)?\s+(?:of|in|degree)|doctorate|post\s?graduate|undergraduate|diploma|associate\s+degree|ph\.?\s?d|b\.?\s?tech|m\.?\s?tech|b\.?\s?sc|m\.?\s?sc|bca|mca|bba|mba|b\.?\s?com|m\.?\s?com|b\.?\s?arch|b\.?\s?pharm|m\.?\s?pharm|b\.?\s?des|llb|llm|mbbs|10th|12th|xth|xiith|ssc|hsc|class\s+(?:10|12|x|xii)|higher\s+secondary|senior\s+secondary|secondary\s+school|high\s+school|intermediate)\b/i;
const DEGREE_SHORT_RE = /^(?:B\.?E\.?|M\.?E\.?|B\.?A\.?|M\.?A\.?|B\.?S\.?|M\.?S\.?)(?=[\s,.(:\-–]|$)/;
const INSTITUTION_RE = /\b(?:university|college|institute|institution|school|academy|polytechnic|vidyalaya|vidyapeeth|iit|iiit|nit|bits|iim|campus|faculty)\b/i;
const isDegreeLine = (l) => { const t = stripBullet(l); return DEGREE_LONG_RE.test(t) || DEGREE_SHORT_RE.test(t); };

const findScore = (text) => {
  let m = text.match(/\b(cgpa|gpa|sgpa|cpi)\b\s*[:\-–(]?\s*(\d{1,2}(?:\.\d+)?)(?:\s*\/\s*(\d{1,2}(?:\.\d+)?))?/i);
  if (m) return `${m[2]}${m[3] ? `/${m[3]}` : ''} ${m[1].toUpperCase()}`;
  m = text.match(/(\d{1,2}(?:\.\d+)?)\s*(?:\/\s*(10|4)\b)?\s*(cgpa|gpa)\b/i);
  if (m) return `${m[1]}${m[2] ? `/${m[2]}` : ''} ${m[3].toUpperCase()}`;
  m = text.match(/\b(?:percentage|percent|marks|aggregate|score)\b\s*[:\-–]?\s*(\d{2,3}(?:\.\d+)?)\s*%?/i);
  if (m) return `${m[1]}%`;
  m = text.match(/(\d{2,3}(?:\.\d+)?)\s*%/);
  return m ? `${m[1]}%` : '';
};

const parseEducation = (lines) => {
  const blocks = [];
  for (const raw of lines) {
    if (!raw) continue;
    const startsNew = isDegreeLine(raw) && (!blocks.length || blocks[blocks.length - 1].some(isDegreeLine));
    if (startsNew) blocks.push([raw]);
    else if (blocks.length) blocks[blocks.length - 1].push(raw);
    else blocks.push([raw]);
  }
  const entries = [];
  for (const block of blocks) {
    const text = clean(block.map(stripBullet).join(' '));
    const range = matchRange(text);
    const years = text.match(new RegExp(`\\b${YEAR_RE}\\b`, 'g')) || [];
    const year = range ? normaliseRange(range) : years.length ? years[years.length - 1] : '';
    const score = findScore(text);

    const stripNoise = (s) => clean(
      removeRange(s)
        .replace(new RegExp(`\\b${YEAR_RE}\\b`, 'g'), ' ')
        .replace(/\b(?:cgpa|gpa|sgpa|cpi|percentage|marks|aggregate|score)\b\s*[:\-–(]?\s*[\d./]+\s*%?\)?/gi, ' ')
        .replace(/\(?\d{1,3}(?:\.\d+)?\s*%\)?/g, ' ')
        .replace(/\b(?:graduated|graduation|expected|batch|year\s+of\s+passing|passing\s+year|completed|pursuing)\b\s*[:\-–]?/gi, ' ')
        .replace(/[()]{2,}|\(\s*\)/g, ' ')
        .replace(/^[\s,|–—:-]+|[\s,|–—:-]+$/g, ''),
    );
    const firstLine = stripNoise(stripBullet(block[0]));
    const parts = firstLine.split(/\s*[|–—]\s*|\s+-\s+|\s+at\s+|\s*,\s*/).map(clean).filter(Boolean);

    let degree = '', institution = '';
    const degIdx = parts.findIndex((p) => DEGREE_LONG_RE.test(p) || DEGREE_SHORT_RE.test(p));
    const instIdx = parts.findIndex((p) => INSTITUTION_RE.test(p));
    if (degIdx >= 0) degree = instIdx > degIdx ? parts.slice(degIdx, instIdx).join(', ') : parts[degIdx];
    else if (parts.length) degree = parts[0];
    if (instIdx >= 0) {
      institution = parts[instIdx];
      const nxt = parts[instIdx + 1];
      if (nxt && wordCount(nxt) <= 3 && /^[A-Z]/.test(nxt) && !DEGREE_LONG_RE.test(nxt) && !INSTITUTION_RE.test(nxt)) institution += `, ${nxt}`;
    } else {
      for (const l of block.slice(1)) {
        const cand = stripNoise(stripBullet(l)).split(/\s*[|–—]\s*|\s+-\s+/).map(clean).find((p) => INSTITUTION_RE.test(p));
        if (cand) { institution = cand; break; }
      }
    }
    degree = clean(degree);
    institution = clean(institution);
    if (degree || institution) entries.push({ degree, institution, year, score });
  }
  return entries.slice(0, 10);
};

// ─── experience ──────────────────────────────────────────────────────────────
const isRoleLike = (s) => ROLE_WORDS.test(s);
const LOCATION_PIECE_RE = /^(?:remote|on[\s-]?site|hybrid|work from home|wfh)$/i;
const splitPieces = (s) =>
  clean(s.replace(/^[\s|,–—:-]+|[\s|,–—:-]+$/g, ''))
    .split(/\s*[|]\s*|\s+[–—-]\s+|\s+at\s+|\s+@\s+|\s*·\s*/i)
    .map((p) => clean(p.replace(/^[\s,()]+|[\s,()]+$/g, '')))
    .filter(Boolean);

const headerish = (l) => !!l && !isBullet(l) && l.length <= 90 && /^[A-Z0-9(]/.test(l) && !/[.;]$/.test(l) && wordCount(l) <= 10;

const makeExperienceEntry = (pieces, duration, bodyLines) => {
  const usable = pieces.filter((p) => (!LOCATION_PIECE_RE.test(p) && !CITY_RE.test(p)) || COMPANY_RE.test(p));
  let position = usable.find(isRoleLike) || '';
  let company = usable.find((p) => p !== position && COMPANY_RE.test(p)) || usable.find((p) => p !== position) || '';
  if (!position && usable.length >= 2) { position = usable[0]; company = usable[1]; }
  if (!position && usable.length === 1 && !COMPANY_RE.test(usable[0])) position = usable[0];
  if (!company && !position && usable.length) company = usable[0];

  // a line holding only the job's city sits right under the heading; it is not part of the description
  const body = [...bodyLines];
  const firstIdx = body.findIndex(Boolean);
  if (firstIdx >= 0 && isLocationLine(body[firstIdx])) body.splice(firstIdx, 1);

  const { bullets, paragraph } = splitBody(body);
  return { company: clean(stripTrailingLocation(company)), position: clean(position), duration, description: paragraph, achievements: bullets.slice(0, 15) };
};

const parseExperience = (rawLines) => {
  const L = rawLines.map((l) => l.trim());
  const hasRange = (l) => !!l && !isBullet(l) && l.length <= 160 && !!matchRange(l) && clean(removeRange(l)).length <= 100;
  const dateIdx = L.map((l, i) => (hasRange(l) ? i : -1)).filter((i) => i >= 0);

  if (!dateIdx.length) {
    return splitBlocks(L).map((b) => makeExperienceEntry(splitPieces(b.header), '', b.body)).filter((e) => e.company || e.position).slice(0, 15);
  }

  const spans = [];
  let prevEnd = -1;
  for (const di of dateIdx) {
    const range = matchRange(L[di]);
    let pieces = splitPieces(clean(removeRange(L[di])));
    // "Senior Engineer, Payments Corp Pvt Ltd, Pune" – title, company and city separated by commas only
    if (pieces.length === 1 && splitTopLevel(pieces[0]).length >= 2) pieces = splitTopLevel(pieces[0]);
    const free = (i) => i > prevEnd && i >= 0 && i < L.length && !dateIdx.includes(i);
    const above = free(di - 1) && headerish(L[di - 1]) ? di - 1 : -1;
    const above2 = above >= 0 && free(di - 2) && headerish(L[di - 2]) && !pieces.length ? di - 2 : -1;
    const below = free(di + 1) && headerish(L[di + 1]) ? di + 1 : -1;
    let start = di, end = di;

    if (pieces.length < 2) {
      if (!pieces.length) {
        // date alone on its line: the heading is the line(s) just above, or one above and one below
        const chosen = above2 >= 0 ? [above2, above] : above >= 0 && below >= 0 ? [above, below] : above >= 0 ? [above] : below >= 0 ? [below] : [];
        pieces = chosen.flatMap((i) => splitPieces(L[i]));
        if (chosen.length) { start = Math.min(start, ...chosen); end = Math.max(end, ...chosen); }
      } else {
        const single = pieces[0];
        const cands = [above, below].filter((i) => i >= 0);
        let pick = -1;
        if (cands.length) {
          pick = isRoleLike(single)
            ? (cands.find((i) => !isRoleLike(L[i])) ?? cands[0])
            : (cands.find((i) => isRoleLike(L[i])) ?? cands[0]);
        }
        if (pick >= 0) { pieces = [...pieces, ...splitPieces(L[pick])]; start = Math.min(start, pick); end = Math.max(end, pick); }
      }
    }
    spans.push({ start, end, pieces, range: normaliseRange(range), raw: [range.start, range.end] });
    prevEnd = end;
  }

  const entries = spans.map((sp, k) => {
    const bodyTo = k + 1 < spans.length ? spans[k + 1].start : L.length;
    return { ...makeExperienceEntry(sp.pieces, sp.range, L.slice(sp.end + 1, bodyTo)), _raw: sp.raw };
  });
  return entries.filter((e) => e.company || e.position).slice(0, 15);
};

// ─── projects ────────────────────────────────────────────────────────────────
const looksTechy = (s) => /,/.test(s) || s.split(/[\s/,]+/).some((w) => TECH_CANON.has(w.toLowerCase())) || /\.(?:js|ts)\b/i.test(s);

const parseProjects = (lines) => {
  const projects = [];
  for (const b of splitBlocks(lines.map((l) => l.trim()), 130)) {
    let header = b.header;
    const technologies = [];
    let link = '';
    let year = '';

    const urlM = [header, ...b.body].join(' ').match(/https?:\/\/[^\s)|,]+|(?:www\.)[^\s)|,]+/i);
    if (urlM) link = withProtocol(trimUrl(urlM[0]));

    const paren = header.match(/\(([^()]+)\)\s*$/);
    if (paren && /,|\b(?:react|node|python|java|html|css|mongo|sql|angular|vue|django|flask)\b/i.test(paren[1])) {
      technologies.push(...splitTopLevel(paren[1]));
      header = header.replace(/\(([^()]+)\)\s*$/, '');
    }
    const pieces = header.split(/\s*[|–—]\s*|\s+-\s+|\s*:\s+/).map(clean).filter(Boolean);
    const subtitles = [];
    for (const extra of pieces.slice(1)) {
      if (new RegExp(`^${YEAR_RE}(?:\\s*[–-]\\s*(?:${YEAR_RE}|${PRESENT_RE}))?$`, 'i').test(extra)) year = extra;
      else if (looksTechy(extra)) technologies.push(...splitTopLevel(extra));
      else subtitles.push(extra);        // e.g. "Online Exam System" in "Talent Pool — Online Exam System | React, Node"
    }
    const title = clean([pieces[0] || '', ...subtitles].filter(Boolean).join(' – ')
      .replace(/https?:\/\/\S+|www\.\S+/gi, '').replace(/\b(?:link|github|live demo|demo)\b\s*$/i, ''));
    if (!title) continue;

    const bodyLines = [];
    for (const l of b.body) {
      const tm = stripBullet(l).match(TECH_LINE_RE);
      if (tm) technologies.push(...splitTopLevel(tm[1]));
      else bodyLines.push(l);
    }
    let { bullets, paragraph } = splitBody(bodyLines);
    if (!paragraph && bullets.length) { paragraph = bullets[0]; bullets = bullets.slice(1); }
    projects.push({
      title,
      description: paragraph,
      details: bullets.slice(0, 12),
      technologies: uniqCI(technologies.map(normaliseSkill).filter((t) => t && t.length <= 40)).slice(0, 20),
      link,
      ...(year ? { year } : {}),
    });
  }
  return projects.slice(0, 15);
};

// ─── main ────────────────────────────────────────────────────────────────────
const STATED_EXPERIENCE_RE = /(\d{1,2}(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)\b(?:\s+of)?(?:\s+(?:total|overall|professional|relevant|work|industry))*\s+experience/i;

export const parseResumeText = (text, { now = new Date() } = {}) => {
  const lines = String(text || '').split('\n').map((l) => l.trim());
  const sections = splitSections(lines);
  const headerLines = sections.header.filter(Boolean);
  const headerText = headerLines.slice(0, 15).join('\n');
  const searchText = headerText || lines.slice(0, 15).join('\n');

  // contact
  const email = findEmail(searchText) || findEmail(text);
  const phone = findPhone(searchText) || findPhone(text);
  const links = findLinks(searchText, text);
  const location = findLocation(headerLines.slice(0, 20)) || findLocation(lines.filter(Boolean).slice(0, 12));

  // name & title
  let name = '';
  const nameCandidates = headerLines.length ? headerLines.slice(0, 10) : lines.filter(Boolean).slice(0, 12);
  let nameLineIdx = -1;
  for (let i = 0; i < nameCandidates.length; i++) {
    const n = looksLikeName(nameCandidates[i]);
    if (n) { name = n; nameLineIdx = i; break; }
  }
  if (!name) name = nameFromEmail(email);

  let title = '';
  for (let i = 0; i < nameCandidates.length; i++) {
    if (i === nameLineIdx) continue;
    const l = nameCandidates[i];
    if (/[@]|https?:|www\./i.test(l) || l.length > 70 || !ROLE_WORDS.test(l) || isBullet(l)) continue;
    title = clean(l.replace(/^[|•·-]+|[|•·-]+$/g, ''));
    break;
  }

  // sections
  const summaryLines = (sections.summary || []).map((l) => l.trim());
  const summary = clean(splitBody(summaryLines).paragraph || summaryLines.map(stripBullet).join(' ')).slice(0, 1500);
  const skillBits = sections.skills ? parseSkills(sections.skills) : { technical: [], soft: [] };
  let technical = skillBits.technical;
  if (technical.length < 3) technical = uniqCI([...technical, ...scanVocabulary(text)]).slice(0, 60);
  const education = sections.education ? parseEducation(sections.education) : [];
  const experience = sections.experience ? parseExperience(sections.experience) : [];
  const projects = sections.projects ? parseProjects(sections.projects) : [];
  const certifications = sections.certifications ? listItems(sections.certifications) : [];
  const achievements = sections.achievements ? listItems(sections.achievements) : [];

  // experience total: from the dates when there are any, else from a stated "N years of experience"
  const months = monthsWorked(experience.map((e) => e._raw).filter(Boolean), now);
  let totalExperience = formatExperience(months);
  if (!totalExperience) {
    const stated = text.match(STATED_EXPERIENCE_RE);
    if (stated) totalExperience = `${stated[1]} ${Number(stated[1]) === 1 ? 'year' : 'years'}`;
  }
  if (!title && experience[0]?.position) title = experience[0].position;

  return {
    name,
    email,
    phone,
    location,
    title,
    linkedin: links.linkedin,
    github: links.github,
    portfolio: links.portfolio,
    professionalSummary: summary,
    totalExperience,
    skills: technical,
    softSkills: skillBits.soft,
    education,
    experience: experience.map(({ _raw, ...e }) => e),
    projects,
    certifications,
    achievements,
  };
};
