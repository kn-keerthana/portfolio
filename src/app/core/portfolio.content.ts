/**
 * Everything written on the site lives in this file.
 * Leave a value as '' or a list as [] and that line does not appear at all.
 */
export const profile = {
  name: 'Keerthana K N',
  /** Printed beside the initials on the resume. */
  role: 'BTech student',
  /** First screen. */
  hello: "BTech student in Bengaluru. I've taught machines to teach, to recommend things and to spot spam.",
  /** Top of the resume. */
  intro: 'I like getting AI to do something useful, then building the screen people use it on. So far: two AI agents that teach a course together, a recommender that works from plain sentences, and a gadget store in React.',
  /** A file in /public, portrait shape. Leave '' to hide it. */
  photo: 'keerthana.jpg',
  email: 'keerthanakn10@gmail.com',
  phone: '+91-6360528633',
  linkedin: 'https://www.linkedin.com/in/keerthanakn',
  github: 'https://github.com/kn-keerthana',
  /** A file in /public. Replace the file to update the download. */
  resumeFile: 'KeerthanaKN_Resume.pdf',
};

export interface EducationEntry { degree: string; college: string; school: string; years: string; cgpa: string; }
export const education: EducationEntry[] = [
  { degree: 'B.Tech in Information Technology', college: 'Alliance University, Bengaluru', school: 'Alliance School of Advanced Computing', years: 'Expected May 2027', cgpa: '8.5' },
];

export interface SkillGroup { name: string; skills: string[]; }
export const skillGroups: SkillGroup[] = [
  { name: 'Programming', skills: ['Python', 'JavaScript', 'SQL'] },
  { name: 'Frontend', skills: ['HTML', 'CSS', 'React', 'Angular'] },
  { name: 'AI and data', skills: ['AI/ML', 'Data analytics', 'Power BI', 'Tableau'] },
  { name: 'Backend', skills: ['FastAPI', 'MySQL'] },
  { name: 'Tools', skills: ['Git', 'Docker', 'Microsoft Azure'] },
];

export interface Project { title: string; stack: string[]; points: string[]; }
export const projects: Project[] = [
  {
    title: 'Agentic AI Teaching System',
    stack: ['Python', 'LangChain', 'Groq LLMs', 'Gradio', 'Multi-Agent Architecture', 'Prompt Engineering'],
    points: [
      'Designed a multi-agent system with distinct Instructor and Teaching Assistant agents, orchestrated via LangChain to collaboratively generate syllabi and deliver adaptive lesson content.',
      'Built a conversational teaching agent with persistent memory, enabling context-aware, multi-turn interactions that simulate a real tutoring session.',
      'Engineered role-based prompt templates for each agent role, improving response specificity and pedagogical structure across subjects.',
      'Migrated the LLM backend from OpenAI to Groq (LLaMA/Mixtral) due to API deprecation, maintaining full pipeline compatibility; resolved LangChain ecosystem dependency conflicts during migration.',
    ],
  },
  {
    title: 'LLM-Integrated Product Recommendation System',
    stack: ['Python', 'LangChain', 'SBERT/OpenAI Embeddings', 'FastAPI', 'Streamlit'],
    points: [
      'Engineered a hybrid recommendation engine combining collaborative and content-based filtering with LLM-powered semantic search via LangChain and SBERT/OpenAI embeddings.',
      'Deployed an end-to-end inference pipeline, with a FastAPI REST backend and Streamlit frontend, delivering ranked, context-aware product results from raw user queries.',
    ],
  },
  {
    title: 'Pocket: Gadget E-commerce Website',
    stack: ['React'],
    points: ['A frontend project: an online gadget store built in React, where you can browse products, fill a cart and go through checkout.'],
  },
  {
    title: 'Disease Prediction from Symptom Input',
    stack: ['Python', 'Scikit-learn', 'Random Forest', 'Decision Tree', 'Streamlit'],
    points: [
      'Built a multi-class disease classifier on 40+ symptom features; the Random Forest model achieved ~94% accuracy on held-out test data.',
      'Deployed a Streamlit web app for real-time symptom-to-diagnosis predictions, making the tool accessible without technical expertise.',
    ],
  },
  {
    title: 'Spam vs. Ham Email Detection',
    stack: ['Python', 'Scikit-learn', 'Naive Bayes', 'Logistic Regression', 'TF-IDF'],
    points: ['Developed a TF-IDF-based text classification pipeline with NLP preprocessing; Logistic Regression achieved ~98% precision on the spam class.'],
  },
  {
    title: 'Cinema Ticket Sales Analysis & Dashboard',
    stack: ['Python', 'Pandas', 'SQL', 'Power BI'],
    points: ['Performed end-to-end EDA on multi-year sales data; built an interactive Power BI dashboard visualizing revenue, occupancy rate, and genre KPIs.'],
  },
];

export interface Certification { title: string; from: string; }
export const certifications: Certification[] = [
  { title: 'Microsoft Azure AI Fundamentals (AZ-900)', from: '' },
  { title: 'Oracle Cloud Infrastructure 2025 AI Foundations Associate', from: '' },
  { title: 'Introduction to Machine Learning', from: 'NPTEL' },
  { title: 'Probability & Statistics for ML & Data Science', from: 'Coursera (DeepLearning.AI)' },
  { title: 'Regression Analysis', from: 'Coursera (Google)' },
  { title: 'Data Warehouse Fundamentals', from: 'Coursera (IBM)' },
  { title: 'Docker Fundamentals', from: 'Coursera' },
];

const bare = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '');
export const contacts = [
  { label: 'Email', text: profile.email, href: profile.email && `mailto:${profile.email}`, out: false },
  { label: 'Phone', text: profile.phone, href: profile.phone && `tel:${profile.phone.replace(/[^+\d]/g, '')}`, out: false },
  { label: 'LinkedIn', text: bare(profile.linkedin), href: profile.linkedin, out: true },
  { label: 'GitHub', text: bare(profile.github), href: profile.github, out: true },
].filter((c) => c.href);
