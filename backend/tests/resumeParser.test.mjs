// Run with:  npm run test:parser     (uses Node's built-in test runner, no extra packages)
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseResumeText } from '../src/services/resumeHeuristicParser.js';
import { extractResumeText, detectKind } from '../src/services/resumeTextExtractor.js';
import { normalizeParsed, applyParsedResume } from '../src/services/resumeParserService.js';

// "now" is fixed so experience totals do not change as the calendar moves (local time, 15 Dec 2026)
const NOW = new Date(2026, 11, 15);
const parse = (text) => parseResumeText(text, { now: NOW });

// ── 1. classic single-column resume: "Title | Company | dates" ───────────────
const CLASSIC = `RAHUL SHARMA
Full Stack Developer
Email: rahul.sharma@example.com | Phone: +91-9876543210 | Bangalore, Karnataka
LinkedIn: linkedin.com/in/rahulsharma | GitHub: github.com/rahulsharma

PROFESSIONAL SUMMARY
Experienced Full Stack Developer with 3+ years of experience building scalable web applications.

TECHNICAL SKILLS
• Languages: JavaScript, TypeScript, Python, Java
• Frontend: React, Redux, HTML5, CSS3, Tailwind CSS
• Backend: Node.js, Express.js, REST API, GraphQL
• Database: MongoDB, MySQL, PostgreSQL
• Tools: Git, Docker, AWS, Jenkins
Soft Skills: Communication, Teamwork, Leadership

WORK EXPERIENCE
Senior Software Engineer | Tech Solutions Pvt Ltd | Jan 2022 - Present
• Developed and maintained multiple web applications using React and Node.js
• Implemented microservices architecture improving system scalability by 40%
Software Developer | Digital Innovations | Jun 2020 - Dec 2021
• Built responsive web applications using React and Express.js
• Optimized database queries reducing response time by 30%

EDUCATION
Bachelor of Technology in Computer Science
ABC College of Engineering, Mumbai
2016 - 2020
CGPA: 8.5/10

PROJECTS
E-Commerce Platform
• Built full-stack e-commerce application with payment integration
• Technologies: React, Node.js, MongoDB, Stripe API
Task Management System
• Developed real-time task tracking application
• Technologies: React, Socket.io, Express, PostgreSQL

CERTIFICATIONS
• AWS Certified Developer - Associate
• MongoDB Certified Developer

ACHIEVEMENTS
• Employee of the Year 2023
`;

test('classic resume: contact details', () => {
  const r = parse(CLASSIC);
  assert.equal(r.name, 'Rahul Sharma');            // ALL CAPS name is tidied
  assert.equal(r.email, 'rahul.sharma@example.com');
  assert.equal(r.phone, '+919876543210');
  assert.equal(r.location, 'Bangalore, Karnataka');
  assert.equal(r.title, 'Full Stack Developer');
  assert.equal(r.linkedin, 'https://linkedin.com/in/rahulsharma');
  assert.equal(r.github, 'https://github.com/rahulsharma');
});

test('classic resume: summary and skills', () => {
  const r = parse(CLASSIC);
  assert.match(r.professionalSummary, /^Experienced Full Stack Developer/);
  for (const s of ['JavaScript', 'TypeScript', 'React', 'Tailwind CSS', 'Node.js', 'GraphQL', 'MongoDB', 'Docker', 'AWS']) assert.ok(r.skills.includes(s), `missing skill ${s}`);
  assert.deepEqual(r.softSkills, ['Communication', 'Teamwork', 'Leadership']);
  assert.ok(!r.skills.includes('Communication'), 'soft skill leaked into technical skills');
});

test('classic resume: experience', () => {
  const r = parse(CLASSIC);
  assert.equal(r.experience.length, 2);
  assert.deepEqual(
    { company: r.experience[0].company, position: r.experience[0].position, duration: r.experience[0].duration },
    { company: 'Tech Solutions Pvt Ltd', position: 'Senior Software Engineer', duration: 'Jan 2022 – Present' });
  assert.equal(r.experience[0].achievements.length, 2);
  assert.deepEqual(
    { company: r.experience[1].company, position: r.experience[1].position, duration: r.experience[1].duration },
    { company: 'Digital Innovations', position: 'Software Developer', duration: 'Jun 2020 – Dec 2021' });
  assert.equal(r.totalExperience, '6.6 years');    // Jun 2020 -> Dec 2026, the two jobs touch so nothing is double counted
});

