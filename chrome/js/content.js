// The words. They come from sanjiv.uk and GitHub; do not change a number here without checking it there.
// PROJECTS is in story order, best first. The rooms themselves are listed in plan.js.
export const NAME = 'Sanjiv Karthikeyan';
export const SITE = 'https://sanjiv.uk/#work';
export const LINKS = [
  [
    "GitHub",
    "https://github.com/CriticalRegion"
  ],
  [
    "LinkedIn",
    "https://uk.linkedin.com/in/sanjiv-karthikeyan-0347b82b0"
  ],
  [
    "Sand Chef, the blog",
    "https://blog.sanjiv.uk"
  ],
  [
    "CV (PDF)",
    "https://sanjiv.uk/Sanjiv_Karthikeyan_CV.pdf"
  ]
];
export const PROJECTS = [
  {
    "id": "aftershock",
    "name": "Aftershock",
    "short": "Aftershock",
    "when": "Nov 2026",
    "event": "Build Circuit 2026, Shoreditch",
    "result": "Winner, Voice and Video Agents track, £1,000",
    "line": "After an earthquake, voice agents account for every resident and get each displaced family to a safe bed, in their own language and in their warden's voice.",
    "flow": [
      [
        "Quake",
        "simulated, 340 residents"
      ],
      [
        "Roll call",
        "voice agent, 25 languages"
      ],
      [
        "Allocate",
        "hard constraints first"
      ],
      [
        "Hold",
        "atomic, no double-booking"
      ],
      [
        "Brief",
        "lip-synced warden video"
      ]
    ],
    "points": [
      "Built at Deen Developers' application-only, 12-hour hackathon, where teams were picked on idea quality and everything was built on the day. Team of three, 87 commits.",
      "A browser ElevenLabs voice agent runs the post-quake roll call in the building warden's consented, cloned voice, recording each resident as safe, injured or trapped, who is with them and what they need. Trapped residents go to a human-approved coordinator queue, and check-in works in 25 languages.",
      "The allocation engine places all displaced households jointly, not greedily: hard constraints first (capacity, step-free access, pets, transport), scarce rooms kept for households with no alternative, then proximity. Every proposal says why it fits and why each alternative lost.",
      "An atomic Postgres hold_room() makes double-booking impossible. When a provider withdraws a room, only the affected households are re-planned and stale instructions are invalidated; state streams to a live Leaflet map over Supabase Realtime under row-level security.",
      "Nine Supabase Edge Functions run a simulated 340-resident, 12-block district. Approved families get a lip-synced warden video (ElevenLabs TTS and VEED Fabric) in about a minute.",
      "Open-sourced with one-command provisioning, an offline fixture-driven demo mode, and unit tests on allocation and name matching."
    ],
    "stack": [
      "TypeScript",
      "React",
      "Supabase",
      "Postgres",
      "ElevenLabs",
      "VEED",
      "Leaflet"
    ],
    "links": [
      [
        "Code on GitHub",
        "https://github.com/CriticalRegion/aftershock"
      ]
    ],
    "shots": [
      {"file": "map", "w": 1600, "h": 1000, "title": "The roll call map", "says": "The map during a simulated earthquake. Green residents are safe, orange are injured, and grey have not been reached yet. All of them are made up.", "from": "Running locally with its demo data, 25 December 2026", "alt": "Dark street map with blocks of flats filled with coloured dots, one for each resident"},
      {"file": "placement", "w": 1600, "h": 1450, "title": "A room proposed", "says": "The dashboard proposes a room for a household and says why the other rooms lost. The people are made up.", "from": "Running locally with its demo data, 25 December 2026", "alt": "Coordinator dashboard with 71 of 340 residents unaccounted for and a proposed hotel room"}
    ]
  },
  {
    "id": "voicevector",
    "name": "VoiceVector",
    "short": "VoiceVector",
    "when": "Nov 2026",
    "event": "Imperial AI Hack 2026, 500 people, invite-only",
    "result": "Bounty winner",
    "line": "An air traffic control simulator: speak on push-to-talk and AI pilots answer in their own voices, sometimes making realistic mistakes on purpose, over real Gatwick airspace.",
    "flow": [
      [
        "Push to talk",
        "browser audio capture"
      ],
      [
        "Speech to text",
        "streams while you talk"
      ],
      [
        "Parse",
        "ATC grammar, Haiku fallback"
      ],
      [
        "Pilot logic",
        "mistakes planned, never random"
      ],
      [
        "Readback",
        "re-parsed before it is spoken"
      ],
      [
        "Pilot voice",
        "0.41 s median, end to end"
      ]
    ],
    "points": [
      "I built the real-time voice pipeline: speech to text, parsing, readback and text to speech, with a median 0.41 s from releasing the key to hearing the pilot (own benchmark).",
      "LLMs handle speech while a deterministic simulator flies the aircraft and grades the trainee on 29 rules. ElevenLabs, fal and Claude Haiku sit behind a FastAPI and WebSocket backend.",
      "Every transmission is timed across 15 stages. A CRF tagger trained on real controller transcripts reaches 0.98 span F1 against our grammar's labels.",
      "Team of three, about 20 hours, more than 1,200 automated tests."
    ],
    "stack": [
      "Python",
      "FastAPI",
      "WebSockets",
      "React",
      "ElevenLabs",
      "fal",
      "Claude Haiku"
    ],
    "links": [
      [
        "Code on GitHub",
        "https://github.com/tizzy1/VoiceVector"
      ]
    ],
    "shots": [
      {"file": "airspace", "w": 1600, "h": 1000, "title": "The airspace", "says": "The 3D view for anyone watching: five simulated flights near Gatwick.", "from": "Running locally without voice keys, so the clearance was typed, 25 December 2026", "alt": "Wireframe airspace with five aircraft and a list of their levels and speeds"},
      {"file": "radar", "w": 1600, "h": 1000, "title": "The radar", "says": "The controller’s radar. A clearance was understood, read back by the pilot and scored.", "from": "Running locally without voice keys, so the clearance was typed, 25 December 2026", "alt": "Radar screen with five aircraft tags, the clearance and the pilot’s readback underneath"},
      {"file": "chase", "w": 1600, "h": 1000, "title": "One flight", "says": "Following one flight as it goes down to the 4,000 feet it was cleared to.", "from": "Running locally without voice keys, so the clearance was typed, 25 December 2026", "alt": "A 3D aircraft seen from behind with its flight details at the side"}
    ]
  },
  {
    "id": "callit",
    "name": "Call It",
    "short": "Call It",
    "when": "Dec 2026",
    "event": "Fulham kickoff() hackathon, Temporal's Build a Coach challenge",
    "result": "Team of three, one afternoon",
    "line": "A second-screen football game: call which player is fading, the AI coach goes on record too, and real tracking data settles every call.",
    "flow": [
      [
        "Tap",
        "a sealed call"
      ],
      [
        "Wait",
        "child Workflow per call"
      ],
      [
        "Query",
        "ClickHouse, tens of ms"
      ],
      [
        "Settle",
        "code decides the verdict"
      ],
      [
        "Survive",
        "retries and SIGKILL"
      ]
    ],
    "points": [
      "Built in one afternoon as a team of three (47 commits). Fans tap the player they think is tiring; each call is sealed and settled at its due minute as called it, game slowed, still going or not enough data.",
      "The verdict separates a tired player from a slowing game: his high-speed running per tracked minute is compared with his own first 20 minutes and with his team-mates in the same line. SQL picks the numbers, code decides the verdict, and a guardrail replaces any coach line with a wrong number or an injury claim.",
      "Temporal runs the match: one Workflow holds it, one feeds it minute by minute, and every call is a child Workflow that waits for its due minute. Seven kinds of outside call are retried, heartbeating Activities, and the Workflow code has no outage handling.",
      "About a million SkillCorner tracking positions from a real A-League match load into ClickHouse and answer each query in tens of milliseconds. A kill test sends SIGKILL to the worker mid-match and replays every Workflow history: no call lost, none counted twice."
    ],
    "stack": [
      "Python",
      "Temporal",
      "ClickHouse",
      "Langfuse",
      "FastAPI",
      "React"
    ],
    "links": [],
    "code": "Code is private.",
    "shots": [
      {"file": "calls", "w": 1600, "h": 824, "title": "Settled calls", "says": "One call was right. Another was wrong, because the whole game slowed.", "from": "The real interface, running locally on sample data with invented teams and players, 25 December 2026", "alt": "Match clock at 81 minutes, a list of players, and calls marked called it and wrong, game slowed"},
      {"file": "worker-down", "w": 1600, "h": 824, "title": "The worker is down", "says": "The worker is down. The match clock is held and a new call waits in the queue.", "from": "The real interface, running locally on sample data with invented teams and players, 25 December 2026", "alt": "The same screen, dimmed, with a red panel saying the worker is down and will be back in two seconds"}
    ]
  },
  {
    "id": "clawback",
    "name": "Clawback",
    "short": "Clawback",
    "when": "Dec 2026",
    "event": "NS27 Arctic Express, Helsinki, CREEM × Keenable track",
    "result": "200 hackers competing for 40 seats to Lapland",
    "line": "Proves when telecom operators charge loyal customers more than new ones for the identical plan, and helps them claw the difference back.",
    "flow": [
      [
        "Search and fetch",
        "2.8 s budget, cache fallback"
      ],
      [
        "Parse",
        "verbatim quotes and timestamps"
      ],
      [
        "Corroborate",
        "two or more independent hosts"
      ],
      [
        "Claim",
        "the dated price gap"
      ],
      [
        "Pay",
        "CREEM, 20% of the gap"
      ]
    ],
    "points": [
      "A full-stack Next.js app built in the one-day round: 415 commits in a day.",
      "An evidence pipeline on Keenable search and fetch: deterministic parsers pull prices and contract terms with verbatim quotes and timestamps (44 reads, 22 plans, six Finnish and German hosts). A gap is claimed only when two or more independent hosts quote the same dated new-customer price.",
      "A latency-bounded live path: each join tries a live search-and-fetch within a 2.8 s budget and falls back to a labelled cache, so the product never blocks on an outside API.",
      "CREEM payments end to end: per-user checkout at 20% of the proven gap (capped), HMAC-SHA256 webhook verification over the raw body with event-ID de-duplication, a 4 s polling fallback for lost webhooks, and pay-it-forward single-use discount codes.",
      "Claude Haiku with a forced tool-call schema reads plan and price from operators' free-text offers; plain code, not the model, checks every claim against sourced prices. Rate limiting, an admin-token guard and an Upstash Redis store harden the API."
    ],
    "stack": [
      "TypeScript",
      "Next.js",
      "CREEM",
      "Keenable",
      "Claude Haiku",
      "Upstash Redis"
    ],
    "links": [
      [
        "Code on GitHub",
        "https://github.com/CriticalRegion/Clawback"
      ],
      [
        "Live site",
        "https://clawback-theta.vercel.app"
      ]
    ],
    "shots": [
      {"file": "wall", "w": 1440, "h": 810, "title": "The wall", "says": "One person pays €40.99 for a plan that new customers get for €34.99, as quoted by three sites.", "from": "Frame from the demo video in the project’s repository", "alt": "Price chart with three white dots at 34.99 euros and a red dot at 40.99 euros"},
      {"file": "phone", "w": 440, "h": 951, "title": "On the phone", "says": "The same gap on the customer’s phone.", "from": "Frame from the demo video in the project’s repository", "alt": "Phone screen saying the operator sells the exact plan to new customers for 34.99 euros"},
      {"file": "won", "w": 1440, "h": 744, "title": "Clawed back", "says": "A written offer matched the new-customer price: €72 back. The offer is a demo one, written by the team.", "from": "Frame from the demo video in the project’s repository", "alt": "The same chart with the dot now gold and 72 euros clawed back"}
    ]
  },
  {
    "id": "eeg",
    "name": "EEG seizure prediction",
    "short": "EEG seizures",
    "when": "Jul 2026",
    "event": "Greenzyme research grant",
    "result": "89% out of sample, up to 15 minutes ahead",
    "line": "Predicts the onset of epileptic seizures from raw EEG signals up to 15 minutes before they start.",
    "flow": [
      [
        "Record",
        "raw EEG, CHB-MIT"
      ],
      [
        "Clean",
        "artefact filtering"
      ],
      [
        "Model",
        "1D-CNN and Transformer"
      ],
      [
        "Warn",
        "up to 15 minutes ahead"
      ]
    ],
    "points": [
      "A 1D-CNN and Transformer sequence model trained on the public PhysioNet CHB-MIT dataset.",
      "An MNE-Python pipeline filters artefact noise; training ran in parallel on an NVIDIA DGX Spark.",
      "Reached 89% out-of-sample accuracy and won a research grant from Greenzyme, an early-stage machine-learning startup, to keep working on early warning."
    ],
    "stack": [
      "Python",
      "PyTorch",
      "MNE-Python"
    ],
    "links": []
  },
  {
    "id": "frontline",
    "name": "Frontline",
    "short": "Frontline",
    "when": "Nov 2026",
    "event": "Oxford FinHack 2026, powered by Devin",
    "result": "Team of four, deployed on Vercel",
    "line": "An AI caseworker that helps council residents in a money emergency find support, in their own language, while a human makes every decision.",
    "flow": [
      [
        "Resident",
        "chats in their language"
      ],
      [
        "Model",
        "proposes facts with evidence"
      ],
      [
        "Rules",
        "tested council functions"
      ],
      [
        "Consent",
        "covers the current drafts"
      ],
      [
        "Caseworker",
        "a human decides"
      ]
    ],
    "points": [
      "Built at an 80+ person fintech hackathon at Oxford Edge, powered by Cognition's Devin. Team of four, 165 commits.",
      "An LLM tool-calling loop (Gemini, with OpenAI and scripted fallbacks) where the model only proposes facts backed by the resident's own words. Tested, deterministic functions encoding Oxford City Council's published Council Tax Reduction rules decide outcomes and write every draft, so the model can never set an amount.",
      "Safety lives on the server across 16 API routes: queue writes return HTTP 409 without consent covering the current drafts, per-case locks serialise turns, text to speech only speaks stored replies, and a new rule needs a named human reviewer.",
      "Devin generated a new eligibility skill (Cambridge Council Tax Reduction), shipped switched off pending sign-off. A debt-netting module cancels circular invoice loops between local businesses without moving money.",
      "A trilingual resident interface (English, Spanish, Arabic) with voice playback, and a caseworker console that maps cases onto OpenStreetMap building footprints."
    ],
    "stack": [
      "TypeScript",
      "Next.js",
      "Gemini",
      "Neon Postgres",
      "ElevenLabs",
      "Devin"
    ],
    "links": [
      [
        "Code on GitHub",
        "https://github.com/CriticalRegion/oxford-finhack-26"
      ],
      [
        "Live site",
        "https://oxford-finhack-26.vercel.app"
      ]
    ],
    "shots": [
      {"file": "console", "w": 1600, "h": 900, "title": "The caseworker’s desk", "says": "The agent has found help for a household and waits for a person to approve it. Every case is made up.", "from": "Running locally in its scripted mode, 25 December 2026", "alt": "Dark console with a list of cases, a 3D street map, the conversation and buttons to approve"},
      {"file": "resident", "w": 780, "h": 1600, "title": "The resident’s phone", "says": "The assistant asks one question at a time and shows what it understood.", "from": "Running locally in its scripted mode, 25 December 2026", "alt": "Phone chat in which a resident says their hours were cut"}
    ]
  },
  {
    "id": "iris",
    "name": "Iris",
    "short": "Iris",
    "when": "Nov 2026",
    "event": "Retail AI and Agents Hackathon, London",
    "result": "Nebius and NVIDIA Retail AI track, team of four",
    "line": "Turns a salon's next-week bookings and a photo of the shelf into a supplier basket the owner approves, before anything runs out.",
    "flow": [
      [
        "Intake",
        "shelf photo or a note"
      ],
      [
        "Confirm",
        "the owner checks the rows"
      ],
      [
        "Project",
        "seven days of bookings"
      ],
      [
        "Source",
        "typed supplier search"
      ],
      [
        "Approve",
        "exactly one order"
      ]
    ],
    "points": [
      "Built at Fresha in London with 180+ registered builders.",
      "Multimodal intake: shelf photos go to a vision-language model (Gemma 3 27B) and text notes to NVIDIA Nemotron-3-Nano-30B-A3B on Nebius Token Factory, both into one validated, SKU-matched schema. Nothing changes stock until the owner confirms.",
      "A time-ordered seven-day projection (bookings × per-service product recipes) finds the exact appointment where each product runs out.",
      "A sourcing agent on a typed, read-only search_suppliers tool, adapted from one of four NVIDIA retail blueprints, with hard filters, deterministic ranking and live Tavily discovery. A rejected proposal re-runs with the owner's feedback as constraints.",
      "Every number is computed in code, each AI step has a labelled fallback, and idempotent ordering is verified by 17 headless end-to-end checks."
    ],
    "stack": [
      "Python",
      "FastAPI",
      "React",
      "Nebius",
      "Nemotron",
      "Gemma 3",
      "Tavily"
    ],
    "links": [
      [
        "Code on GitHub",
        "https://github.com/CriticalRegion/RetailHack26"
      ]
    ],
    "shots": [
      {"file": "week", "w": 1600, "h": 1075, "title": "The week ahead", "says": "The clay runs out on Friday at 11:00, and 22 bookings are at risk.", "from": "Running locally with its demo data, 25 December 2026", "alt": "Stock page with seven days of appointments, Friday, Saturday and Monday marked red"},
      {"file": "supplier", "w": 1600, "h": 1075, "title": "The suggestion", "says": "Iris suggests an order that arrives in time, and shows what else it checked.", "from": "Running locally with its demo data, 25 December 2026", "alt": "Suggested order of two pots of clay for 26.50 pounds with an approve button"},
      {"file": "ordered", "w": 1600, "h": 1075, "title": "Approved", "says": "After the owner approves: one simulated order, and the week is covered.", "from": "Running locally with its demo data, 25 December 2026", "alt": "The same week, now green, with one simulated order placed"}
    ]
  },
  {
    "id": "regime",
    "name": "Volatility regime system",
    "short": "Regime system",
    "when": "Nov 2026",
    "event": "Research for Queen's Tower Exchange",
    "result": "The detector works; the edge did not survive costs",
    "line": "Detects whether a market is calm, normal or wild, and trades only when a regime's pattern is statistically real and beats the full cost of trading.",
    "flow": [
      [
        "Deseasonalise",
        "remove the intraday cycle"
      ],
      [
        "Regime",
        "3-state HMM, filtered"
      ],
      [
        "Alarm",
        "5-minute vol over 2.5× the hour"
      ],
      [
        "Gate",
        "|t| ≥ 2 and beats the cost"
      ],
      [
        "Trade",
        "or sit out"
      ]
    ],
    "points": [
      "Three layers: a slow regime layer (rolling-volatility terciles, or a 3-state HMM using filtered probabilities so no future data leaks in), a fast shock alarm that stops trading when the last five minutes run 2.5× the previous hour, and a decision layer that uses a pattern only if |t| ≥ 2 and the expected move beats spread plus fees.",
      "Ranks QTE instruments by break-even strength first: how strong a pattern must be just to pay for the round trip.",
      "In simulation the detector is right 76% of the time (guessing gets 33%) and catches 97% of truly wild bars, a median four bars late. On real five-minute data, volatility after a wild label runs 1.3 to 2.1 times that after a calm one.",
      "The honest result: after QTE's 0.30 bp taker fee, no regime pattern on real data cleared the bar reliably, so the system sits out. An intraday momentum strategy tested on 723 days across 12 names lost after costs (t = −3.5) and stays in the repo as a record."
    ],
    "stack": [
      "Python",
      "hmmlearn",
      "statsmodels",
      "pandas",
      "SciPy",
      "Alpaca data"
    ],
    "links": [],
    "code": "Code is private.",
    "shots": [
      {"file": "day", "w": 1430, "h": 1430, "title": "One simulated day", "says": "One simulated day: the price, how hard it moved, the true state, and what the detector made of it.", "from": "Plot drawn by the project’s own code from simulated prices", "alt": "Five stacked charts of price, volatility and coloured bands for calm, normal and wild"}
    ]
  },
  {
    "id": "kinetic",
    "name": "Kinetic Ring",
    "short": "Kinetic Ring",
    "when": "Nov 2026",
    "event": "KCL First Year Hackathon, theme: rebuild something old for 2026",
    "result": "Team of three",
    "line": "Living-room motion sports with just a laptop webcam: box a bot, keep goal or fight a friend online, coached by Snowflake Cortex.",
    "flow": [
      [
        "Webcam",
        "video stays on the device"
      ],
      [
        "Pose",
        "MediaPipe in a worker"
      ],
      [
        "Detect",
        "punch type from 3D pose"
      ],
      [
        "Store",
        "a row per punch"
      ],
      [
        "Coach",
        "Cortex coach card"
      ]
    ],
    "points": [
      "I built the Snowflake backend and took it live on a real account, then added a motion recorder and replay scoring to tune the punch detectors on real webcam recordings.",
      "Pose tracking (MediaPipe) runs in a Web Worker in the browser, so video never leaves the device; jab, cross, hook and uppercut are classified live from 3D pose.",
      "Every punch becomes a row in Snowflake. Dynamic Tables roll punches into form and progress, and Cortex writes a schema-validated coach card after each round.",
      "Online one-on-one through a WebSocket relay, plus keyboard and mock-backend modes so it runs without a camera or the internet."
    ],
    "stack": [
      "TypeScript",
      "three.js",
      "MediaPipe",
      "Snowflake",
      "Express"
    ],
    "links": [
      [
        "Code on GitHub",
        "https://github.com/rohansharmacode/motion-boxing"
      ],
      [
        "Live site",
        "https://motion-boxing.onrender.com"
      ]
    ],
    "shots": [
      {"file": "round", "w": 1600, "h": 900, "title": "In the ring", "says": "A round against the bot, played on the keyboard.", "from": "Running locally, 25 December 2026", "alt": "Neon boxing ring with a robot opponent taking a punch and a two-hit combo"},
      {"file": "coach", "w": 1600, "h": 900, "title": "The coach card", "says": "After losing that round. It ran offline, so the leaderboard is sample data.", "from": "Running locally in its offline mode, 25 December 2026", "alt": "Results screen saying defeated, with punch numbers, tips and a top ten"},
      {"file": "menu", "w": 1600, "h": 900, "title": "Pick a sport", "says": "The first screen of the live site.", "from": "Screenshot of the live site, 25 December 2026", "alt": "Menu of motion sports: boxing, goalkeeper, archery, bowling, table tennis and tennis"}
    ]
  },
  {
    "id": "delay",
    "name": "Delay Repay Bot",
    "short": "Delay Repay Bot",
    "when": "Nov 2026",
    "event": "Replit × Corgi Builders Breakfast Hack",
    "result": "One morning, team of two, theme: save time",
    "line": "Reads UK rail e-ticket emails, works out each journey's delay and drafts the Delay Repay claim before its 28-day deadline.",
    "flow": [
      [
        "Email",
        "a UK rail e-ticket"
      ],
      [
        "Extract",
        "regex first, LLM fallback"
      ],
      [
        "Band",
        "delay to compensation"
      ],
      [
        "Draft",
        "claim before day 28"
      ]
    ],
    "points": [
      "Applies the compensation bands, from 25% at 15 to 29 minutes up to a full return fare at 120 minutes or more.",
      "Regex-first extraction of operator, route, times, fare and booking reference, with an LLM fallback for tickets the rules cannot read. Band maths and claim drafting are pure functions shared by every screen.",
      "Before building we researched 15 candidate problems, each with sourced evidence, a root cause, an MVP scope and a demo script. The UI comes from our team's own component registry."
    ],
    "stack": [
      "TypeScript",
      "React 19",
      "Tailwind CSS v4",
      "Replit"
    ],
    "links": [
      [
        "Code on GitHub",
        "https://github.com/CriticalRegion/corgi-cafe-ui"
      ],
      [
        "Research on GitHub",
        "https://github.com/CriticalRegion/corgi-cafe-hack"
      ]
    ],
    "shots": [
      {"file": "wallet", "w": 1600, "h": 1000, "title": "The journeys", "says": "Five example journeys. Three were late enough to claim, £47.28 in all.", "from": "Running locally with its demo data, 25 December 2026", "alt": "List of five train journeys with minutes late and the money owed"},
      {"file": "claim", "w": 1280, "h": 760, "title": "The claim", "says": "The claim, filled in from the ticket. The passenger is made up and nothing is sent.", "from": "Running locally with its demo data, 25 December 2026", "alt": "Claim form with route, fare, minutes late and the letter to the train company"}
    ]
  },
  {
    "id": "copilot",
    "name": "Air-gapped quant research copilot",
    "short": "Quant copilot",
    "when": "Sep 2026",
    "event": "Personal research",
    "result": "An 8B model in 4 bits, fully offline",
    "line": "A research assistant that writes quantitative code offline, so no data ever leaves the machine.",
    "flow": [
      [
        "Dataset",
        "quant formulas and docs"
      ],
      [
        "Fine-tune",
        "QLoRA, 8B, on a DGX"
      ],
      [
        "Quantise",
        "4-bit GGUF"
      ],
      [
        "Run",
        "llama.cpp, offline"
      ]
    ],
    "points": [
      "Fine-tuned an 8-billion-parameter LLM with QLoRA on an NVIDIA DGX and converted the weights to 4-bit GGUF.",
      "Curated an instruction-tuning set of quant finance formulas, statistical-arbitrage strategies and statsmodels documentation.",
      "Runs through llama.cpp on a resource-constrained edge device, with no cloud API."
    ],
    "stack": [
      "Python",
      "QLoRA",
      "GGUF",
      "llama.cpp"
    ],
    "links": []
  },
  {
    "id": "hnn",
    "name": "Hybrid neural network forecaster",
    "short": "HNN forecaster",
    "when": "Jul 2025",
    "event": "Templeton Scholarship Award",
    "result": "MAE 18% below an ARIMA baseline",
    "line": "A CNN-LSTM that reads price action as images to forecast short-term equity moves.",
    "flow": [
      [
        "Prices",
        "one-hour bars"
      ],
      [
        "Encode",
        "Gramian angular fields"
      ],
      [
        "Model",
        "CNN-LSTM"
      ],
      [
        "Compare",
        "18% lower MAE than ARIMA"
      ]
    ],
    "points": [
      "Hourly prices become 2D matrices through Gramian Angular Difference Fields, so a CNN can read their shape.",
      "Mean absolute error 18% below an ARIMA baseline.",
      "Audited for look-ahead bias and training leakage with strictly unseen, multi-asset validation sets."
    ],
    "stack": [
      "Python",
      "PyTorch",
      "statsmodels",
      "yfinance"
    ],
    "links": []
  },
  {
    "id": "aivshi",
    "name": "AI vs HI",
    "short": "AI vs HI",
    "when": "Jun 2025",
    "event": "AI vs HI Hackathon",
    "result": "Top 10 finish",
    "line": "A real-time multiplayer game built on the Turing test: can players tell an empathetic AI from a human?",
    "flow": [
      [
        "Join",
        "a live room"
      ],
      [
        "Sync",
        "real-time game state"
      ],
      [
        "Chat",
        "with a human or an AI"
      ],
      [
        "Guess",
        "who was who"
      ]
    ],
    "points": [
      "Wrote the backend in JavaScript and fixed the concurrency bugs that kept game state from staying in sync during live play.",
      "Deployed on Firebase serverless hosting so people could test it without a dedicated server."
    ],
    "stack": [
      "JavaScript",
      "Python",
      "Firebase"
    ],
    "links": [],
    "code": "The app\u2019s code is private.",
    "shots": [
      {"file": "start", "w": 1600, "h": 1000, "title": "The first screen", "says": "The game was called Doppelganger Duel.", "from": "The game’s interface, running locally. The other players and answers are built-in samples, 25 December 2026", "alt": "Title screen reading Doppelganger Duel with buttons to create or join a room"},
      {"file": "vote", "w": 1600, "h": 1000, "title": "The vote", "says": "Which answers came from a person, and which from the AI?", "from": "The game’s interface, running locally. The other players and answers are built-in samples, 25 December 2026", "alt": "Six written answers, each with a Human button and an AI button"}
    ]
  },
  {
    "id": "wealth",
    "name": "Wealth inequality simulation",
    "short": "Wealth sim",
    "when": "Jun 2025",
    "event": "Young Economist of the Year entry",
    "result": "Baby bonds lowered the Gini coefficient",
    "line": "An agent-based model of whether baby bonds narrow wealth gaps better than one-off cash injections.",
    "flow": [
      [
        "Agents",
        "kinetic exchange model"
      ],
      [
        "Policy",
        "baby bonds or cash"
      ],
      [
        "Simulate",
        "many random trades"
      ],
      [
        "Measure",
        "Gini and poverty traps"
      ]
    ],
    "points": [
      "Adapted the Chakraborti–Chakrabarti kinetic exchange model into a stochastic agent-based simulation in Python.",
      "In the simulation, baby bonds lowered the Gini coefficient and broke poverty traps, while standard capital injections were reabsorbed by the top of the distribution.",
      "Sensitivity analysis showed long-run outcomes depend strongly on saving propensities."
    ],
    "stack": [
      "Python",
      "NumPy"
    ],
    "links": []
  },
  {
    "id": "redacted",
    "name": "Project ██████████",
    "short": "██████████",
    "when": "████ to now",
    "event": "Level ██, below the coin hall",
    "result": "This room is not on the map",
    "line": "A room full of machines that work all night without asking anyone anything. Most of this page has been blacked out.",
    "flow": [["Wake", "everyone, at once"], ["Tell", "them the time left"], ["Share", "█████ ██████"], ["Judge", "█████████"], ["Remember", "for next time"]],
    "points": [
      "It started with one machine that forgot everything overnight. So it was given a ██████ and a clock.",
      "Then there were ████ of them, and they could read each other's notes. One of them does nothing but judge the others, and it has never met them.",
      "They do not stop to ask. They decide, write down why, and carry on until ██████████████.",
      "██████ ████ ███████ ██ ███. Do not switch it off at the wall."
    ],
    "stack": ["██████", "█████████", "████"],
    "links": []
  }
];
export const DOORS = [
  {
    "id": "queens-tower",
    "name": "Queen's Tower Exchange",
    "short": "Queen's Tower",
    "when": "Oct 2026 to now",
    "event": "Imperial College London",
    "result": "One of 8 first-years selected, under 5% acceptance",
    "line": "Quant trader and researcher on Imperial's financial-markets simulation, which runs on live market data.",
    "flow": [
      [
        "Pairs",
        "cointegration, Engle–Granger and Johansen"
      ],
      [
        "Model",
        "mean reversion, Ornstein–Uhlenbeck half-life"
      ],
      [
        "Detect",
        "3-state HMM and a CUSUM filter"
      ],
      [
        "React",
        "reduce-only orders inside 150 ms"
      ]
    ],
    "points": [
      "The stat-arb pairs reached a backtested Sharpe ratio of 1.84 after fees.",
      "The regime filter cut backtested maximum drawdown by 28%.",
      "First year of a BSc in Economics, Finance and Data Science at Imperial, and a member of the Algorithmic Trading Society."
    ],
    "stack": [
      "Python",
      "statsmodels",
      "hmmlearn"
    ],
    "links": []
  },
  {
    "id": "foundry",
    "name": "The foundry",
    "short": "The foundry",
    "when": "Dec 2026",
    "event": "Open source",
    "result": "",
    "castings": true,
    "line": "Fixes sent upstream to the machine-learning libraries I run models with. A merged fix sets solid. One in review is still liquid.",
    "flow": [],
    "points": [],
    "stack": [],
    "links": []
  },
  {
    "id": "classified",
    "name": "The black building",
    "short": "████████",
    "when": "██ 2026",
    "event": "Case file 05",
    "result": "Classified",
    "redacted": true,
    "line": "Three of us enter hackathons together, each running a coding agent. This is what our agents run on.",
    "flow": [],
    "points": [
      "A hackathon harness for teams of one to four. It ██████ with ████████, watches the clock, and coordinates the team through ██████.",
      "Our agents share ████████, not ██████.",
      "Night ██████: what the agents get up to while we sleep.",
      "That is all you get."
    ],
    "stack": [],
    "links": []
  }
];
export const PULL_REQUESTS = [
  {
    "repo": "bitsandbytes",
    "n": 2175,
    "state": "merged",
    "what": "Sets the right thread limit for Blackwell sm_120 and sm_121 GPUs",
    "url": "https://github.com/bitsandbytes-foundation/bitsandbytes/pull/2175"
  },
  {
    "repo": "bitsandbytes",
    "n": 2174,
    "state": "merged",
    "what": "Fixes the test hook so each test runs once, not twice",
    "url": "https://github.com/bitsandbytes-foundation/bitsandbytes/pull/2174"
  },
  {
    "repo": "llama.cpp",
    "n": 33807,
    "state": "review",
    "what": "Fixes a startup crash in llama-server at batch size 1",
    "url": "https://github.com/ggml-org/llama.cpp/pull/33807"
  },
  {
    "repo": "Ollama",
    "n": 20192,
    "state": "review",
    "what": "Honours use_mmap on Linux machines with integrated GPUs",
    "url": "https://github.com/ollama/ollama/pull/20192"
  },
  {
    "repo": "FlashAttention",
    "n": 3315,
    "state": "review",
    "what": "Checks head dimensions up front on SM120 GPUs",
    "url": "https://github.com/Dao-AILab/flash-attention/pull/3315"
  },
  {
    "repo": "bitsandbytes",
    "n": 2182,
    "state": "review",
    "what": "Handles empty tensors in CUDA blockwise quantisation",
    "url": "https://github.com/bitsandbytes-foundation/bitsandbytes/pull/2182"
  },
  {
    "repo": "NVIDIA CUTLASS",
    "n": 4017,
    "state": "review",
    "what": "Accepts debug{...} as a compact compile option in the CuTe DSL",
    "url": "https://github.com/NVIDIA/cutlass/pull/4017"
  },
  {
    "repo": "stable-diffusion.cpp",
    "n": 2560,
    "state": "review",
    "what": "Keeps WebM video output when the audio track cannot be added",
    "url": "https://github.com/leejet/stable-diffusion.cpp/pull/2560"
  }
];
