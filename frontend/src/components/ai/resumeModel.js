/**
 * One shape for the resume the Customizer shows, built from the candidate's saved profile
 * (GET /candidate/profile/:id) and, optionally, the AI-tailored version of it.
 */
const asText = (v) => (typeof v === 'string' ? v : v?.name || '');

export const buildResume = (candidate = {}, profile = null, tailoredResult = null) => {
  const p = profile || {};
  const base = {
    name: p.name || candidate.name || '',
    title: p.title || candidate.title || '',
    email: p.email || candidate.email || '',
    phone: p.phone || '',
    location: p.location || '',
    summary: p.professionalSummary || candidate.summary || '',
    skills: [...(p.skills?.technical || []), ...(p.skills?.soft || [])].filter(Boolean),
    experience: (p.experience || []).map((e) => ({
      position: e.position || e.role || '',
      company: e.company || '',
      duration: e.duration || '',
      bullets: [e.description, ...(e.achievements || [])].filter(Boolean),
    })),
    education: (p.education || []).map((e) => ({
      degree: e.degree || '',
      institution: e.institution || e.school || '',
      year: e.year || '',
      score: e.score || '',
    })),
    projects: (p.projects || []).map((x) => ({
      title: x.title || x.name || '',
      tech: x.technologies || x.tech || [],
      details: [x.description, ...(x.details || [])].filter(Boolean),
    })),
    certifications: (p.certifications || []).map(asText).filter(Boolean),
  };
  const t = tailoredResult?.tailored;
  if (!t) return base;
  return {
    ...base,
    title: t.headline || base.title,
    summary: t.summary || base.summary,
    skills: t.skills?.length ? t.skills : base.skills,
    experience: base.experience.map((e, i) => ({ ...e, bullets: t.experience?.[i]?.bullets?.length ? t.experience[i].bullets : e.bullets })),
  };
};
