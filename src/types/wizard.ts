export type Mode =
  | 'marketing' | 'ads' | 'longform' | 'email'
  | 'text-to-image' | 'text-to-video'
  | 'patient-education' | 'course-curriculum'
  | 'translation' | 'customer-support'
  | 'prompt-engineer';

export interface WizardFields {
  // Delegation
  role: string;
  experienceLevel: string;
  brandVoicePreset: string;
  // Description
  topic: string;
  audience: string;
  goal: string;
  context: string;
  // Discernment
  constraints: string;
  avoid: string;
  medicalDisclaimer: boolean;
  // Diligence
  outputFormat: string;
  length: string;
  tone: string;
  targetLanguage: string;
  cta: string;
}

export const defaultWizardFields: WizardFields = {
  role: '',
  experienceLevel: '',
  brandVoicePreset: '',
  topic: '',
  audience: '',
  goal: '',
  context: '',
  constraints: '',
  avoid: '',
  medicalDisclaimer: false,
  outputFormat: '',
  length: '',
  tone: '',
  targetLanguage: 'english',
  cta: '',
};

export const MODES: { key: Mode; icon: string }[] = [
  { key: 'prompt-engineer', icon: 'Wand2' },
  { key: 'marketing', icon: 'Megaphone' },
  { key: 'ads', icon: 'Zap' },
  { key: 'longform', icon: 'FileText' },
  { key: 'email', icon: 'Mail' },
  { key: 'text-to-image', icon: 'Image' },
  { key: 'text-to-video', icon: 'Video' },
  { key: 'patient-education', icon: 'Heart' },
  { key: 'course-curriculum', icon: 'BookOpen' },
  { key: 'translation', icon: 'Languages' },
  { key: 'customer-support', icon: 'Headphones' },
];

export const ROLES = [
  'Marketing Specialist', 'Nursing Instructor', 'Content Writer',
  'Medical Educator', 'Graphic Designer', 'Video Producer',
  'Customer Support Agent', 'Course Developer', 'Translator',
];

export const OUTPUT_FORMATS = [
  'paragraph', 'bullet-list', 'table', 'script', 'social-post',
  'email', 'lesson-plan', 'quiz', 'infographic-text', 'video-script',
];

export const TONES = [
  'professional', 'friendly', 'academic', 'conversational', 'empathetic', 'authoritative',
];

export const LENGTHS = ['short', 'medium', 'long'];

export const TARGET_LANGUAGES = ['english', 'khmer', 'bilingual'];
