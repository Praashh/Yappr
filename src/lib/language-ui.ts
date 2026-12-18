"use client";

import { useEffect } from "react";

export const DISPLAY_FONT = "'Anybody', 'Arial Black', sans-serif";

export interface LanguageUI {
  id: string;
  en: string;
  name: string;
  hi: string;
  font: string;
  dir: "ltr" | "rtl";
  tap: string;
  listen: string;
  play: string;
  sampleLines: string[];
}

export const LANGUAGES_UI: LanguageUI[] = [
  {
    id: "en",
    en: "English",
    name: "English",
    hi: "Hello",
    font: DISPLAY_FONT,
    dir: "ltr",
    tap: "Tap to speak",
    listen: "Listening",
    play: "Translation",
    sampleLines: [
      "Excuse me, where is the station?",
      "It’s five minutes from here, on the left.",
      "Thank you very much!",
      "You’re welcome. Have a good trip!",
    ],
  },
  {
    id: "hi",
    en: "Hindi",
    name: "हिन्दी",
    hi: "नमस्ते",
    font: "'Baloo 2', 'Kohinoor Devanagari', 'Nirmala UI', sans-serif",
    dir: "ltr",
    tap: "बोलने के लिए टैप करें",
    listen: "सुन रहे हैं",
    play: "अनुवाद",
    sampleLines: [
      "माफ़ कीजिए, स्टेशन कहाँ है?",
      "यहाँ से पाँच मिनट दूर है, बाईं तरफ़।",
      "बहुत-बहुत धन्यवाद!",
      "कोई बात नहीं। आपकी यात्रा शुभ हो!",
    ],
  },
  {
    id: "bn",
    en: "Bengali",
    name: "বাংলা",
    hi: "নমস্কার",
    font: "'Noto Sans Bengali', 'Hind Siliguri', sans-serif",
    dir: "ltr",
    tap: "বলতে ট্যাপ করুন",
    listen: "শুনছি",
    play: "অনুবাদ",
    sampleLines: [
      "মাফ করবেন, স্টেশনটা কোথায়?",
      "এখান থেকে পাঁচ মিনিট দূরে, বাঁ দিকে।",
      "অনেক ধন্যবাদ!",
      "কোনো ব্যাপার নয়। আপনার যাত্রা শুভ হোক!",
    ],
  },
  {
    id: "mr",
    en: "Marathi",
    name: "मराठी",
    hi: "नमस्कार",
    font: "'Baloo 2', 'Kohinoor Devanagari', 'Nirmala UI', sans-serif",
    dir: "ltr",
    tap: "बोलण्यासाठी टॅप करा",
    listen: "ऐकत आहे",
    play: "भाषांतर",
    sampleLines: [
      "माफ करा, स्टेशन कुठे आहे?",
      "इथून पाच मिनिटांवर आहे, डाव्या बाजूला.",
      "खूप खूप धन्यवाद!",
      "काही हरकत नाही. तुमचा प्रवास सुखकर होवो!",
    ],
  },
  {
    id: "ta",
    en: "Tamil",
    name: "தமிழ்",
    hi: "வணக்கம்",
    font: "'Noto Sans Tamil', 'Latha', sans-serif",
    dir: "ltr",
    tap: "பேசத் தட்டவும்",
    listen: "கேட்கிறேன்",
    play: "மொழிபெயர்ப்பு",
    sampleLines: [
      "மன்னிக்கவும், ரயில் நிலையம் எங்கே உள்ளது?",
      "இங்கிருந்து ஐந்து நிமிடம், இடது பக்கம்.",
      "மிக்க நன்றி!",
      "பரவாயில்லை. இனிய பயணம்!",
    ],
  },
  {
    id: "te",
    en: "Telugu",
    name: "తెలుగు",
    hi: "నమస్కారం",
    font: "'Noto Sans Telugu', 'Gautami', sans-serif",
    dir: "ltr",
    tap: "మాట్లాడటానికి నొక్కండి",
    listen: "వింటున్నాను",
    play: "అనువాదం",
    sampleLines: [
      "క్షమించండి, స్టేషన్ ఎక్కడ ఉంది?",
      "ఇక్కడి నుండి ఐదు నిమిషాలు, ఎడమ వైపున.",
      "చాలా ధన్యవాదాలు!",
      "పర్వాలేదు. శుభ ప్రయాణం!",
    ],
  },
  {
    id: "gu",
    en: "Gujarati",
    name: "ગુજરાતી",
    hi: "નમસ્તે",
    font: "'Noto Sans Gujarati', 'Shruti', sans-serif",
    dir: "ltr",
    tap: "બોલવા માટે ટૅપ કરો",
    listen: "સાંભળી રહ્યો છું",
    play: "અનુવાદ",
    sampleLines: [
      "માફ કરશો, સ્ટેશન ક્યાં છે?",
      "અહીંથી પાંચ મિનિટ દૂર છે, ડાબી બાજુ.",
      "ખૂબ ખૂબ આભાર!",
      "કોઈ વાંધો નહીં. તમારી મુસાફરી શુભ રહે!",
    ],
  },
  {
    id: "kn",
    en: "Kannada",
    name: "ಕನ್ನಡ",
    hi: "ನಮಸ್ಕಾರ",
    font: "'Noto Sans Kannada', 'Tunga', sans-serif",
    dir: "ltr",
    tap: "ಮಾತನಾಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ",
    listen: "ಕೇಳುತ್ತಿದ್ದೇನೆ",
    play: "ಅನುವಾದ",
    sampleLines: [
      "ಕ್ಷಮಿಸಿ, ನಿಲ್ದಾಣ ಎಲ್ಲಿದೆ?",
      "ಇಲ್ಲಿಂದ ಐದು ನಿಮಿಷದ ದೂರದಲ್ಲಿದೆ, ಎಡಭಾಗದಲ್ಲಿ.",
      "ತುಂಬಾ ಧನ್ಯವಾದಗಳು!",
      "ಪರವಾಗಿಲ್ಲ. ಶುಭ ಪ್ರಯಾಣ!",
    ],
  },
  {
    id: "ml",
    en: "Malayalam",
    name: "മലയാളം",
    hi: "നമസ്കാരം",
    font: "'Noto Sans Malayalam', 'Kartika', sans-serif",
    dir: "ltr",
    tap: "സംസാരിക്കാൻ ടാപ്പ് ചെയ്യുക",
    listen: "കേൾക്കുന്നു",
    play: "വിവർത്തനം",
    sampleLines: [
      "ക്ഷമിക്കണം, സ്റ്റേഷൻ എവിടെയാണ്?",
      "ഇവിടെ നിന്ന് അഞ്ച് മിനിറ്റ് ദൂരെയാണ്, ഇടതുവശത്ത്.",
      "വളരെ നന്ദി!",
      "സാരമില്ല. ശുഭയാത്ര!",
    ],
  },
  {
    id: "pa",
    en: "Punjabi",
    name: "ਪੰਜਾਬੀ",
    hi: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ",
    font: "'Noto Sans Gurmukhi', 'Raavi', sans-serif",
    dir: "ltr",
    tap: "ਬੋਲਣ ਲਈ ਟੈਪ ਕਰੋ",
    listen: "ਸੁਣ ਰਿਹਾ ਹਾਂ",
    play: "ਅਨੁਵਾਦ",
    sampleLines: [
      "ਮਾਫ਼ ਕਰਨਾ, ਸਟੇਸ਼ਨ ਕਿੱਥੇ ਹੈ?",
      "ਇੱਥੋਂ ਪੰਜ ਮਿੰਟ ਦੂਰ ਹੈ, ਖੱਬੇ ਪਾਸੇ।",
      "ਬਹੁਤ-ਬਹੁਤ ਧੰਨਵਾਦ!",
      "ਕੋਈ ਗੱਲ ਨਹੀਂ। ਤੁਹਾਡਾ ਸਫ਼ਰ ਸ਼ੁਭ ਹੋਵੇ!",
    ],
  },
  {
    id: "ur",
    en: "Urdu",
    name: "اردو",
    hi: "السلام علیکم",
    font: "'Noto Nastaliq Urdu', 'Baloo Bhaijaan 2', sans-serif",
    dir: "rtl",
    tap: "بولنے کے لیے ٹیپ کریں",
    listen: "سن رہا ہوں",
    play: "ترجمہ",
    sampleLines: [
      "معاف کیجیے، اسٹیشن کہاں ہے؟",
      "یہاں سے پانچ منٹ کی دوری پر ہے، بائیں طرف۔",
      "بہت بہت شکریہ!",
      "کوئی بات نہیں۔ آپ کا سفر بخیر ہو!",
    ],
  },
  {
    id: "es",
    en: "Spanish",
    name: "Español",
    hi: "Hola",
    font: DISPLAY_FONT,
    dir: "ltr",
    tap: "Toca para hablar",
    listen: "Escuchando",
    play: "Traducción",
    sampleLines: [
      "Disculpe, ¿dónde está la estación?",
      "Está a cinco minutos de aquí, a la izquierda.",
      "¡Muchas gracias!",
      "De nada. ¡Buen viaje!",
    ],
  },
  {
    id: "fr",
    en: "French",
    name: "Français",
    hi: "Bonjour",
    font: DISPLAY_FONT,
    dir: "ltr",
    tap: "Touchez pour parler",
    listen: "J’écoute",
    play: "Traduction",
    sampleLines: [
      "Excusez-moi, où est la gare\u00a0?",
      "C’est à cinq minutes d’ici, sur la gauche.",
      "Merci beaucoup\u00a0!",
      "Je vous en prie. Bon voyage\u00a0!",
    ],
  },
  {
    id: "de",
    en: "German",
    name: "Deutsch",
    hi: "Hallo",
    font: DISPLAY_FONT,
    dir: "ltr",
    tap: "Zum Sprechen tippen",
    listen: "Ich höre zu",
    play: "Übersetzung",
    sampleLines: [
      "Entschuldigung, wo ist der Bahnhof?",
      "Er ist fünf Minuten von hier, auf der linken Seite.",
      "Vielen Dank!",
      "Gern geschehen. Gute Reise!",
    ],
  },
  {
    id: "ja",
    en: "Japanese",
    name: "日本語",
    hi: "こんにちは",
    font: "'M PLUS Rounded 1c', 'Hiragino Maru Gothic ProN', 'Yu Gothic', sans-serif",
    dir: "ltr",
    tap: "タップして話す",
    listen: "聞いています",
    play: "翻訳",
    sampleLines: [
      "すみません、駅はどこですか？",
      "ここから5分です。左側にあります。",
      "どうもありがとうございます！",
      "どういたしまして。よい旅を！",
    ],
  },
  {
    id: "pt",
    en: "Portuguese",
    name: "Português",
    hi: "Olá",
    font: DISPLAY_FONT,
    dir: "ltr",
    tap: "Toque para falar",
    listen: "Ouvindo",
    play: "Tradução",
    sampleLines: [
      "Com licença, onde fica a estação?",
      "Fica a cinco minutos daqui, à esquerda.",
      "Muito obrigado!",
      "De nada. Boa viagem!",
    ],
  },
  {
    id: "ar",
    en: "Arabic",
    name: "العربية",
    hi: "مرحبا",
    font: "'Baloo Bhaijaan 2', 'Geeza Pro', 'Segoe UI', sans-serif",
    dir: "rtl",
    tap: "اضغط للتحدث",
    listen: "أستمع إليك",
    play: "ترجمة",
    sampleLines: [
      "عفوًا، أين المحطة؟",
      "على بعد خمس دقائق من هنا، على اليسار.",
      "شكرًا جزيلًا!",
      "عفوًا. رحلة سعيدة!",
    ],
  },
];

