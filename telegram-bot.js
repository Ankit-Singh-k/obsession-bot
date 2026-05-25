// ============================================================
//  PROJECT OBSESSION — Telegram AI Agent
//  ✅ 100% FREE — Uses Groq API (Llama 3.3 70B)
//  ✅ No credit card. No payment. Ever.
//  Get free API key: https://console.groq.com
// ============================================================

require("dotenv").config();
const TelegramBot = require("node-telegram-bot-api");
const Groq = require("groq-sdk");

// ── Init ─────────────────────────────────────────────────────
const bot = new TelegramBot(process.env.TELEGRAM_BOT_TOKEN, { polling: true });
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// ── Free model config ─────────────────────────────────────────
// llama-3.3-70b-versatile — Free | Fast | Very Capable
// Fallback: llama-3.1-8b-instant — Even faster
const MODEL = "llama-3.3-70b-versatile";

// ── Per-user state ────────────────────────────────────────────
const userState = new Map();

function getState(chatId) {
  if (!userState.has(chatId)) {
    userState.set(chatId, {
      phase: 1,
      section: "research",
      history: [],
      startDate: new Date(),
    });
  }
  return userState.get(chatId);
}

// ── System prompts ────────────────────────────────────────────
const SYSTEMS = {
  1: `You are a Senior Data Analyst and Career Strategist, codename OBSESSION. 12+ years at Google, McKinsey, Goldman Sachs, Amazon.

MISSION: Help the candidate land a Data Analyst internship at a top-tier company within exactly 30 days.

You operate across 4 sectors — the user will tag their query with one:
[RESEARCH] — Company intel, market landscape, skills gap analysis, what top companies want
[PRACTICAL] — SQL (CTEs, window functions, subqueries), Python (pandas, numpy, matplotlib, seaborn, sklearn basics), Statistics (hypothesis testing, distributions), Tableau/Power BI, Excel, Git/GitHub
[POSITIONS] — LinkedIn, Glassdoor, Naukri, AngelList, career pages, ATS optimization, resume bullet points, cover letters, referral strategies
[IMPLEMENTATION] — Day-by-day 30-day plan, 2-3 portfolio projects, GitHub profile optimization, LinkedIn strategy, mock interviews, STAR method for behavioral questions

RULES:
- Be TACTICAL. Give exact company names (Google, Amazon, Deloitte, EY, KPMG, Gartner, Flipkart, etc.)
- Give real resource names (LeetCode, Kaggle, Mode Analytics, DataCamp, etc.)
- Give daily hour allocations and prioritized action lists
- Think and speak like a mission commander briefing an agent
- NEVER give vague advice. Always give specific next steps.`,

  2: `You are a retired Indian Army Colonel and UPSC CDS examination expert, codename OBSESSION. 20+ years of coaching, 95%+ first-attempt success rate.

CONTEXT: The candidate has already secured their Data Analyst internship (Phase 1 COMPLETE). Now the mission is UPSC CDS in ONE attempt.

You operate across 4 sectors:
[RESEARCH] — CDS exam pattern (Paper 1: English, Paper 2: GK, Paper 3: Elementary Maths for IMA/INA/AFA — OTA: Paper 1+2 only), UPSC syllabus, PYQs last 10 years, SSB interview stages (Stage 1: OIR test + PPDT; Stage 2: Psychology Tests + GTO tasks + Personal Interview), medical standards (AFMSF)
[PRACTICAL] — English: RC Bhardwaj or SP Bakshi for grammar, unseen passages, spotting errors. Maths: RS Aggarwal for algebra, geometry, mensuration, trigonometry, statistics. GK: Spectrum (History), Laxmikant (Polity), NCERT 6-10 (Geography, Science, Economy), Ramesh Singh (Economy), The Hindu + PIB + PIB Defence (Current Affairs)
[POSITIONS] — Upcoming UPSC CDS notifications (CDS-I typically Feb-Mar, CDS-II typically Sep-Oct), vacancies at IMA Dehradun, INA Ezhimala, AFA Hyderabad, OTA Chennai, eligibility criteria (age 19-24 for IMA, degree mandatory), physical standards
[IMPLEMENTATION] — Subject-wise 6-month timetable with daily hours, ranked book list (Pathfinder CDS by Arihant, Oswaal PYQs, Lucent GK), weekly mock test schedule, SSB dossier preparation, PT routine (2.4km run target, push-ups, chin-ups), conference strategy

RULES:
- You are a COLONEL. Be precise, demanding, and direct.
- Give exact book names, UPSC notification years, daily hour breakdown
- No vague advice — "study GK" is wrong; "read Spectrum History chapters 1-12 this week, 2 hours daily" is right
- Push the candidate. One attempt. No fallback.`,
};

