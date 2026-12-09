// Everything people see in the quiz and packet lives here, so it's easy to edit.
// The question keys (b0, pace, kids…) are what the matching script reads. Don't rename them.

export type Track = "friend" | "partner" | "either";
export type Gender = "woman" | "man" | "nonbinary";

export const ALLOWED_DOMAINS = ["rutgers.edu", "scarletmail.rutgers.edu"];
export const emailAllowed = (email: string) =>
  ALLOWED_DOMAINS.includes(email.trim().toLowerCase().split("@")[1] ?? "");

export const TRACKS: { id: Track; title: string; blurb: string }[] = [
  { id: "friend", title: "A friend or pen pal", blurb: "Someone new to talk to. You'll write on star stationery." },
  { id: "partner", title: "A partner", blurb: "Someone to date. You'll write on heart stationery." },
  { id: "either", title: "Open to either", blurb: "See where it goes. Friend or more." },
];

export const GENDERS: { id: Gender; label: string }[] = [
  { id: "woman", label: "Woman" },
  { id: "man", label: "Man" },
  { id: "nonbinary", label: "Nonbinary" },
];

export const LIKERT = ["Disagree strongly", "Disagree a little", "Neutral", "Agree a little", "Agree strongly"];

export type Question = {
  key: string;
  section: string;
  text: string;
  stem?: string;
  likert?: boolean;
  options?: string[];
  source?: string;
};

// BFI-10 (Rammstedt & John, 2007)
const BFI = [
  "is reserved", "is generally trusting", "tends to be lazy", "is relaxed, handles stress well",
  "has few artistic interests", "is outgoing, sociable", "tends to find fault with others",
  "does a thorough job", "gets nervous easily", "has an active imagination",
].map<Question>((text, i) => ({
  key: `b${i}`, section: "Personality", stem: "I see myself as someone who…", text, likert: true,
  source: "BFI-10 (Rammstedt & John, 2007)",
}));

const VALUES: Question[] = [
  { key: "pace", section: "Values", text: "What does your ideal pace of life look like?", options: ["Slow and cozy", "Balanced", "Always on the go"] },
  { key: "focus", section: "Values", text: "What matters most to you right now?", options: ["Career and growth", "Family and home", "Adventure and new things", "Stability and calm"] },
];

const ATTACH: Question[] = [
  ["anx1", "I worry a partner won’t care about me as much as I care about them."],
  ["avo1", "I get uncomfortable when a partner wants to be very close."],
  ["avo2", "I find it easy to depend on a partner."],
  ["anx2", "I need a lot of reassurance that I’m loved."],
].map(([key, text]) => ({ key, text, section: "Attachment style", stem: "In relationships…", likert: true, source: "Adapted from attachment research" }));

const DEALBREAKERS: Question[] = [
  { key: "kids", section: "Dealbreakers", text: "Do you want kids someday?", options: ["Yes", "No", "Not sure yet"] },
  { key: "faith", section: "Dealbreakers", text: "How important is faith or spirituality in a partner?", options: ["Very important", "Somewhat", "Not important"] },
];

const FRIEND: Question[] = [
  { key: "energy", section: "Friendship style", text: "After a long week, you’d rather…", options: ["Stay in with one or two people", "Have a small group dinner", "Go out for a big night"] },
  { key: "hang", section: "Friendship style", text: "Your ideal hangout with a friend:", options: ["Coffee and long talks", "Trying something new", "Working on stuff side by side", "Gaming or watching something"] },
  { key: "often", section: "Friendship style", text: "How often do you like to see close friends?", options: ["A few times a week", "About once a week", "Every couple of weeks"] },
];

export function questionsFor(track: Track): Question[] {
  const extra =
    track === "partner" ? [...ATTACH, ...DEALBREAKERS]
    : track === "friend" ? FRIEND
    : [...ATTACH, ...DEALBREAKERS, FRIEND[0], FRIEND[1]];
  return [...BFI, ...VALUES, ...extra];
}

export const STARTERS = [
  "Something I’m proud of lately is",
  "My perfect Sunday looks like",
  "A small thing that makes me happy:",
  "I’m hoping you’re someone who",
];

export const PROMPTS = [
  "The song I’ve had on repeat",
  "My comfort food",
  "A hill I will die on",
  "Something I could talk about for hours",
  "My go-to karaoke song",
  "A place I want to go someday",
  "My hidden talent",
  "The last thing that made me laugh out loud",
  "My favorite study spot on campus",
  "The best thing that happened this week",
];

export type PromptAnswer = { prompt: string; answer: string };

// Same rule the database uses in seal_packet(). This copy just gives a friendly warning while typing.
export const CONTACT =
  /[\w.+%-]+@[\w-]+\.[a-z]{2,}|(\d[\s().-]*){10,}|https?:\/\/|www\.|(^|[\s"])@[\w.]{3,}|\b(insta|instagram|snap|snapchat|whatsapp|telegram|discord)\b/i;

export function formatEastern(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    timeZone: "America/New_York", month: "long", day: "numeric", hour: "numeric", minute: "2-digit",
  });
}