export function getLanguageUI(id: string | null | undefined): LanguageUI {
  return LANGUAGES_UI.find((l) => l.id === id) ?? LANGUAGES_UI[0]!;
}

const FONT_URLS: Record<string, string> = {
  hi: "https://fonts.googleapis.com/css2?family=Baloo+2:wght@700;800&display=swap",
  mr: "https://fonts.googleapis.com/css2?family=Baloo+2:wght@700;800&display=swap",
  bn: "https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@700;800&display=swap",
  ta: "https://fonts.googleapis.com/css2?family=Noto+Sans+Tamil:wght@700;800&display=swap",
  te: "https://fonts.googleapis.com/css2?family=Noto+Sans+Telugu:wght@700;800&display=swap",
  gu: "https://fonts.googleapis.com/css2?family=Noto+Sans+Gujarati:wght@700;800&display=swap",
  kn: "https://fonts.googleapis.com/css2?family=Noto+Sans+Kannada:wght@700;800&display=swap",
  ml: "https://fonts.googleapis.com/css2?family=Noto+Sans+Malayalam:wght@700;800&display=swap",
  pa: "https://fonts.googleapis.com/css2?family=Noto+Sans+Gurmukhi:wght@700;800&display=swap",
  ur: "https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@700&display=swap",
  ar: "https://fonts.googleapis.com/css2?family=Baloo+Bhaijaan+2:wght@700;800&display=swap",
  ja: "https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@800&display=swap",
};

