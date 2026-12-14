/**
 * Job description reading: text (or PDF / DOCX / TXT file) -> { title, optimizedDescription, skills, experience }.
 * Groq AI is used when a real GROQ_API_KEY is set; otherwise, or when the AI call fails, a rule-based
 * reader finds the title, the skills (from a technology list) and the years of experience.
 */
import { isAiConfigured, askGroqJson } from './resumeParserService.js';

const JD_PROMPT = `You read job descriptions. Reply with ONE JSON object and nothing else, with exactly these keys:
{
  "title": "job title, e.g. Senior Java Developer",
  "optimizedDescription": "the same job description rewritten as clean plain text with short sections (About the role, Responsibilities, Requirements, Nice to have), nothing invented",
  "skills": ["required technical skills, one short item each, e.g. Java, Spring Boot, MySQL"],
  "experience": "years of experience asked for, e.g. 3+ years, or an empty string"
}`;

// Canonical spelling -> what to look for. Matching is case-insensitive and whole-word.
const TECH = [
  'JavaScript', 'TypeScript', 'Java', 'Python', 'C++', 'C#', 'Golang', 'Rust', 'Kotlin', 'Swift', 'PHP', 'Ruby', 'Scala',
  'React', 'React Native', 'Angular', 'Vue.js', 'Next.js', 'Redux', 'HTML', 'CSS', 'Sass', 'Tailwind CSS', 'Bootstrap', 'jQuery',
  'Node.js', 'Express.js', 'NestJS', 'Spring Boot', 'Spring', 'Hibernate', 'Django', 'Flask', 'FastAPI', '.NET', 'ASP.NET', 'Laravel',
  'MongoDB', 'MySQL', 'PostgreSQL', 'SQL', 'NoSQL', 'Oracle', 'SQL Server', 'Redis', 'Elasticsearch', 'Cassandra', 'DynamoDB', 'Firebase',
  'REST API', 'GraphQL', 'gRPC', 'Microservices', 'Kafka', 'RabbitMQ', 'WebSocket',
  'AWS', 'Azure', 'GCP', 'Docker', 'Kubernetes', 'Terraform', 'Ansible', 'Jenkins', 'CI/CD', 'GitHub Actions', 'Git', 'Linux', 'Nginx', 'Prometheus', 'Grafana',
  'Machine Learning', 'Deep Learning', 'TensorFlow', 'PyTorch', 'Pandas', 'NumPy', 'NLP', 'Data Science', 'Power BI', 'Tableau', 'Spark', 'Hadoop',
  'Selenium', 'Jest', 'JUnit', 'Postman', 'Cypress', 'Agile', 'Scrum', 'Jira', 'Figma', 'OAuth', 'JWT', 'DevOps', 'MERN',
];
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const tech = TECH.map((name) => ({ name, re: new RegExp(`(^|[^A-Za-z0-9+#])${escapeRe(name)}(?![A-Za-z0-9+#])`, 'i') }));

export const findSkills = (text) => {
  const found = tech.filter((t) => t.re.test(text)).map((t) => t.name);
  // "Spring Boot" already says "Spring", "React Native" says "React" ...
  return found.filter((name) => !found.some((other) => other !== name && other.toLowerCase().startsWith(`${name.toLowerCase()} `)));
};

export const findExperience = (text) => {
  const m = text.match(/(\d{1,2})\s*(\+)?\s*(?:-|to|–)?\s*(\d{1,2})?\s*\+?\s*(?:years?|yrs?)/i);
  if (!m) return '';
  return m[3] ? `${m[1]}-${m[3]} years` : `${m[1]}${m[2] ? '+' : ''} years`;
};

const firstLine = (text) => text.split(/\r?\n/).map((l) => l.trim()).find(Boolean)?.slice(0, 100) || 'Job Description';

const cleanList = (v) => [...new Set((Array.isArray(v) ? v : []).map((s) => String(s ?? '').trim()).filter(Boolean))].slice(0, 40);

export const readJobDescription = async (rawJd) => {
  const rules = {
    title: firstLine(rawJd),
    optimizedDescription: rawJd,
    skills: findSkills(rawJd),
    experience: findExperience(rawJd),
  };
  if (!isAiConfigured()) return { ...rules, parsedBy: 'rules' };
  try {
    const ai = await askGroqJson(JD_PROMPT, rawJd.slice(0, 20000));
    const skills = cleanList(ai.skills);
    return {
      title: String(ai.title || '').trim().slice(0, 100) || rules.title,
      optimizedDescription: String(ai.optimizedDescription || '').trim() || rules.optimizedDescription,
      skills: skills.length ? skills : rules.skills,
      experience: String(ai.experience || '').trim().slice(0, 40) || rules.experience,
      parsedBy: 'ai',
    };
  } catch (err) {
    console.warn(`JD AI reading failed (${err.response?.status || err.message}); using the rule-based reader.`);
    return { ...rules, parsedBy: 'rules' };
  }
};
