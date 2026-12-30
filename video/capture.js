// Usage: node capture.js [url]. With no url it records localhost with scripted AI replies.
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const url = process.argv[2] || "http://localhost:3000";
const scripted = new URL(url).hostname === "localhost";
const dir = path.join(__dirname, "public", "shots");
const answers = [
  "I subtract 3 from both sides so the equation stays balanced, which gives 2x = 8.",
  "Multiply every term inside the bracket by 3, so 3(x + 4) becomes 3x + 12.",
];
const hints = [
  "Think about balance: whatever you do to one side of an equation, do to the other.",
  "Look at the + 3 beside 2x. Which operation would undo adding 3?",
];
const question = (prompt) => ({ prompt, concept: "Distributive property", questionType: "short_answer" });

async function scriptAi(page) {
  let answered = 0;
  await page.route("**/api/learning", async (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "hint") return route.fulfill({ json: { hint: hints[body.level - 1] } });
    const first = body.action === "diagnose";
    if (!first) answered += 1;
    const next = question(answered === 0 ? "Solve 2x + 3 = 11 and explain your first step." : "Expand 3(x + 4) and explain what you did.");
    const quote = (text) => (body.answer || "").includes(text) ? text : null;
    const part = (score, text) => ({ score, evidence: quote(text) });
    const evaluation = first ? null : {
      score: 75,
      feedback: "You kept the equation balanced and said why. That reasoning is the important part.",
      nextStep: "Try expanding a bracket.",
      misconception: null,
      demonstratedPoints: ["Used an inverse operation", "Kept both sides equal"],
      knowledgeGaps: ["Finish by solving for x"],
      dimensions: {
        conceptualUnderstanding: part(3, "stays balanced"),
        reasoning: part(3, "so the equation stays balanced"),
        accuracy: part(3, "2x = 8"),
        application: part(3, "subtract 3 from both sides"),
      },
    };
    await route.fulfill({ json: {
      stage: first ? "diagnostic" : "practice", question: next, explanation: "Say what you did and why.", nextAction: "Try the next one.",
      evaluation, mastery: answered * 31, evidenceCount: answered, masteryLabel: "starting", guestMode: true,
      understandingMap: { topic: "Linear equations", nodes: [], edges: [] },
      session: { sessionId: "demo", subject: "Mathematics", topic: "Linear equations", stage: first ? "diagnostic" : "practice", question: next, attempts: answered, mastery: answered * 31, evidenceCount: answered, evidence: [] },
    } });
  });
}

(async () => {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  if (scripted) await scriptAi(page);
  const shots = [];

  // Scrolls `selector` into view and records it, noting where the camera should look.
  async function shot(scene, selector, seconds, block = "center") {
    const target = page.locator(selector).first();
    await target.evaluate((el, b) => el.scrollIntoView({ block: b }), block);
    await page.waitForTimeout(1100);
    const box = await target.boundingBox();
    const file = `shots/${String(shots.length).padStart(2, "0")}.png`;
    await page.screenshot({ path: path.join(__dirname, "public", file) });
    // Scores shown on screen, so the video can animate the same numbers.
    let score;
    if (selector === ".change-card") {
      const number = async (css) => parseInt(await page.locator(css).first().innerText(), 10) || 0;
      score = { concept: await page.locator(".change-card strong").first().innerText(), from: await number(".change-card p span"), to: await number(".change-card b") };
    }
    shots.push({ scene, file, seconds, focus: box, score });
  }
  async function type(scene, text) {
    const field = page.locator("#learning-answer");
    for (let end = 8; end < text.length + 8; end += 8) {
      await field.fill(text.slice(0, end));
      await shot(scene, ".answer-form", 0.16);
    }
    shots[shots.length - 1].seconds = 1;
  }
  async function submit() {
    await page.getByRole("button", { name: "Submit answer" }).click();
    await page.waitForFunction(() => document.querySelector("#learning-answer")?.value === "" && document.querySelector(".change-card"), null, { timeout: 90000 });
  }

  await page.goto(url, { waitUntil: "networkidle" });
  await page.addStyleTag({ content: "nextjs-portal{display:none} html{scroll-behavior:auto}" });
  await shot("map", ".next-card", 2.5, "start");
  await shot("map", ".atlas-module", 4);

  await page.getByRole("button", { name: /Start a session|Practise this concept/ }).click();
  await page.getByPlaceholder("e.g. Mathematics").fill("Mathematics");
  await page.getByPlaceholder("e.g. Linear equations").fill("Linear equations");
  await shot("ask", ".start-form", 2);
  await page.locator(".start-button").click();
  await page.waitForSelector(".hint-button", { timeout: 90000 });
  await shot("ask", ".question-block", 4);

  await shot("hint", ".hint-box", 1.2);
  for (const count of [1, 2]) {
    await page.locator(".hint-button").click();
    await page.waitForFunction((n) => document.querySelectorAll(".hint-box li").length === n, count, { timeout: 90000 });
    await shot("hint", ".hint-box", 3);
  }

  await type("answer", answers[0]);
  await submit();
  await shot("feedback", ".feedback-card", 6, "start");
  await shot("grow", ".change-card", 3);
  await type("again", answers[1]);
  await submit();
  await shot("grow2", ".change-card", 3.5);
  await page.getByRole("button", { name: "See it on the map" }).click();
  await shot("finish", ".atlas-module", 5);

  fs.writeFileSync(path.join(__dirname, "src", "shots.json"), JSON.stringify({ scripted, shots }, null, 1));
  await browser.close();
  console.log(`${shots.length} shots, ${shots.reduce((t, s) => t + s.seconds, 0).toFixed(1)}s`);
})();