test('classic resume: education, projects, certifications, achievements', () => {
  const r = parse(CLASSIC);
  assert.deepEqual(r.education, [{ degree: 'Bachelor of Technology in Computer Science', institution: 'ABC College of Engineering, Mumbai', year: '2016 – 2020', score: '8.5/10 CGPA' }]);
  assert.equal(r.projects.length, 2);
  assert.equal(r.projects[0].title, 'E-Commerce Platform');
  assert.deepEqual(r.projects[0].technologies, ['React', 'Node.js', 'MongoDB', 'Stripe API']);
  assert.match(r.projects[0].description, /full-stack e-commerce/);
  assert.deepEqual(r.projects[1].technologies, ['React', 'Socket.io', 'Express', 'PostgreSQL']);
  assert.deepEqual(r.certifications, ['AWS Certified Developer - Associate', 'MongoDB Certified Developer']);
  assert.deepEqual(r.achievements, ['Employee of the Year 2023']);
});

// ── 2. title on one line, company + dates on the next; no job-title line in the header ───
const TWO_LINE = `PRIYA PATEL
priya.patel@example.com
9123456780
Pune

OBJECTIVE
To obtain a challenging position in software testing.

EXPERIENCE
Software Test Engineer
Infosys Limited                                   Mar 2022 – Aug 2024
Pune
- Wrote and executed test cases
- Automated regression with Selenium

QA Intern
Wipro Technologies                                Jan 2021 – Jun 2021
- Assisted in manual testing

EDUCATION
M.Sc. Computer Science – Savitribai Phule Pune University, 2019 – 2021
B.Sc. Computer Science – Fergusson College, Pune, 2016 – 2019 (Percentage: 78%)

SKILLS
Java, Selenium, TestNG, SQL, JIRA, Postman

AWARDS
- Best Performer Q2 2023
`;

test('two-line job headings: title above, company and dates below', () => {
  const r = parse(TWO_LINE);
  assert.equal(r.phone, '9123456780');
  assert.equal(r.location, 'Pune');
  assert.match(r.professionalSummary, /software testing/);
  assert.equal(r.experience.length, 2);
  assert.deepEqual(
    { company: r.experience[0].company, position: r.experience[0].position, duration: r.experience[0].duration, bullets: r.experience[0].achievements.length },
    { company: 'Infosys Limited', position: 'Software Test Engineer', duration: 'Mar 2022 – Aug 2024', bullets: 2 });
  assert.equal(r.experience[0].description, '', 'the city line under the heading is not a description');
  assert.deepEqual({ company: r.experience[1].company, position: r.experience[1].position }, { company: 'Wipro Technologies', position: 'QA Intern' });
  assert.equal(r.totalExperience, '3 years');       // 30 + 6 months
  assert.equal(r.title, 'Software Test Engineer');  // falls back to the latest job
  assert.ok(r.skills.includes('Selenium') && r.skills.includes('Jira'));
  assert.deepEqual(r.achievements, ['Best Performer Q2 2023']);
});

test('one-line education entries with institution, location and percentage', () => {
  const r = parse(TWO_LINE);
  assert.deepEqual(r.education, [
    { degree: 'M.Sc. Computer Science', institution: 'Savitribai Phule Pune University', year: '2019 – 2021', score: '' },
    { degree: 'B.Sc. Computer Science', institution: 'Fergusson College, Pune', year: '2016 – 2019', score: '78%' },
  ]);
});

// ── 3. fresher: no experience, B.E. short form, school marks, labelled address ───────
const FRESHER = `Amit Kumar Singh
Mobile: +91 98765 43210
Email: amit.k.singh@example.in
Address: Sector 62, Noida, Uttar Pradesh

CAREER OBJECTIVE
Seeking an entry-level role in embedded systems.

EDUCATION
B.E. in Electronics and Communication, XYZ Institute of Technology    2020 - 2024
CGPA: 8.1
Class XII (CBSE) - Delhi Public School - 2020 - 88%
Class X (CBSE) - Delhi Public School - 2018 - 91%

PROJECTS
Smart Attendance System (Python, OpenCV)
Face-recognition based attendance.
Weather App | React, OpenWeather API | 2023
• Shows live weather

SKILLS
Python, C, C++, HTML, CSS

CERTIFICATIONS
Python for Everybody - Coursera
`;

