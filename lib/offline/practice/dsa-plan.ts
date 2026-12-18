// Weekly guide for DSA offline reports: each weak area in the AI report is matched to a topic,
// and each topic gives one week with its learning course, the report's own action items for it
// and practice questions from the DSA Fast Track Top 300 sheet. No AI call; the same report
// always gives the same guide.
import type { AiWeek, PracticeQuestion } from "@/lib/report/ai";
import type { OfflinePriority, OfflineStudentFeedback } from "../competencies";
import bank from "./dsa-top-300.json";

/** Offline assessments that get the weekly guide (13 Dec 2026 DSA: TSB and Normal links). */
export const DSA_PLAN_ASSESSMENTS = new Set(["7be5b92f-e3ec-48ae-93ee-46ce9221b40e", "191df42b-7bfe-48a3-a907-553beb9ff34d"]);

type BankQuestion = { n: number; level: string; difficulty: string; topic: string; subtopic: string; name: string; link: string };

type Course = { name: string; link: string };

const COURSES = {
  python: { name: "Python Programming", link: "https://learning.ccbp.in/cl-course/c6008f8d-cd91-4843-bb3f-b75d4beca046" },
  dsa1: { name: "Beginner DSA 1", link: "https://learning.ccbp.in/cl-course/058b97cb-16db-4098-8b1e-3e7cbffe1db4" },
  dsa2: { name: "Beginner DSA 2", link: "https://learning.ccbp.in/cl-course/229cbe49-f4c4-4aa2-bcc6-55ea3e15e159" },
  dsa3: { name: "Intermediate DSA 1", link: "https://learning.ccbp.in/cl-course/68d141a9-3a73-4bc3-8d8c-cfff7ec8a4be" },
  dsa4: { name: "Intermediate DSA 2", link: "https://learning.ccbp.in/cl-course/8baa11e3-3e95-4add-ba99-9218414e9a38" },
  dsa5: { name: "Advanced DSA 1", link: "https://learning.ccbp.in/cl-course/fda2ffb3-6d14-4812-9b25-4c2caec166f8" },
  dsa6: { name: "Advanced DSA 2", link: "https://learning.ccbp.in/cl-course/dea7fc7e-3a12-467c-bfce-3ec32ca9ee36" },
} satisfies Record<string, Course>;

type Topic = {
  id: string;
  /** Week heading. */
  focus: string;
  course: Course;
  /** The course module to study. */
  module: string;
  /** Matched against the weak area's topic first, then its "where to work" text. */
  match: RegExp;
  /** Picks this topic's questions from the sheet. */
  questions: (q: BankQuestion) => boolean;
};

const sheetTopic = (...topics: string[]) => (q: BankQuestion) => topics.includes(q.topic);
const subtopicHas = (re: RegExp) => (q: BankQuestion) => re.test(q.subtopic) || re.test(q.topic);

