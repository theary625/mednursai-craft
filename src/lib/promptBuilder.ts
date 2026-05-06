import type { WizardFields, Mode } from '@/types/wizard';

export function buildPrompt(mode: Mode, fields: WizardFields): string {
  const parts: string[] = [];

  if (fields.role) {
    parts.push(`You are a ${fields.role}${fields.experienceLevel ? ` with ${fields.experienceLevel}-level experience` : ''}.`);
  }

  if (fields.brandVoicePreset) {
    parts.push(`Use the "${fields.brandVoicePreset}" brand voice.`);
  }

  if (fields.topic) {
    parts.push(`\nTopic: ${fields.topic}`);
  }

  if (fields.audience) {
    parts.push(`Target Audience: ${fields.audience}`);
  }

  if (fields.goal) {
    parts.push(`Goal: ${fields.goal}`);
  }

  if (fields.context) {
    parts.push(`Background Context: ${fields.context}`);
  }

  if (fields.constraints) {
    parts.push(`\nConstraints: ${fields.constraints}`);
  }

  if (fields.avoid) {
    parts.push(`Avoid: ${fields.avoid}`);
  }

  if (fields.medicalDisclaimer) {
    parts.push(`IMPORTANT: Include appropriate medical disclaimers. This content is for educational purposes only and should not replace professional medical advice.`);
  }

  if (fields.outputFormat) {
    parts.push(`\nOutput Format: ${fields.outputFormat}`);
  }

  if (fields.length) {
    parts.push(`Length: ${fields.length}`);
  }

  if (fields.tone) {
    parts.push(`Tone: ${fields.tone}`);
  }

  if (fields.targetLanguage) {
    parts.push(`Target Language: ${fields.targetLanguage}`);
  }

  if (fields.cta) {
    parts.push(`Include this call to action: ${fields.cta}`);
  }

  if (mode === 'text-to-image' || mode === 'text-to-video') {
    parts.push(`\nThis is for ${mode === 'text-to-image' ? 'image' : 'video'} generation.`);
  }

  return parts.join('\n');
}

export function formatForMidjourney(prompt: string): string {
  const lines = prompt.split('\n').filter(l => l.trim());
  const core = lines.slice(0, 5).join(', ');
  return `/imagine prompt: ${core} --v 6 --ar 16:9`;
}

export function formatForVeo(prompt: string): string {
  const lines = prompt.split('\n').filter(l => l.trim());
  return lines.slice(0, 5).join('. ') + ' --style cinematic --duration 10s';
}

export function openInChatGPT(prompt: string) {
  const encoded = encodeURIComponent(prompt);
  window.open(`https://chat.openai.com/?q=${encoded}`, '_blank');
}

export function openInClaude(prompt: string) {
  const encoded = encodeURIComponent(prompt);
  window.open(`https://claude.ai/new?q=${encoded}`, '_blank');
}