test('fresher resume: no experience, school marks, parentheses in headings', () => {
  const r = parse(FRESHER);
  assert.equal(r.name, 'Amit Kumar Singh');
  assert.equal(r.phone, '+919876543210');
  assert.equal(r.email, 'amit.k.singh@example.in');
  assert.equal(r.location, 'Sector 62, Noida, Uttar Pradesh');
  assert.deepEqual(r.experience, []);
  assert.equal(r.totalExperience, '');
  assert.equal(r.title, '');
  assert.deepEqual(r.education, [
    { degree: 'B.E. in Electronics and Communication', institution: 'XYZ Institute of Technology', year: '2020 – 2024', score: '8.1 CGPA' },
    { degree: 'Class XII (CBSE)', institution: 'Delhi Public School', year: '2020', score: '88%' },
    { degree: 'Class X (CBSE)', institution: 'Delhi Public School', year: '2018', score: '91%' },
  ]);
  assert.deepEqual(r.projects.map((p) => p.title), ['Smart Attendance System', 'Weather App']);
  assert.deepEqual(r.projects[0].technologies, ['Python', 'OpenCV']);
  assert.deepEqual(r.projects[1].technologies, ['React', 'OpenWeather API']);
  assert.equal(r.projects[1].year, '2023');
  assert.deepEqual(r.skills, ['Python', 'C', 'C++', 'HTML', 'CSS']);
  assert.deepEqual(r.certifications, ['Python for Everybody - Coursera']);
});

// ── 4. quirks seen in real PDF text ──────────────────────────────────────────
const QUIRKS = `Neha Rao
+91  | neha.rao@example.com | LinkedIn
Professional Summary
Backend developer with 2 years+ experience in fintech.
Technical Skills
Languages: Java (Core), SQL, JavaScript, C
Frameworks & Libraries: Spring MVC, JSP, Servlets
Core Concepts: REST APIs, OOP, Data Masking, Secure
Systems
Backend: Node.js, Express.js, Middleware, JWT
Authentication, Authorization, RBAC
Professional Experience
Associate Java Developer April 2024 –
Acme Capital IT Pvt Ltd, Jodhpur, Rajasthan
● Designed REST APIs in Java and Spring MVC for investment workflows,
covering request validation, and data persistence.
● Resolved production issues and collaborated through Git, Maven, Jira, and
JUnit.
Key Projects
Data Sync Engine
● Built a sync engine,
Master data consistency.
Secure Module
● Added masking (PAN, mobile) and resolved issues
(insurance, permit, PUC) via email.
Timesheet Portal — Attendance System   |   React.js, Node.js
● Built payroll rules.
KEY ACHIEVEMENTS
● Shipped five production applications end-to-end.
Education
Master of Computer Applications (MCA) Nov 2022 – Nov 2024
JNV University, Jodhpur   CGPA: 8.22/10
7378207707
July 2026
`;

test('quirks: phone found in a footer is not glued to digits on the line above', () => {
  const r = parse(QUIRKS);
  assert.equal(r.phone, '7378207707');             // was "107378207707": "8.22/10" + newline + number
  assert.equal(r.email, 'neha.rao@example.com');
});

test('quirks: "Languages:" inside Skills is a label, not a new section; wrapped skills are re-joined', () => {
  const r = parse(QUIRKS);
  for (const s of ['Java', 'SQL', 'JavaScript', 'C', 'Spring MVC', 'JSP', 'REST APIs', 'OOP', 'Secure Systems', 'Node.js', 'JWT Authentication', 'Authorization', 'RBAC']) {
    assert.ok(r.skills.includes(s), `missing skill ${s}; got ${r.skills.join(', ')}`);
  }
  for (const wrong of ['Systems', 'Secure', 'Authentication', 'Java (Core)']) assert.ok(!r.skills.includes(wrong), `unexpected skill ${wrong}`);
});

