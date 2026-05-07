import React, { createContext, useContext, useState, useCallback } from 'react';

type Language = 'km' | 'en';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const translations: Record<string, Record<Language, string>> = {
  // App
  'app.title': { km: 'MednurseAI Studio', en: 'MednurseAI Studio' },
  'app.subtitle': { km: 'កម្មវិធីបង្កើត Prompt', en: 'Prompt Generator' },
  
  // Modes
  'mode.marketing': { km: 'ទីផ្សារ', en: 'Marketing' },
  'mode.ads': { km: 'ការផ្សាយពាណិជ្ជកម្ម', en: 'Ads' },
  'mode.longform': { km: 'អត្ថបទវែង', en: 'Long-form Writing' },
  'mode.email': { km: 'អ៊ីមែល', en: 'Email' },
  'mode.text-to-image': { km: 'អត្ថបទទៅរូបភាព', en: 'Text-to-Image' },
  'mode.text-to-video': { km: 'អត្ថបទទៅវីដេអូ', en: 'Text-to-Video' },
  'mode.patient-education': { km: 'ការអប់រំអ្នកជំងឺ', en: 'Patient Education' },
  'mode.course-curriculum': { km: 'កម្មវិធីសិក្សា', en: 'Course Curriculum' },
  'mode.translation': { km: 'ការបកប្រែ', en: 'Translation' },
  'mode.customer-support': { km: 'ជំនួយអតិថិជន', en: 'Customer Support' },
  'mode.prompt-engineer': { km: 'វិស្វករ Prompt', en: 'Prompt Engineer' },
  
  // Wizard panels
  'wizard.delegation': { km: 'ការផ្ទេរ', en: 'Delegation' },
  'wizard.delegation.desc': { km: 'កំណត់តួនាទី និងម៉ាកយីហោ', en: 'Define role & brand voice' },
  'wizard.description': { km: 'ការពិពណ៌នា', en: 'Description' },
  'wizard.description.desc': { km: 'ប្រធានបទ ទស្សនិកជន គោលដៅ', en: 'Topic, audience, goal' },
  'wizard.discernment': { km: 'ការវិនិច្ឆ័យ', en: 'Discernment' },
  'wizard.discernment.desc': { km: 'កម្រិត និងការអនុលោម', en: 'Constraints & compliance' },
  'wizard.diligence': { km: 'ភាពឧស្សាហ៍ព្យាយាម', en: 'Diligence' },
  'wizard.diligence.desc': { km: 'ទម្រង់ ពន្លឺ និងភាសា', en: 'Format, tone & language' },
  
  // Fields
  'field.role': { km: 'តួនាទី', en: 'Role' },
  'field.experience': { km: 'កម្រិតបទពិសោធន៍', en: 'Experience Level' },
  'field.brandVoice': { km: 'សម្លេងម៉ាកយីហោ', en: 'Brand Voice' },
  'field.topic': { km: 'ប្រធានបទ', en: 'Topic' },
  'field.audience': { km: 'ទស្សនិកជន', en: 'Target Audience' },
  'field.goal': { km: 'គោលដៅ', en: 'Goal / Objective' },
  'field.context': { km: 'បរិបទ', en: 'Background Context' },
  'field.constraints': { km: 'កម្រិត', en: 'Constraints' },
  'field.avoid': { km: 'ត្រូវជៀសវាង', en: 'Things to Avoid' },
  'field.medicalDisclaimer': { km: 'បដិសេធន៍វេជ្ជសាស្ត្រ', en: 'Medical Disclaimer' },
  'field.outputFormat': { km: 'ទម្រង់លទ្ធផល', en: 'Output Format' },
  'field.length': { km: 'ប្រវែង', en: 'Length' },
  'field.tone': { km: 'សម្លេង', en: 'Tone' },
  'field.targetLanguage': { km: 'ភាសាគោលដៅ', en: 'Target Language' },
  'field.cta': { km: 'សកម្មភាពហៅ', en: 'Call to Action' },
  
  // Actions
  'action.copy': { km: 'ចម្លង', en: 'Copy' },
  'action.chatgpt': { km: 'បើកក្នុង ChatGPT', en: 'Open in ChatGPT' },
  'action.claude': { km: 'បើកក្នុង Claude', en: 'Open in Claude' },
  'action.midjourney': { km: 'ចម្លងសម្រាប់ Midjourney', en: 'Copy for Midjourney' },
  'action.veo': { km: 'ចម្លងសម្រាប់ Veo', en: 'Copy for Veo' },
  'action.tryNow': { km: 'សាកល្បងឥឡូវ', en: 'Try it now' },
  'action.save': { km: 'រក្សាទុកក្នុងបណ្ណាល័យ', en: 'Save to Library' },
  
  // Nav
  'nav.library': { km: 'បណ្ណាល័យ', en: 'Library' },
  'nav.settings': { km: 'ការកំណត់', en: 'Settings' },
  'nav.login': { km: 'ចូល', en: 'Sign In' },
  'nav.logout': { km: 'ចាកចេញ', en: 'Sign Out' },
  
  // Library
  'library.title': { km: 'បណ្ណាល័យ Prompt', en: 'Prompt Library' },
  'library.search': { km: 'ស្វែងរក...', en: 'Search...' },
  'library.template': { km: 'គំរូ', en: 'Template' },
  'library.noResults': { km: 'មិនមានលទ្ធផល', en: 'No results found' },
  
  // Settings
  'settings.title': { km: 'ការកំណត់', en: 'Settings' },
  'settings.profile': { km: 'ប្រវត្តិរូប', en: 'Profile' },
  'settings.brandVoice': { km: 'សម្លេងម៉ាកយីហោ', en: 'Brand Voice' },
  'settings.brandPresets': { km: 'សម្លេងម៉ាកយីហោ', en: 'Brand Voice Presets' },
  'settings.glossary': { km: 'វចនានុក្រម', en: 'Glossary' },
  'settings.team': { km: 'សមាជិកក្រុម', en: 'Team' },
  
  // Experience levels
  'exp.junior': { km: 'កម្រិតទាប', en: 'Junior' },
  'exp.mid': { km: 'កម្រិតមធ្យម', en: 'Mid' },
  'exp.senior': { km: 'កម្រិតខ្ពស់', en: 'Senior' },
  'exp.expert': { km: 'អ្នកជំនាញ', en: 'Expert' },
  
  // Prompt
  'prompt.generated': { km: 'Prompt ដែលបានបង្កើត', en: 'Generated Prompt' },
  'prompt.english': { km: 'ជាភាសាអង់គ្លេស', en: 'In English' },
  'prompt.khmer': { km: 'ជាភាសាខ្មែរ', en: 'In Khmer' },
  'prompt.empty': { km: 'សូមបំពេញវាលខាងលើ...', en: 'Fill in the fields above...' },

  // Auth
  'auth.signInGoogle': { km: 'ចូលដោយប្រើ Google', en: 'Sign in with Google' },
  'auth.signInEmail': { km: 'ចូលដោយអ៊ីមែល', en: 'Sign in with Email' },
  'auth.email': { km: 'អ៊ីមែល', en: 'Email' },
  'auth.password': { km: 'ពាក្យសម្ងាត់', en: 'Password' },
  'auth.signUp': { km: 'ចុះឈ្មោះ', en: 'Sign Up' },
  'auth.signIn': { km: 'ចូល', en: 'Sign In' },
  'auth.noAccount': { km: 'មិនមានគណនី?', en: "Don't have an account?" },
  'auth.hasAccount': { km: 'មានគណនីរួចហើយ?', en: 'Already have an account?' },
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>('km');

  const t = useCallback((key: string) => {
    return translations[key]?.[language] ?? key;
  }, [language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
