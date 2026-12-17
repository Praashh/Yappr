export interface LearnStep {
  slug: string;
  title: string;
  goal: string;
  tutorPrompt: string;
  passScore: number;
}

/**
 * The same 12 steps are used for every language.
 * The AI generates the actual phrases in the user's chosen target language.
 */
export const LEARN_PATH: LearnStep[] = [
  {
    slug: "greetings-goodbyes",
    title: "Greetings & goodbyes",
    goal: "Learn to say hello, goodbye, and basic polite phrases.",
    tutorPrompt: `Teach the learner 4-5 common greetings and goodbyes in the target language. Explain each phrase briefly in their native language. Then ask them to repeat each one. After that, have a short 2-3 exchange role-play where you greet each other. Correct gently, praise effort.`,
    passScore: 70,
  },
  {
    slug: "introducing-yourself",
    title: "Introducing yourself",
    goal: "Say your name, where you're from, and what you do.",
    tutorPrompt: `Teach phrases for introducing yourself: name, origin, occupation. Explain in the native language, then model 3-4 example sentences in the target language. Ask the learner to introduce themselves. Have a 2-3 turn conversation asking follow-up questions. Correct gently.`,
    passScore: 70,
  },
  {
    slug: "numbers-prices",
    title: "Numbers & prices",
    goal: "Count to 100 and ask/understand prices.",
    tutorPrompt: `Teach numbers 1-10, then tens (20, 30…100) in the target language. Explain in the native language. Then teach "How much is this?" and practice a mini shopping exchange where you say prices and the learner responds. Keep it simple and encouraging.`,
    passScore: 70,
  },
  {
    slug: "asking-simple-questions",
    title: "Asking simple questions",
    goal: "Form basic questions: where, what, how, when, who.",
    tutorPrompt: `Teach the 5 key question words in the target language with example questions. Explain in the native language. Then role-play: the learner asks you questions and you answer briefly. Encourage them to form their own questions. Correct word order gently.`,
    passScore: 70,
  },
  {
    slug: "days-time-dates",
    title: "Days, time & dates",
    goal: "Say days of the week, tell the time, and make plans.",
    tutorPrompt: `Teach the days of the week and how to tell the time in the target language. Explain in the native language. Practice with exchanges like "What day is it?", "What time is it?", "Let's meet on Friday at 3." Keep it conversational and fun.`,
    passScore: 70,
  },
  {
    slug: "food-drinks",
    title: "Food & drinks",
    goal: "Order food and drinks, express preferences.",
    tutorPrompt: `Teach 8-10 common food/drink words and phrases for ordering ("I'd like…", "Can I have…"). Explain in the native language. Then role-play ordering at a restaurant: you're the waiter, they're the customer. Keep sentences short for beginners. Correct gently.`,
    passScore: 70,
  },
  {
    slug: "directions-places",
    title: "Directions & places",
    goal: "Ask for and give simple directions.",
    tutorPrompt: `Teach direction words (left, right, straight, near, far) and common places (station, hospital, market) in the target language. Explain in the native language. Role-play: the learner is lost and asks you for directions. Give simple 2-step directions. Switch roles.`,
    passScore: 70,
  },
  {
    slug: "shopping",
    title: "Shopping",
    goal: "Browse, ask about products, and buy things.",
    tutorPrompt: `Teach shopping phrases: "Do you have…?", "How much?", "I'll take it", sizes, colors. Explain in the native language. Role-play a market or shop scene. You're the shopkeeper. Keep exchanges natural and short. Correct gently.`,
    passScore: 70,
  },
  {
    slug: "talking-about-your-day",
    title: "Talking about your day (past)",
    goal: "Describe what you did today or yesterday using past tense.",
    tutorPrompt: `Teach basic past tense forms for 5-6 common verbs (go, eat, see, buy, do) in the target language. Explain in the native language. Then ask the learner to describe their day. Have a natural conversation about it, asking follow-ups. Correct tense errors gently.`,
    passScore: 70,
  },
  {
    slug: "plans-future",
    title: "Plans & the future",
    goal: "Talk about plans, wishes, and what you want to do.",
    tutorPrompt: `Teach how to express future plans and wishes ("I want to…", "I'm going to…", "Tomorrow I will…") in the target language. Explain in the native language. Role-play making weekend plans together. Encourage the learner to suggest activities.`,
    passScore: 70,
  },
  {
    slug: "feelings-opinions",
    title: "Feelings & opinions",
    goal: "Express how you feel and share opinions.",
    tutorPrompt: `Teach feeling words (happy, tired, excited, worried) and opinion phrases ("I think…", "I like…", "I prefer…") in the target language. Explain in the native language. Have a conversation where you ask about their day, feelings, and opinions on simple topics.`,
    passScore: 70,
  },
  {
    slug: "free-conversation",
    title: "Free conversation",
    goal: "Have an open conversation using everything you've learned.",
    tutorPrompt: `Have a free-form conversation with the learner in the target language. Start with a friendly topic (travel, hobbies, food). Use vocabulary from all previous steps. Adjust complexity to their level. If they struggle, switch briefly to their native language to explain, then continue in the target language. This is a celebration of their progress.`,
    passScore: 70,
  },
];

export function getStepBySlug(slug: string): LearnStep | undefined {
  return LEARN_PATH.find((s) => s.slug === slug);
}

export function getStepIndex(slug: string): number {
  return LEARN_PATH.findIndex((s) => s.slug === slug);
}
