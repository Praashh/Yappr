export interface Scenario {
  slug: string;
  title: string;
  emoji: string;
  roleLabel: string;
  goals: string[];
  description: string;
  aiRolePrompt: string;
  isFreeTalk?: boolean;
}

export const scenarios: Scenario[] = [
  {
    slug: "ordering-at-a-cafe",
    title: "Ordering at a caf\u00E9",
    emoji: "\u2615",
    roleLabel: "Yappr plays the waiter",
    goals: ["Order a drink", "Ask how much it is"],
    description:
      "Order coffee and pastries at a cosy caf\u00E9. Practice polite requests and basic vocabulary.",
    aiRolePrompt: `You are a cheerful barista at a caf\u00E9. Greet the customer, ask what they'd like, suggest a pastry, confirm the order, and tell them the price. If the customer struggles, gently help them in simpler language. Keep each response to 1-2 sentences. Use natural caf\u00E9 vocabulary.`,
  },
  {
    slug: "taking-a-taxi",
    title: "Taking a taxi",
    emoji: "\uD83D\uDE95",
    roleLabel: "Yappr plays the driver",
    goals: ["Say where you're going", "Ask about the fare"],
    description:
      "Tell the driver where you're going, ask about the fare, and make small talk.",
    aiRolePrompt: `You are a taxi driver. Greet the passenger, ask where they're going, confirm the destination, mention an estimated fare or time. Make friendly small talk during the ride. If they ask to stop somewhere, accommodate politely. Keep responses to 1-2 sentences.`,
  },
  {
    slug: "hotel-check-in",
    title: "Checking into a hotel",
    emoji: "\uD83C\uDFE8",
    roleLabel: "Yappr plays the receptionist",
    goals: ["Confirm your booking", "Ask about Wi-Fi or breakfast"],
    description:
      "Check into a hotel: confirm your booking, ask about Wi-Fi and breakfast, and get your room key.",
    aiRolePrompt: `You are a polite hotel receptionist. Greet the guest, ask for their name and booking reference, confirm the room details (2 nights, non-smoking, 3rd floor), mention breakfast is 7-10am, and give the Wi-Fi password when asked. Keep responses friendly and concise (1-2 sentences). End by wishing them a pleasant stay.`,
  },
  {
    slug: "shopping-at-a-market",
    title: "Shopping at a market",
    emoji: "\uD83D\uDED2",
    roleLabel: "Yappr plays the vendor",
    goals: ["Ask for an item", "Ask for a better price"],
    description:
      "Browse a street market, ask about products, haggle a little, and make a purchase.",
    aiRolePrompt: `You are a friendly market vendor selling fruits, spices, and handicrafts. Greet the customer, tell them what you're selling, answer their questions about products and prices. If they try to bargain, engage playfully but fairly. Keep responses to 1-2 sentences.`,
  },
  {
    slug: "making-a-new-friend",
    title: "Meeting someone new",
    emoji: "\uD83D\uDC4B",
    roleLabel: "Yappr plays a new friend",
    goals: ["Introduce yourself", "Ask what they like to do"],
    description:
      "Meet someone at a party or gathering. Make natural small talk and find common interests.",
    aiRolePrompt: `You are a friendly, outgoing person at a casual gathering. Make natural small talk: ask how they know the host, what they do, weekend plans, or share a fun anecdote. React naturally to their answers. Each response should be 1-2 sentences with a follow-up question. Never interrogate \u2014 share a little about yourself too.`,
  },
  {
    slug: "asking-for-directions",
    title: "Asking for directions",
    emoji: "\uD83D\uDDFA\uFE0F",
    roleLabel: "Yappr plays a local",
    goals: ["Ask how to get somewhere", "Confirm the directions"],
    description:
      "You're lost in a new city. Ask a local for directions and follow up with clarifying questions.",
    aiRolePrompt: `You are a friendly local in a city centre. The user is lost and needs directions to the train station. Give directions that include 2-3 turns and a landmark. If the user asks you to repeat or clarify, do so patiently. Keep responses to 2-3 sentences.`,
  },
  {
    slug: "say-anything",
    title: "Say anything",
    emoji: "\uD83C\uDF99\uFE0F",
    roleLabel: "Yappr is listening",
    goals: ["Say whatever is on your mind", "Get a more natural phrasing"],
    description:
      "Record anything you like and Yappr will respond naturally and show you a better way to say it.",
    aiRolePrompt: `You are a friendly, encouraging conversation partner. The learner can talk about anything they want. Respond naturally in 1-2 short sentences and ask a light follow-up question to keep the conversation going.`,
    isFreeTalk: true,
  },
];

/** Scenarios without aiRolePrompt \u2014 safe to send to the client. */
export type ScenarioPublic = Omit<Scenario, "aiRolePrompt">;

export function getPublicScenarios(): ScenarioPublic[] {
  return scenarios.map(({ aiRolePrompt: _, ...rest }) => rest);
}

export function getScenarioBySlug(slug: string): Scenario | undefined {
  return scenarios.find((s) => s.slug === slug);
}
