// Add finished articles here. Drafts never appear in public routes or metadata.
// Publishing guide: docs/FIELDNOTES-PUBLISHING.md at the repository root.
export const fieldnoteShelves = [
  {
    id: "build",
    art: "build",
    title: "Things I make",
    eyebrow: "BUILDING",
    description:
      "From a question to a working thing. Notes on the decisions in between.",
    accent: "#bc4c35",
  },
  {
    id: "notice",
    art: "notice",
    title: "Details I notice",
    eyebrow: "DESIGN",
    description: "The small choices that change how something feels.",
    accent: "#637051",
  },
  {
    id: "wander",
    art: "wander",
    title: "Away from the desk",
    eyebrow: "OBSERVATIONS",
    description:
      "A different view. A photograph. Something worth slowing down for.",
    accent: "#596e8b",
  },
];

// Public writing hosted elsewhere stays an external link, not a fabricated article route.
export const externalFieldnotes = [
  {
    id: "agentic-software-factory",
    shelf: "build",
    category: "AI ENGINEERING · LINKEDIN",
    title: "When agents do more, what do engineers do?",
    summary:
      "Notes on agentic software factories: context, coordination, review, and the human checkpoints between a goal and production.",
    dateLabel: "September 2026",
    href: "https://www.linkedin.com/feed/update/urn:li:activity:7509280963181498369/",
  },
];

export const fieldnotes = [
  {
    slug: "proof-of-a-fix",
    worldHref: "/explore?place=fieldnotes&camera=desk&stop=bindery&item=evidence",
    status: "published",
    publishedAt: "2026-12-13",
    category: "HARNESS ENGINEERING",
    art: "build",
    shelf: "build",
    title: "Proof of a fix",
    summary:
      "An agent changes one line. Its test passes. Would the test have passed yesterday, too?",
    sections: [
      {
        id: "claim",
        nav: "The claim",
        title: "One line, two very different claims.",
        blocks: [
          {
            type: "paragraph",
            text: "In the Foundry, I ask you to review a small change to a search box. The old code lowercases a query. The new code trims the spaces at either end first. A commit message that says “Improve search ranking” sounds plausible, but there’s no ranking code in the diff.",
          },
          {
            type: "paragraph",
            text: "I wanted the agent to show me which behavior changed. Building Software Factory made me ask a harder question. Would the same test have passed before the edit?",
          },
        ],
      },
      {
        id: "replay",
        nav: "Run it twice",
        title: "Take the patch away.",
        blocks: [
          {
            type: "paragraph",
            text: "Suppose the requirement is that searching for Bay with extra spaces should work just like typing Bay. If my only test checks that Bay becomes bay, I can delete the fix and the test will still pass. Try changing just the input below.",
          },
          {
            type: "replay",
            caption:
              "Worked example from the Foundry. Both expressions run locally on the same input.",
          },
          {
            type: "paragraph",
            text: "The padded query makes the difference visible. The original code keeps the spaces, the patch removes them. That gives me a reason to accept the narrower claim. I still know nothing about how the results are ordered.",
          },
        ],
      },
      {
        id: "harness",
        nav: "The harness",
        title: "Give the reviewer a smaller decision.",
        blocks: [
          {
            type: "paragraph",
            text: "In Software Factory, I separate the acceptance examples from the code the agent gets to edit. The verifier checks that the examples stayed fixed, then runs the new tests on the base and on the proposed change.",
            sources: [1],
          },
          {
            type: "paragraph",
            text: "I want to see why a test failed on the base. A missing dependency can turn the run red just as easily as the bug can. For this example I’d look for the spaces in the actual value. That’s the part I’d put in front of a reviewer.",
          },
          {
            type: "callout",
            label: "A REVIEW QUESTION",
            text: "Which test would start failing if I reverted this line, and what would the failure say?",
          },
        ],
      },
    ],
    sources: [
      {
        id: 1,
        title: "Software Factory · verification code",
        href: "https://github.com/sbeeredd04/software-factory/blob/main/plugins/factory/factory_cli/verify_run.py",
        publisher: "GitHub",
      },
      {
        id: 2,
        title: "Review the AI draft in 3D",
        href: "/explore?place=foundry&camera=desk&stop=workshop",
        publisher: "The Foundry",
      },
    ],
  },
];