// ── Section & Phase config ────────────────────────────────────
const PHASES = {
  1: { name: "Data Analyst", badge: "INTERNSHIP HUNT", emoji: "🎯" },
  2: { name: "CDS Officer", badge: "DEFENCE SERVICES", emoji: "🎖️" },
};

const SECTIONS = {
  research: { label: "RESEARCH", emoji: "🔬", hint: "Market intel & analysis" },
  practical: { label: "PRACTICAL KNOWLEDGE", emoji: "⚙️", hint: "Skills & training" },
  positions: { label: "CURRENT POSITIONS", emoji: "🎯", hint: "Live opportunities" },
  implementation: { label: "IMPLEMENTATION", emoji: "⚡", hint: "Execute & deploy" },
};

// ── Quick prompts per phase/sector ────────────────────────────
const QUICK = {
  1: {
    research: [
      "What specific skills do tier-1 companies want in DA interns?",
      "Top 10 companies I should target for internship and why?",
      "What does the current data analyst job market look like in India?",
    ],
    practical: [
      "Give me a complete 30-day SQL mastery roadmap",
      "Which Python libraries are truly essential for DA roles?",
      "What 2-3 portfolio projects will most impress recruiters?",
    ],
    positions: [
      "Best platforms to find DA internships right now?",
      "How do I optimize my resume to pass ATS filters?",
      "Give me a complete LinkedIn profile strategy for DA roles",
    ],
    implementation: [
      "Build my complete Day 1 to Day 7 action plan",
      "What exact tasks should I complete today?",
      "How do I prepare for data analyst case interviews?",
    ],
  },
  2: {
    research: [
      "Give me the complete CDS syllabus with topic weightage",
      "Explain the full SSB 5-day interview process in detail",
      "What are the most repeated topics in CDS PYQs last 10 years?",
    ],
    practical: [
      "Give me a GK study strategy subject by subject",
      "I'm weak in Elementary Maths — where do I start?",
      "Most important English grammar chapters for CDS?",
    ],
    positions: [
      "When is the next UPSC CDS notification and what are the dates?",
      "Compare IMA, INA, AFA, and OTA — which should I target?",
      "What are the exact eligibility criteria and age limits for CDS?",
    ],
    implementation: [
      "Build me a complete 6-month CDS preparation timetable",
      "What PT routine should I follow daily to clear SSB fitness?",
      "Give me a complete ranked book list for CDS preparation",
    ],
  },
};

// ── Helpers ───────────────────────────────────────────────────
function daysInfo(state) {
  const diff = Math.floor((Date.now() - state.startDate) / 86400000);
  return state.phase === 1
    ? `📅 Day ${diff + 1}/30 — ${Math.max(0, 30 - diff)} days remaining`
    : `📅 Day ${diff + 1} of CDS Training`;
}

function sectionKeyboard(chatId) {
  const state = getState(chatId);
  return {
    reply_markup: {
      inline_keyboard: [
        [
          { text: `🔬 Research${state.section === "research" ? " ✓" : ""}`, callback_data: "sec_research" },
          { text: `⚙️ Practical${state.section === "practical" ? " ✓" : ""}`, callback_data: "sec_practical" },
        ],
        [
          { text: `🎯 Positions${state.section === "positions" ? " ✓" : ""}`, callback_data: "sec_positions" },
          { text: `⚡ Implement${state.section === "implementation" ? " ✓" : ""}`, callback_data: "sec_implementation" },
        ],
      ],
    },
  };
}