// Checked in order: the more specific topics come first ("priority queue" is a heap, not a queue;
// "binary search tree" is not binary search).
const TOPICS: Topic[] = [
  {
    id: "dp",
    focus: "Dynamic Programming",
    course: COURSES.dsa6,
    module: "Dynamic Programming",
    match: /dynamic programming|\bdp\b|memoi[sz]|tabulation|knapsack|longest common|edit distance|overlapping subproblem/i,
    questions: sheetTopic("Dynamic Programming"),
  },
  {
    id: "heap",
    focus: "Heaps and Priority Queues",
    course: COURSES.dsa4,
    module: "Heaps",
    match: /heap|priority queue|top[- ]k|kth (largest|smallest)/i,
    questions: sheetTopic("Heaps"),
  },
  {
    id: "bst",
    focus: "Binary Search Trees",
    course: COURSES.dsa4,
    module: "Binary Search Trees",
    match: /binary search tree|\bbst\b/i,
    questions: sheetTopic("BST"),
  },
  {
    id: "graph",
    focus: "Graphs: BFS, DFS and Grid Traversal",
    course: COURSES.dsa5,
    module: "Graphs and Advanced Graphs",
    match: /graph|\bbfs\b|\bdfs\b|breadth[- ]first|depth[- ]first|grid|connected (region|component)|island|cycle detection|shortest path|dijkstra|topolog/i,
    questions: sheetTopic("Graphs"),
  },
  {
    id: "tree",
    focus: "Binary Trees",
    course: COURSES.dsa4,
    module: "Binary Trees and Advanced Binary Trees",
    match: /tree|inorder|preorder|postorder|level order/i,
    questions: sheetTopic("Binary Tree"),
  },
  {
    id: "binary-search",
    focus: "Binary Search",
    course: COURSES.dsa2,
    module: "Arrays Basics and Advanced Arrays",
    match: /binary search|monotonic predicate|search on (the )?answer|lower bound|upper bound/i,
    questions: sheetTopic("Binary Search"),
  },
  {
    id: "greedy",
    focus: "Greedy Algorithms and Intervals",
    course: COURSES.dsa3,
    module: "Greedy Algorithms",
    match: /greedy|interval|scheduling|exchange argument/i,
    questions: sheetTopic("Greedy & Intervals"),
  },
  {
    id: "linked-list",
    focus: "Linked Lists",
    course: COURSES.dsa3,
    module: "Linked Lists",
    match: /linked list|slow and fast|fast and slow|fast pointer|tortoise/i,
    questions: sheetTopic("Linked List"),
  },
  {
    id: "stack-queue",
    focus: "Stacks and Queues",
    course: COURSES.dsa3,
    module: "Stacks & Queues",
    match: /stack|queue|parenthes|bracket|next greater/i,
    questions: sheetTopic("Stacks & Queues"),
  },
  {
    id: "sliding-window",
    focus: "Sliding Window and Two Pointers",
    course: COURSES.dsa2,
    module: "Sliding Window and 2 Pointers technique",
    match: /sliding window|two[- ]pointer|2 pointer/i,
    questions: (q) => q.topic === "Sliding Window" || /two pointer|sliding window/i.test(q.subtopic),
  },
  {
    id: "bits",
    focus: "Bit Manipulation",
    course: COURSES.dsa2,
    module: "Bit Manipulation",
    match: /\bbit|xor|bitwise|power of two/i,
    questions: subtopicHas(/bit manipulation|bitwise|xor/i),
  },
  {
    id: "recursion",
    focus: "Recursion and Backtracking",
    course: COURSES.dsa1,
    module: "Recursion and Advanced Recursion",
    match: /recurs|backtrack|subset|permutation|subsequence/i,
    questions: sheetTopic("Recursion"),
  },
  {
    id: "hashing",
    focus: "Hashing",
    course: COURSES.dsa1,
    module: "Hashing",
    match: /hash|frequenc|dictionar|counting/i,
    questions: (q) => q.topic === "Hashing" || q.topic === "Interview: Hashing",
  },
  {
    id: "strings",
    focus: "Strings",
    course: COURSES.dsa1,
    module: "String Basics",
    match: /string|palindrome|anagram|substring|character/i,
    questions: (q) => q.topic === "Strings" || /^Interview: String/.test(q.topic),
  },
  {
    id: "complexity",
    focus: "Complexity Analysis",
    course: COURSES.dsa1,
    module: "Complexity Analysis",
    match: /complexity|big[- ]?o|time and space|running time|asymptotic|growth[- ]rate|halving|logarithmic|recurrence|master theorem|amortized/i,
    questions: subtopicHas(/complexity|algorithm analysis/i),
  },
  {
    id: "sorting",
    focus: "Sorting",
    course: COURSES.dsa1,
    module: "Sorting",
    match: /sort/i,
    questions: (q) => q.topic === "Arrays" && /sort/i.test(q.subtopic + q.name),
  },
  {
    id: "arrays",
    focus: "Arrays and Prefix Sums",
    course: COURSES.dsa2,
    module: "Arrays Basics and Advanced Arrays",
    match: /array|prefix sum|subarray|matrix|kadane|majority/i,
    questions: (q) => q.topic === "Arrays" || /^Interview: Array/.test(q.topic),
  },
  {
    id: "python",
    focus: "Python Fundamentals",
    course: COURSES.python,
    module: "Loops, String methods, Lists and Functions",
    match: /python|syntax|loop|conditional|variable|type conversion|input|output format|indentation|list method|tuple|set operation/i,
    questions: (q) => q.level === "L2" && q.difficulty === "Easy" && q.topic === "Arrays",
  },
];

