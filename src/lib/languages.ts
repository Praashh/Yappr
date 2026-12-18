export interface Language {
  code: string;
  name: string;
  flag: string;
  /** BCP 47 voice tag for browser speechSynthesis */
  voice: string;
}

export const LANGUAGES: Language[] = [
  { code: "en", name: "English", flag: "\u{1F1EC}\u{1F1E7}", voice: "en-US" },
  { code: "hi", name: "Hindi", flag: "\u{1F1EE}\u{1F1F3}", voice: "hi-IN" },
  { code: "bn", name: "Bengali", flag: "\u{1F1EE}\u{1F1F3}", voice: "bn-IN" },
  { code: "mr", name: "Marathi", flag: "\u{1F1EE}\u{1F1F3}", voice: "mr-IN" },
  { code: "ta", name: "Tamil", flag: "\u{1F1EE}\u{1F1F3}", voice: "ta-IN" },
  { code: "te", name: "Telugu", flag: "\u{1F1EE}\u{1F1F3}", voice: "te-IN" },
  { code: "gu", name: "Gujarati", flag: "\u{1F1EE}\u{1F1F3}", voice: "gu-IN" },
  { code: "kn", name: "Kannada", flag: "\u{1F1EE}\u{1F1F3}", voice: "kn-IN" },
  { code: "ml", name: "Malayalam", flag: "\u{1F1EE}\u{1F1F3}", voice: "ml-IN" },
  { code: "pa", name: "Punjabi", flag: "\u{1F1EE}\u{1F1F3}", voice: "pa-IN" },
  { code: "ur", name: "Urdu", flag: "\u{1F1EE}\u{1F1F3}", voice: "ur-IN" },
  { code: "es", name: "Spanish", flag: "\u{1F1EA}\u{1F1F8}", voice: "es-ES" },
  { code: "fr", name: "French", flag: "\u{1F1EB}\u{1F1F7}", voice: "fr-FR" },
  { code: "de", name: "German", flag: "\u{1F1E9}\u{1F1EA}", voice: "de-DE" },
  { code: "ja", name: "Japanese", flag: "\u{1F1EF}\u{1F1F5}", voice: "ja-JP" },
  { code: "pt", name: "Portuguese", flag: "\u{1F1E7}\u{1F1F7}", voice: "pt-BR" },
  { code: "ar", name: "Arabic", flag: "\u{1F1F8}\u{1F1E6}", voice: "ar-SA" },
];

export const LANGUAGE_CODES = LANGUAGES.map((l) => l.code);

export function getLanguage(code: string): Language | undefined {
  return LANGUAGES.find((l) => l.code === code);
}

export function getLanguageName(code: string): string {
  return getLanguage(code)?.name ?? code;
}

export function getVoice(code: string): string {
  return getLanguage(code)?.voice ?? "en-US";
}