test('quirks: a dangling "April 2024 –" is treated as ongoing; company loses its trailing city/state', () => {
  const r = parse(QUIRKS);
  assert.equal(r.experience.length, 1, `got ${JSON.stringify(r.experience.map((e) => e.position))}`);
  const e = r.experience[0];
  assert.deepEqual({ company: e.company, position: e.position, duration: e.duration }, { company: 'Acme Capital IT Pvt Ltd', position: 'Associate Java Developer', duration: 'April 2024 – Present' });
  assert.equal(e.achievements.length, 2, 'wrapped bullet lines must not become extra entries');
  assert.match(e.achievements[0], /request validation, and data persistence\.$/);
  assert.match(e.achievements[1], /Jira, and JUnit\.$/);
  assert.equal(r.totalExperience, '2.8 years');    // Apr 2024 -> Dec 2026 = 33 months = 2.75, rounded
});

test('quirks: wrapped bullet lines never start a new project; "KEY ACHIEVEMENTS" is recognised', () => {
  const r = parse(QUIRKS);
  assert.deepEqual(r.projects.map((p) => p.title), ['Data Sync Engine', 'Secure Module', 'Timesheet Portal – Attendance System']);
  assert.equal(r.projects[0].description, 'Built a sync engine, Master data consistency.');
  assert.equal(r.projects[1].description, 'Added masking (PAN, mobile) and resolved issues (insurance, permit, PUC) via email.');
  assert.deepEqual(r.projects[2].technologies, ['React.js', 'Node.js']);
  assert.deepEqual(r.achievements, ['Shipped five production applications end-to-end.']);
});

test('quirks: education score and institution', () => {
  const r = parse(QUIRKS);
  assert.deepEqual(r.education, [{ degree: 'Master of Computer Applications (MCA)', institution: 'JNV University, Jodhpur', year: 'Nov 2022 – Nov 2024', score: '8.22/10 CGPA' }]);
});

test('quirks: date glued to the end of the job title ("DeveloperJun 2023 – Present")', () => {
  const r = parse(`Sam Lee
sam.lee@example.com
PROFESSIONAL EXPERIENCE
8 Bit System Pvt Ltd — MERN Stack DeveloperJun 2023 – Present
Jaipur, India
•Owned delivery of apps,
React UI builds.
Appco Software — MERN Stack Developer InternJan 2023 – Jun 2023
•Assisted in building features.
`);
  assert.equal(r.experience.length, 2);
  assert.deepEqual(
    { company: r.experience[0].company, position: r.experience[0].position, duration: r.experience[0].duration, description: r.experience[0].description },
    { company: '8 Bit System Pvt Ltd', position: 'MERN Stack Developer', duration: 'Jun 2023 – Present', description: '' });
  assert.deepEqual(r.experience[0].achievements, ['Owned delivery of apps, React UI builds.']);
  assert.deepEqual({ company: r.experience[1].company, position: r.experience[1].position, duration: r.experience[1].duration }, { company: 'Appco Software', position: 'MERN Stack Developer Intern', duration: 'Jan 2023 – Jun 2023' });
});

// ── 5. small behaviours ──────────────────────────────────────────────────────
test('overlapping jobs are counted once', () => {
  const r = parse(`Al Bo
al.bo@example.com
EXPERIENCE
Engineer | A Pvt Ltd | Jan 2020 - Dec 2021
- x
Engineer | B Pvt Ltd | Jun 2021 - Present
- y
`);
  assert.equal(r.totalExperience, '7 years');      // Jan 2020 -> Dec 2026 = 84 months
});

test('phone: year ranges are not phone numbers; spaced Indian mobiles are', () => {
  assert.equal(parse('Jo Mo\njo@example.com\nWorked 2019 2020 2021 2022 2023\n').phone, '');
  assert.equal(parse('Jo Mo\njo@example.com\n98765 43210\n').phone, '9876543210');
  assert.equal(parse('Jo Mo\njo@example.com\n+1 (415) 555-2671\n').phone, '+14155552671');
});

test('email: next word glued to the address is cut off, but a valid long ending is never cut', () => {
  assert.equal(parse('Jo Mo\nEmail: jo.mo@gmail.comMobile: 9876543210\n').email, 'jo.mo@gmail.com');
  assert.equal(parse('Jo Mo\njo@company.technology\n').email, 'jo@company.technology');   // must not become jo@company.tech
  assert.equal(parse('Jo Mo\nJo.Mo@Example.CO.IN\n').email, 'jo.mo@example.co.in');
});

