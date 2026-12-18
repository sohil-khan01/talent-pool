import { Schema, model } from 'mongoose';

const candidateSchema = new Schema(
  {
    name:  { type: String, required: true },
    email: { type: String, required: true, unique: true },
    phone: { type: String, default: '' },

    // ── File paths (stored on disk under backend/uploads/) ────────────────
    profileImagePath: { type: String, default: null }, // e.g. uploads/profiles/abc.webp
    resumePath:       { type: String, default: null }, // e.g. uploads/resumes/abc.pdf
    resumeFileName:   { type: String, default: '' },
    resumeFileType:   { type: String, default: '' },

    // ── Candidate metadata ─────────────────────────────────────────────────
    source: {
      type: String,
      enum: ['REFERRAL','DIRECT_APPLY','LINKEDIN_SOURCED','JOB_PORTAL','CAMPUS_HIRE','AGENCY','INTERNAL_TRANSFER'],
      default: 'DIRECT_APPLY',
    },
    threadType: {
      type: String,
      enum: ['ACTIVE', 'PASSIVE'],
      default: 'ACTIVE',
    },

    // ── Details read from the resume ───────────────────────────────────────
    title:           { type: String, default: '' }, // current / latest role, e.g. "Full Stack Developer"
    location:        { type: String, default: '' },
    linkedin:        { type: String, default: '' },
    github:          { type: String, default: '' },
    portfolio:       { type: String, default: '' },
    totalExperience: { type: String, default: '' }, // e.g. "3.5 years"

    // ── Education ──────────────────────────────────────────────────────────
    collegeName:   { type: String, default: '' },
    degree:        { type: String, default: '' },
    branch:        { type: String, default: '' },
    yearOfPassing: { type: Date,   default: null },

    education: [
      {
        degree:           String,
        institution:      String,
        year:             String, // "2020" or "2016 - 2020" (free text from the resume)
        score:            String, // "8.5/10 CGPA", "85%"
        yearOfCompletion: Date,   // legacy field, still read if present
      },
    ],

    // ── Experience & Projects ─────────────────────────────────────────────
    experience: [
      {
        company:      String,
        position:     String,
        duration:     String,
        description:  String,
        achievements: [String],
      },
    ],
    projects: [
      {
        title:        String,
        description:  String,
        details:      [String],
        technologies: [String],
        link:         String,
      },
    ],

    // ── Skills & Summary ──────────────────────────────────────────────────
    skills:              [String], // technical skills
    softSkills:          [String],
    professionalSummary: { type: String, default: '' },
    certifications:      [String],
    achievements:        [String],

    isMember: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Candidate = model('Candidate', candidateSchema);
