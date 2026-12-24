export interface ImageAsset {
  id: string;
  src: string;
  alt: string;
  base64: string | null;
  ext: string;
}

export interface Thought {
  text: string;
  html: string;
  duration: string | null;
}

export interface Citation {
  index: string | null;
  title: string;
  url: string;
  snippet: string;
}

export interface Attachment {
  name: string;
  type: string;
}

export interface Turn {
  role: 'user' | 'model';
  html: string;
  text: string;
  thought?: Thought;
  citations?: Citation[];
  attachments?: Attachment[];
}

export type ChatSource = 'gemini' | 'ai-mode';

export function getSourceLabel(source?: ChatSource): string {
  return source === 'ai-mode' ? 'Google AI Mode' : 'Gemini';
}

export interface ChatData {
  title: string;
  source?: ChatSource;
  turns: Turn[];
  images: ImageAsset[];
  error?: string;
}