const QUESTIONS_PER_WEEK = 5;
const MAX_WEEKS = 4;
const RANK: Record<OfflinePriority, number> = { High: 0, Medium: 1, Low: 2 };
const LEVEL: Record<string, number> = { L2: 0, L3: 1, L4: 2 };

const QUESTIONS = (bank as BankQuestion[]).filter((q, i, all) => all.findIndex((o) => o.link === q.link) === i);

function topicFor(...texts: string[]): Topic | undefined {
  for (const t of texts) {
    const found = TOPICS.find((topic) => topic.match.test(t));
    if (found) return found;
  }
  return undefined;
}

/** Easier questions first; the sheet's own order breaks ties. */
function pickQuestions(topic: Topic, used: Set<string>, startLevel: number): PracticeQuestion[] {
  return QUESTIONS.filter((q) => topic.questions(q) && !used.has(q.link) && (LEVEL[q.level] ?? 0) >= startLevel)
    .sort((a, b) => (LEVEL[a.level] ?? 0) - (LEVEL[b.level] ?? 0) || a.n - b.n)
    .slice(0, QUESTIONS_PER_WEEK)
    .map((q) => {
      used.add(q.link);
      return { name: `${q.name} (${q.level} · ${q.difficulty})`, link: q.link };
    });
}

type Gap = { topic: Topic; priority: OfflinePriority; order: number; areas: string[]; actions: string[] };

/**
 * Up to four weeks, one per weak topic, most urgent first. Students who scored at least 60%
 * start from L3 questions; everyone else starts from L2. Empty when nothing in the report matches.
 */
export function dsaWeeklyPlan(feedback: OfflineStudentFeedback | null, scorePct: number | null): AiWeek[] {
  if (!feedback) return [];
  const gaps = new Map<string, Gap>();
  let order = 0;
  for (const section of feedback.sections) {
    for (const area of section.weakAreas) {
      const topic = topicFor(area.topic, area.whereToWork, area.detail);
      if (!topic) continue;
      const gap = gaps.get(topic.id) ?? { topic, priority: area.priority, order: order++, areas: [], actions: [] };
      if (RANK[area.priority] < RANK[gap.priority]) gap.priority = area.priority;
      gap.areas.push(area.topic);
      gaps.set(topic.id, gap);
    }
    for (const item of section.actionItems) {
      const gap = gaps.get(topicFor(item.topic, item.action)?.id ?? "");
      if (gap && !gap.actions.includes(item.action)) gap.actions.push(item.action);
    }
  }

  const startLevel = scorePct != null && scorePct >= 60 ? 1 : 0;
  const used = new Set<string>();
  const weeks: AiWeek[] = [];
  const ranked = [...gaps.values()].sort((a, b) => RANK[a.priority] - RANK[b.priority] || a.order - b.order);
  for (const gap of ranked) {
    if (weeks.length === MAX_WEEKS) break;
    let questions = pickQuestions(gap.topic, used, startLevel);
    if (questions.length === 0 && startLevel > 0) questions = pickQuestions(gap.topic, used, 0);
    const { course, module } = gap.topic;
    weeks.push({
      week: weeks.length + 1,
      focus: gap.topic.focus,
      why: `Your report flagged: ${[...new Set(gap.areas)].join("; ")}.`,
      target: questions.length ? `Finish the ${module} module and solve all ${questions.length} practice questions.` : `Finish the ${module} module.`,
      tasks: [`Study the ${module} module in the ${course.name} course.`, ...gap.actions],
      questions,
      learning: [{ name: `${course.name}: ${module}`, link: course.link }],
    });
  }
  return weeks;
}