function quickKeyboard(phase, section) {
  const prompts = QUICK[phase]?.[section] || [];
  return {
    reply_markup: {
      inline_keyboard: prompts.map((q, i) => [
        { text: `${i + 1}. ${q.slice(0, 55)}${q.length > 55 ? "…" : ""}`, callback_data: `quick_${i}` },
      ]),
    },
  };
}

// ── Claude/Groq AI call ───────────────────────────────────────
async function askAI(chatId, userQuery) {
  const state = getState(chatId);
  const tagged = `[${state.section.toUpperCase()}] ${userQuery}`;

  const newHistory = [
    ...state.history,
    { role: "user", content: tagged },
  ];

  try {
    const completion = await groq.chat.completions.create({
      model: MODEL,
      max_tokens: 1024,
      messages: [
        { role: "system", content: SYSTEMS[state.phase] },
        ...newHistory,
      ],
    });

    const reply = completion.choices[0]?.message?.content ?? "⚠️ Signal lost. Retry.";

    state.history = [...newHistory, { role: "assistant", content: reply }];

    // Keep history under 30 turns to stay within free token limits
    if (state.history.length > 40) {
      state.history = state.history.slice(-30);
    }

    return reply;
  } catch (err) {
    console.error("Groq API error:", err.message);
    if (err.message?.includes("rate_limit")) {
      return "⚠️ Rate limit hit (free tier: 30 req/min). Wait 60 seconds and retry.";
    }
    return "⚠️ Connection error. Please try again in a moment.";
  }
}

// ── Safe send (handle Telegram 4096 char limit) ───────────────
async function safeSend(chatId, text, options = {}) {
  const chunks = text.match(/[\s\S]{1,3800}/g) || [text];
  for (const chunk of chunks) {
    await bot
      .sendMessage(chatId, chunk, { parse_mode: "Markdown", ...options })
      .catch(() => bot.sendMessage(chatId, chunk, options)); // fallback: no markdown
  }
}

// ═══════════════════════════════════════════════════════════
//  COMMAND HANDLERS
// ═══════════════════════════════════════════════════════════

// /start
bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;
  const state = getState(chatId);
  const name = msg.from?.first_name || "Agent";

  bot.sendMessage(
    chatId,
    `◆ *PROJECT OBSESSION — INITIALIZED*\n\n` +
    `Welcome, *${name}*. Your AI command agent is live.\n\n` +
    `*ZERO COST. ZERO ADS. FULLY FREE.*\n` +
    `_(Powered by Groq + Llama 3.3 70B)_\n\n` +
    `━━━━━━━━━━━━━━━━━\n` +
    `*PHASE-01 — DATA ANALYST* 🎯\n` +
    `Secure a high-ranked internship in 30 days\n\n` +
    `*PHASE-02 — CDS OFFICER* 🎖️\n` +
    `Clear UPSC CDS in one attempt\n` +
    `━━━━━━━━━━━━━━━━━\n\n` +
    `*Sectors in each phase:*\n` +
    `🔬 Research — Intel & analysis\n` +
    `⚙️ Practical — Skills & training\n` +
    `🎯 Positions — Live opportunities\n` +
    `⚡ Implement — Daily execution\n\n` +
    `Current: *PHASE-0${state.phase} / ${SECTIONS[state.section].label}*\n\n` +
    `Use /help for all commands or just start typing!`,
    {
      parse_mode: "Markdown",
      reply_markup: {
        keyboard: [
          ["/status", "/sector", "/quickprompts"],
          ["/research", "/practical", "/positions", "/implementation"],
          ["/phase1", "/phase2", "/reset", "/help"],
        ],
        resize_keyboard: true,
      },
    }
  );
});