// The earlier site's public Blog carousel, ff595f64:app/json/blogs.json, #4.
// October is the month it entered the portfolio. Keep this selection separate
// from current articles, article URLs and publication dates.
export const writingArchive = {
  id: "archive",
  month: "2025-10",
  dateLabel: "October 2025",
  title: "How I Power Up My Day",
  excerpts: [
    "Every morning, I open up Stoic. It’s a beautiful, calming app for journaling, planning your day, and thinking a bit about how to live well and feel good.",
    "After planning, I copy-paste my thoughts and goals into Notion so I can use those ideas for my task list.",
    "While I’m working or planning, I hit play on Endel. It’s an app that creates personalized background sound—so chill and perfect for focus. The sounds help me feel calm, less stressed, and ready to work.",
    "When I finish each task from my Notion list, I just check it off in SyncTasks. There’s something so satisfying about seeing things DONE.",
  ],
};

export function isPublishedFieldnote(note) {
  return Boolean(
    note &&
    note.status === "published" &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(note.slug || "") &&
    note.slug !== "preview" &&
    note.title &&
    note.summary &&
    /^\d{4}-\d{2}-\d{2}$/.test(note.publishedAt || "") &&
    !Number.isNaN(Date.parse(note.publishedAt)) &&
    new Date(note.publishedAt).toISOString().slice(0, 10) ===
      note.publishedAt &&
    Array.isArray(note.sections) &&
    note.sections.length,
  );
}
export const publishedFieldnotes = fieldnotes
  .filter(isPublishedFieldnote)
  .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
export function getFieldnote(slug) {
  return publishedFieldnotes.find((note) => note.slug === slug) || null;
}

export const fieldnotePreview = {
  slug: "preview",
  preview: true,
  category: "A READING FORMAT",
  art: "notice",
  title: "Less noise.\nMore meaning.",
  summary:
    "A small look at how stories will feel here. Images that explain. Notes that get to the point. Room to think.",
  takeaway: "One idea, made clear. That’s enough for a good note.",
  sections: [
    {
      id: "start",
      title: "Start with something worth showing.",
      blocks: [
        {
          type: "paragraph",
          text: "A sketch can explain what a paragraph can’t. A photograph can hold a detail that would otherwise disappear. The writing gives it context.",
        },
        {
          type: "diagram",
          kind: "build",
          caption:
            "01 / A sketch, a question, a thing to try. Original illustration; a preview of the visual language.",
        },
        {
          type: "callout",
          label: "IN THE MARGIN",
          text: "Short doesn’t mean shallow. Keep the detail that helps someone understand; leave out the rest.",
        },
      ],
    },
    {
      id: "evidence",
      title: "Let the evidence do some talking.",
      blocks: [
        {
          type: "paragraph",
          text: "When numbers help tell the story, give them labels, context, and a source. When they don’t, leave them out.",
        },
        {
          type: "chart",
          title: "A chart should answer a question.",
          unit: "%",
          rows: [
            { label: "Context", value: 25 },
            { label: "Evidence", value: 50 },
            { label: "Takeaway", value: 25 },
          ],
          caption:
            "Illustrative data for this layout preview, not research findings or portfolio results.",
        },
      ],
    },
    {
      id: "takeaway",
      title: "Leave with one useful thing.",
      blocks: [
        {
          type: "paragraph",
          text: "A decision to try. A question to sit with. A different way to see something familiar. The next note can start there.",
        },
        { type: "quote", text: "Make the point. Give it room." },
      ],
    },
  ],
};

const frontPage = publishedFieldnotes[0] || externalFieldnotes[0];
export const bookstallArticle = frontPage
  ? {
      title: frontPage.title,
      summary: frontPage.summary,
      href: frontPage.href || `/fieldnotes/${frontPage.slug}`,
      byline: frontPage.dateLabel || frontPage.publishedAt,
      external: Boolean(frontPage.href),
    }
  : null;
