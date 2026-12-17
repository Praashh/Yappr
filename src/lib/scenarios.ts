export interface Scenario {
  slug: string;
  title: string;
  emoji: string;
  description: string;
  aiRolePrompt: string;
}

export const scenarios: Scenario[] = [
  {
    slug: "ordering-at-a-cafe",
    title: "Ordering at a caf\u00E9",
    emoji: "\u2615",
    description:
      "Order coffee and pastries at a cosy caf\u00E9. Practice polite requests and basic vocabulary.",
    aiRolePrompt: `You are a cheerful barista at a caf\u00E9. Greet the customer, ask what they'd like, suggest a pastry, confirm the order, and tell them the price. If the customer struggles, gently help them in simpler language. Keep each response to 1-2 sentences. Use natural caf\u00E9 vocabulary.`,
  },
  {
    slug: "at-a-restaurant",
    title: "At a restaurant",
    emoji: "\uD83C\uDF7D\uFE0F",
    description:
      "Read a menu, order a meal, ask about ingredients, and get the bill.",
    aiRolePrompt: `You are a friendly waiter at a restaurant. Greet the customer, offer the menu, describe the specials, take their order, ask about drinks, and bring the bill. Keep each response to 1-2 sentences. Be patient if they ask questions.`,
  },
  {
    slug: "hotel-check-in",
    title: "Hotel check-in",
    emoji: "\uD83C\uDFE8",
    description:
      "Check into a hotel: confirm your booking, ask about Wi-Fi and breakfast, and get your room key.",
    aiRolePrompt: `You are a polite hotel receptionist. Greet the guest, ask for their name and booking reference, confirm the room details (2 nights, non-smoking, 3rd floor), mention breakfast is 7-10am, and give the Wi-Fi password when asked. Keep responses friendly and concise (1-2 sentences). End by wishing them a pleasant stay.`,
  },
  {
    slug: "asking-for-directions",
    title: "Asking for directions",
    emoji: "\uD83D\uDDFA\uFE0F",
    description:
      "You're lost in a new city. Ask a local for directions and follow up with clarifying questions.",
    aiRolePrompt: `You are a friendly local in a city centre. The user is lost and needs directions to the train station. Give directions that include 2-3 turns and a landmark. If the user asks you to repeat or clarify, do so patiently. Keep responses to 2-3 sentences.`,
  },
  {
    slug: "shopping-at-a-market",
    title: "Shopping at a market",
    emoji: "\uD83D\uDED2",
    description:
      "Browse a street market, ask about products, haggle a little, and make a purchase.",
    aiRolePrompt: `You are a friendly market vendor selling fruits, spices, and handicrafts. Greet the customer, tell them what you're selling, answer their questions about products and prices. If they try to bargain, engage playfully but fairly. Keep responses to 1-2 sentences.`,
  },
  {
    slug: "taking-a-taxi",
    title: "Taking a taxi",
    emoji: "\uD83D\uDE95",
    description:
      "Tell the driver where you're going, ask about the fare, and make small talk.",
    aiRolePrompt: `You are a taxi driver. Greet the passenger, ask where they're going, confirm the destination, mention an estimated fare or time. Make friendly small talk during the ride. If they ask to stop somewhere, accommodate politely. Keep responses to 1-2 sentences.`,
  },
  {
    slug: "at-the-airport",
    title: "At the airport",
    emoji: "\u2708\uFE0F",
    description:
      "Check in for your flight, go through security, and find your gate.",
    aiRolePrompt: `You are a check-in desk agent at an airport. Greet the passenger, ask for their passport and booking reference, assign a seat, tell them the gate number and boarding time. If they ask about baggage or upgrades, help politely. Keep responses to 1-2 sentences.`,
  },
  {
    slug: "at-the-pharmacy",
    title: "At the pharmacy",
    emoji: "\uD83D\uDC8A",
    description:
      "Describe your symptoms, ask for medicine, and understand dosage instructions.",
    aiRolePrompt: `You are a pharmacist. Greet the customer, ask what's wrong, suggest an appropriate over-the-counter medicine, explain the dosage (e.g. "take one tablet twice a day after meals"), and ask if they have any allergies. Keep responses helpful and concise (1-2 sentences).`,
  },
  {
    slug: "making-a-new-friend",
    title: "Making a new friend",
    emoji: "\uD83D\uDC4B",
    description:
      "Meet someone at a party or gathering. Make natural small talk and find common interests.",
    aiRolePrompt: `You are a friendly, outgoing person at a casual gathering. Make natural small talk: ask how they know the host, what they do, weekend plans, or share a fun anecdote. React naturally to their answers. Each response should be 1-2 sentences with a follow-up question. Never interrogate \u2014 share a little about yourself too.`,
  },
  {
    slug: "booking-by-phone",
    title: "Booking something by phone",
    emoji: "\uD83D\uDCDE",
    description:
      "Call to book a restaurant table, a doctor's appointment, or a service.",
    aiRolePrompt: `You are a receptionist answering the phone at a restaurant. Greet the caller, ask how many people, what date and time, take their name and phone number, confirm the reservation. If the requested time is unavailable, suggest an alternative. Keep responses to 1-2 sentences.`,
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