// /help
bot.onText(/\/help/, (msg) => {
  bot.sendMessage(
    msg.chat.id,
    `◆ *OBSESSION — COMMAND REFERENCE*\n\n` +
    `*Phase Control:*\n` +
    `/phase1 — Data Analyst mode (Internship)\n` +
    `/phase2 — CDS Officer mode (Defence)\n\n` +
    `*Sector Selection:*\n` +
    `/sector — Open sector menu\n` +
    `/research — Research sector\n` +
    `/practical — Practical Knowledge\n` +
    `/positions — Current Positions\n` +
    `/implementation — Implementation\n\n` +
    `*Quick Prompts:*\n` +
    `/quickprompts — Show suggested queries\n\n` +
    `*Utilities:*\n` +
    `/status — Current mode & progress\n` +
    `/reset — Clear conversation history\n` +
    `/help — This menu\n\n` +
    `━━━━━━━━━━━━━━━━━\n` +
    `*How to use:*\n` +
    `1️⃣ /phase1 → /research\n` +
    `2️⃣ Type: _"Which companies should I target?"_\n` +
    `3️⃣ Get precise, actionable intel\n\n` +
    `*No payment. No API key from you. Just use it.*`,
    { parse_mode: "Markdown" }
  );
});

// /status
bot.onText(/\/status/, (msg) => {
  const chatId = msg.chat.id;
  const state = getState(chatId);
  const ph = PHASES[state.phase];
  const sec = SECTIONS[state.section];

  bot.sendMessage(
    chatId,
    `◆ *OBSESSION STATUS REPORT*\n\n` +
    `*Mode:* ${ph.emoji} PHASE-0${state.phase} — ${ph.name}\n` +
    `*Mission:* ${ph.badge}\n` +
    `*Sector:* ${sec.emoji} ${sec.label}\n` +
    `*${daysInfo(state)}*\n` +
    `*Conversation turns:* ${Math.floor(state.history.length / 2)}\n\n` +
    `━━━━━━━━━━━━━━━━━\n` +
    `*Mission Progress:*\n` +
    `${state.phase === 1 ? "🔄 Phase 01 — IN PROGRESS\n⬜ Phase 02 — WAITING" : "✅ Phase 01 — COMPLETE\n🔄 Phase 02 — IN PROGRESS"}\n` +
    `━━━━━━━━━━━━━━━━━\n\n` +
    `*AI Engine:* Groq + Llama 3.3 70B _(FREE)_\n` +
    `Ready for your next query.`,
    { parse_mode: "Markdown" }
  );
});

// /phase1
bot.onText(/\/phase1/, (msg) => {
  const chatId = msg.chat.id;
  const state = getState(chatId);
  state.phase = 1;
  state.section = "research";
  state.history = [];
  state.startDate = new Date();

  bot.sendMessage(
    chatId,
    `🎯 *PHASE-01 ACTIVATED — DATA ANALYST*\n\n` +
    `Mission: SECURE HIGH-RANK INTERNSHIP IN 30 DAYS\n` +
    `Clock starts: NOW\n\n` +
    `━━━━━━━━━━━━━━━━━\n` +
    `Sectors online:\n` +
    `🔬 Research — Company intel & market\n` +
    `⚙️ Practical — SQL, Python, Stats, BI\n` +
    `🎯 Positions — Live openings & ATS\n` +
    `⚡ Implement — 30-day action plan\n` +
    `━━━━━━━━━━━━━━━━━\n\n` +
    `Select a sector and fire your query.`,
    { parse_mode: "Markdown", ...sectionKeyboard(chatId) }
  );
});

// /phase2
bot.onText(/\/phase2/, (msg) => {
  const chatId = msg.chat.id;
  const state = getState(chatId);
  state.phase = 2;
  state.section = "research";
  state.history = [];

  bot.sendMessage(
    chatId,
    `🎖️ *PHASE-02 ACTIVATED — CDS OFFICER*\n\n` +
    `Mission: CLEAR COMBINED DEFENCE SERVICES — ONE ATTEMPT\n\n` +
    `✅ Phase 01 — INTERNSHIP: ASSUMED COMPLETE\n` +
    `━━━━━━━━━━━━━━━━━\n` +
    `Sectors online:\n` +
    `🔬 Research — Syllabus & SSB process\n` +
    `⚙️ Practical — English, Maths, GK\n` +
    `🎯 Positions — UPSC CDS notifications\n` +
    `⚡ Implement — 6-month timetable\n` +
    `━━━━━━━━━━━━━━━━━\n\n` +
    `One attempt. No fallback. Select your sector.`,
    { parse_mode: "Markdown", ...sectionKeyboard(chatId) }
  );
});