export const ALL_UI_LANGUAGE_CODES = LANGUAGES_UI.map((l) => l.id);

/** Loads script-specific Google Fonts only when that language is shown. */
export function useLanguageFonts(codes: (string | null | undefined)[]) {
  const key = codes.filter(Boolean).sort().join(",");
  useEffect(() => {
    for (const code of codes) {
      if (!code) continue;
      const href = FONT_URLS[code];
      if (!href) continue;
      const id = `yappr-font-${code}`;
      if (document.getElementById(id)) continue;
      const link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      link.href = href;
      document.head.appendChild(link);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

export function sayDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const one = (n: number, w: string) => `${n}\u00a0${w}${n === 1 ? "" : "s"}`;
  return m ? one(m, "minute") : one(Math.max(0, Math.floor(seconds)), "second");
}

export function buildLips(open: number, floor = 5) {
  const i = floor + open * 56;
  const t = 130 - i;
  const b = 130 + i;
  const c = (h: number) => (h * 4) / 3;
  return {
    inner: `M46,130C130,${130 - c(i)} 270,${130 - c(i)} 354,130C270,${130 + c(i)} 130,${130 + c(i)} 46,130Z`,
    outer: `M8,130C66,${t + 18} 118,${t - 46} 168,${t - 46}C184,${t - 46} 193,${t - 36} 200,${t - 30}C207,${t - 36} 216,${t - 46} 232,${t - 46}C282,${t - 46} 334,${t + 18} 392,130C310,${130 + c(i + 44)} 90,${130 + c(i + 44)} 8,130Z`,
    tongue: b + 4,
    ty: t - 34,
  };
}
