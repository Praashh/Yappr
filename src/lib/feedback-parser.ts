export interface FeedbackImprovement {
  youSaid: string;
  youSaidTransliteration?: string;
  youSaidTranslation?: string;
  better: string;
  betterTransliteration?: string;
  betterTranslation?: string;
  reason: string;
}

export interface FeedbackWin {
  phrase: string;
  note: string;
}

export interface ParsedFeedbackDetails {
  headline?: string;
  improvements: FeedbackImprovement[];
  wins: FeedbackWin[];
  plainImprovedAnswer?: string;
}

export function parseFeedbackDetails(improvedAnswer: string): ParsedFeedbackDetails {
  try {
    const parsed = JSON.parse(improvedAnswer) as Partial<ParsedFeedbackDetails>;
    if (
      parsed &&
      typeof parsed === "object" &&
      (Array.isArray(parsed.improvements) || Array.isArray(parsed.wins))
    ) {
      return {
        headline: typeof parsed.headline === "string" ? parsed.headline : undefined,
        improvements: Array.isArray(parsed.improvements) ? parsed.improvements : [],
        wins: Array.isArray(parsed.wins) ? parsed.wins : [],
      };
    }
  } catch {
    // Legacy plain-text improvedAnswer
  }

  return {
    improvements: improvedAnswer
      ? [
          {
            youSaid: "Your phrasing",
            better: improvedAnswer,
            reason: "A more natural, confident way to express this.",
          },
        ]
      : [],
    wins: [],
    plainImprovedAnswer: improvedAnswer,
  };
}