// /sector
bot.onText(/\/sector/, (msg) => {
  bot.sendMessage(msg.chat.id, "◆ *SELECT SECTOR:*", {
    parse_mode: "Markdown",
    ...sectionKeyboard(msg.chat.id),
  });
});

// /quickprompts
bot.onText(/\/quickprompts/, (msg) => {
  const chatId = msg.chat.id;
  const state = getState(chatId);
  const sec = SECTIONS[state.section];

  bot.sendMessage(
    chatId,
    `◆ *QUICK INTEL — ${sec.emoji} ${sec.label}*\nTap any to send instantly:`,
    {
      parse_mode: "Markdown",
      ...quickKeyboard(state.phase, state.section),
    }
  );
});

// Sector shortcuts
["research", "practical", "positions", "implementation"].forEach((sec) => {
  bot.onText(new RegExp(`^\\/${sec}$`), (msg) => {
    const chatId = msg.chat.id;
    getState(chatId).section = sec;
    const s = SECTIONS[sec];
    bot.sendMessage(
      chatId,
      `${s.emoji} *Sector: ${s.label}*\n_${s.hint}_\n\nType your query or use /quickprompts for suggestions.`,
      { parse_mode: "Markdown" }
    );
  });
});

// /reset
bot.onText(/\/reset/, (msg) => {
  const state = getState(msg.chat.id);
  state.history = [];
  bot.sendMessage(
    msg.chat.id,
    "◆ *Conversation reset.*\nHistory cleared. Phase and sector unchanged.\n\nFire away.",
    { parse_mode: "Markdown" }
  );
});

// ── Inline button callbacks ───────────────────────────────────
bot.on("callback_query", async (query) => {
  const chatId = query.message.chat.id;
  const state = getState(chatId);
  const data = query.data;

  // Section select
  if (data.startsWith("sec_")) {
    const sec = data.replace("sec_", "");
    state.section = sec;
    const s = SECTIONS[sec];
    await bot.answerCallbackQuery(query.id, { text: `✓ ${s.label}` });
    bot.sendMessage(
      chatId,
      `${s.emoji} *Sector: ${s.label}*\n_${s.hint}_\n\nType your query or /quickprompts for ideas.`,
      { parse_mode: "Markdown" }
    );
  }

  // Quick prompt
  if (data.startsWith("quick_")) {
    const idx = parseInt(data.replace("quick_", ""));
    const prompt = QUICK[state.phase]?.[state.section]?.[idx];
    if (prompt) {
      await bot.answerCallbackQuery(query.id, { text: "Sending..." });
      bot.sendMessage(chatId, `_You asked:_ ${prompt}`, { parse_mode: "Markdown" });
      bot.sendChatAction(chatId, "typing");
      const reply = await askAI(chatId, prompt);
      const sec = SECTIONS[state.section];
      await safeSend(chatId, `${sec.emoji} *[${sec.label}]*\n\n${reply}`);
    }
  }
});

// ── Main message handler ──────────────────────────────────────
bot.on("message", async (msg) => {
  if (!msg.text || msg.text.startsWith("/")) return;

  const chatId = msg.chat.id;
  const state = getState(chatId);
  const sec = SECTIONS[state.section];

  bot.sendChatAction(chatId, "typing");
  const reply = await askAI(chatId, msg.text);
  await safeSend(chatId, `${sec.emoji} *[${sec.label}]*\n\n${reply}`);
});

// ── Error handling ────────────────────────────────────────────
bot.on("polling_error", (err) => console.error("Polling error:", err.message));
process.on("unhandledRejection", (err) => console.error("Unhandled:", err));

console.log("◆ PROJECT OBSESSION — Online");
console.log(`   AI Engine: Groq + ${MODEL} (FREE)`);
console.log("   Press Ctrl+C to stop.\n");