// PDFs made from web pages / some editors lose the bullet glyphs and use "Title, Company, City" headings
const NO_MARKERS = `Dev Patel
dev.patel@example.com
WORK EXPERIENCE
Senior Backend Engineer, Payments Corp Pvt Ltd, PuneMar 2022 – Present
Led migration of the settlement engine to event-driven microservices on Kafka, cutting reconciliation time by 45%.
Mentored four engineers and introduced contract testing across services.
Software Engineer, Ledger Labs, BengaluruJul 2019 – Feb 2022
Built REST APIs in Spring Boot serving 2M requests per day.
PROJECTS
Fraud Detection Service | Java, Spring Boot, Redis
Real-time scoring service that flags suspicious transactions within 80 ms.
Reduced false positives by 18% using rule tuning.
CERTIFICATIONS
AWS Certified Solutions Architect – Associate
Oracle Certified Professional, Java SE 11
`;

test('PDF text without bullet glyphs: comma headings, separate lines become bullets, short list lines stay separate', () => {
  const r = parse(NO_MARKERS);
  assert.deepEqual(
    r.experience.map((e) => ({ company: e.company, position: e.position, duration: e.duration, bullets: e.achievements.length })),
    [
      { company: 'Payments Corp Pvt Ltd', position: 'Senior Backend Engineer', duration: 'Mar 2022 – Present', bullets: 2 },
      { company: 'Ledger Labs', position: 'Software Engineer', duration: 'Jul 2019 – Feb 2022', bullets: 0 },   // a single sentence stays a description
    ]);
  assert.equal(r.experience[1].description, 'Built REST APIs in Spring Boot serving 2M requests per day.');
  assert.equal(r.projects[0].description, 'Real-time scoring service that flags suspicious transactions within 80 ms.');
  assert.deepEqual(r.projects[0].details, ['Reduced false positives by 18% using rule tuning.']);
  assert.deepEqual(r.certifications, ['AWS Certified Solutions Architect – Associate', 'Oracle Certified Professional, Java SE 11']);
});

test('no skills section: skills are found by scanning the text, and nothing is invented for empty fields', () => {
  const r = parse('Kim Ray\nkim@example.com\nBuilt apps with React and MongoDB on AWS.\n');
  assert.deepEqual(r.skills.sort(), ['AWS', 'MongoDB', 'React']);
  assert.deepEqual([r.education, r.experience, r.projects, r.certifications], [[], [], [], []]);
  assert.equal(r.location, '');
});

test('normalizeParsed: accepts the shapes an AI model returns and drops junk', () => {
  const n = normalizeParsed({
    name: ' Ann  Lee ', email: 'not-an-email', phone: 98765,
    skills: { technical: ['Go', 'Go', 'Rust'], soft: ['Teamwork'] },
    education: [{ degree: 'BSc', field: 'Maths', school: 'MIT', gpa: '3.9' }, {}],
    experience: [{ role: 'Dev', employer: 'Acme', responsibilities: ['did x'] }, { description: 'no company or title' }],
    projects: [{ name: 'P', tech: 'a, b' }, { description: 'no title' }],
    certifications: [{ name: 'AWS', issuer: 'Amazon' }, 'GCP'],
  });
  assert.equal(n.name, 'Ann Lee');
  assert.equal(n.email, '');
  assert.equal(n.phone, '98765');
  assert.deepEqual(n.skills, ['Go', 'Rust']);
  assert.deepEqual(n.softSkills, ['Teamwork']);
  assert.deepEqual(n.education, [{ degree: 'BSc in Maths', institution: 'MIT', year: '', score: '3.9' }]);
  assert.deepEqual(n.experience, [{ company: 'Acme', position: 'Dev', duration: '', description: '', achievements: ['did x'] }]);
  assert.deepEqual(n.projects, [{ title: 'P', description: '', details: [], technologies: ['a', 'b'], link: '' }]);
  assert.deepEqual(n.certifications, ['AWS - Amazon', 'GCP']);
});

test('applyParsedResume: fills details, keeps identity, never wipes with empty values', () => {
  const candidate = { name: 'Existing Name', email: 'x@example.com', phone: '', skills: ['Old'], location: 'Old City', title: '' };
  applyParsedResume(candidate, normalizeParsed({
    name: 'Other Name', email: 'other@example.com', phone: '9000000000', location: '', title: 'Dev',
    skills: ['New'], education: [{ degree: 'MCA', institution: 'Uni' }, { degree: 'Class XII' }],
  }));
  assert.equal(candidate.name, 'Existing Name');
  assert.equal(candidate.email, 'x@example.com');
  assert.equal(candidate.phone, '9000000000');      // empty phone gets filled
  assert.equal(candidate.location, 'Old City');     // parsed "" does not wipe it
  assert.equal(candidate.title, 'Dev');
  assert.deepEqual(candidate.skills, ['New']);
  assert.equal(candidate.degree, 'MCA');            // highest degree, not the school-level one
  assert.equal(candidate.collegeName, 'Uni');
});

// ── 6. reading files ─────────────────────────────────────────────────────────
test('file type is detected from content, not from the name', () => {
  assert.equal(detectKind(Buffer.from('%PDF-1.4 ...')), 'pdf');
  assert.equal(detectKind(Buffer.from([0x50, 0x4b, 0x03, 0x04, 0, 0])), 'docx');
  assert.equal(detectKind(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0, 0])), 'doc');
  assert.equal(detectKind(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0])), 'image');
  assert.equal(detectKind(Buffer.from('{\\rtf1 hi')), 'rtf');
  assert.equal(detectKind(Buffer.from('plain text')), 'text');
  assert.equal(detectKind(Buffer.from([1, 2, 0, 3])), 'binary');
});

test('unreadable files give a clear message instead of a crash', async () => {
  await assert.rejects(extractResumeText(Buffer.alloc(0)), /empty/i);
  await assert.rejects(extractResumeText(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 1, 2, 3])), /\.docx or PDF/);
  await assert.rejects(extractResumeText(Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3])), /Image resumes/);
  await assert.rejects(extractResumeText(Buffer.from([1, 2, 0, 3, 4])), /not supported/);
  await assert.rejects(extractResumeText(Buffer.from('%PDF-1.4 this is not a real pdf')), /Could not read this PDF/);
});

test('plain text and RTF are read', async () => {
  assert.match(await extractResumeText(Buffer.from('Jane Doe\njane@example.com\nSkills: Java, SQL, Docker, and many more things to read')), /Jane Doe\njane@example.com/);
  const rtf = '{\\rtf1\\ansi{\\fonttbl{\\f0 Arial;}}\\f0 Jane Doe\\par jane@example.com\\par Skills: Java, SQL and a lot more text here\\par}';
  const text = await extractResumeText(Buffer.from(rtf, 'latin1'));
  assert.match(text, /Jane Doe\njane@example\.com\nSkills: Java/);
});

// ───────────── job match analysis ─────────────
import { analyzeMatch, parseYears } from '../src/services/candidateMatchService.js';

test('match: skills and experience are weighed 70/30', () => {
  const cand = { skills: ['Java', 'Spring Boot', 'Redis'], totalExperience: '4 years' };
  const jd = { skills: ['Java', 'Spring Boot', 'Kafka', 'Docker'], experience: '8 years' };
  const r = analyzeMatch(cand, jd);
  assert.equal(r.matchScore, Math.round((0.5 * 0.7 + 0.5 * 0.3) * 100));
  assert.deepEqual(r.matchedSkills, ['Java', 'Spring Boot']);
  assert.deepEqual(r.missingSkills, ['Kafka', 'Docker']);
  assert.ok(r.concerns.some((c) => /Missing required skills/.test(c)));
  assert.ok(r.concerns.some((c) => /below the 8 years/.test(c)));
});

test('match: skills count fully when the JD gives no years; mentions in projects count', () => {
  const cand = { skills: ['Java'], projects: [{ title: 'X', technologies: ['Kafka'], description: 'built on C++ core' }] };
  const r = analyzeMatch(cand, { skills: ['java', 'kafka', 'c++'], experience: '' });
  assert.equal(r.matchScore, 100);
  assert.ok(r.recommendations.some((x) => /Confirm hands-on depth in kafka, c\+\+/.test(x)));
});

test('match: substrings do not match ("java" is not "javascript"); empty JD skills are rejected', () => {
  const r = analyzeMatch({ skills: ['JavaScript'] }, { skills: ['Java'] });
  assert.equal(r.matchScore, 0);
  assert.throws(() => analyzeMatch({}, { skills: [] }), /no skills/);
  assert.equal(parseYears('3-5 years'), 3);
  assert.equal(parseYears('fresher'), null);
});
