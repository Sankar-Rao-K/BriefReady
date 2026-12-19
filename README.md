# BriefReady

**Turn one vague project request into a clear, traceable project brief, without inventing a single requirement.**

BriefReady takes an informal request such as a WhatsApp chat, an email thread or a rough idea, and shows exactly
what it **confirms**, what is **unclear** and what is **missing**. Every confirmed point quotes the client's own
words. The client answers questions and approves the brief on a private link. When they ask for more later,
BriefReady shows whether it was agreed, is a change, or is new work.

> **Live: https://breifready-seven.vercel.app** · press **Try the demo** (no account needed) · Team Hirespirit

---

## New in Round 3

| Promised in Round 2 | What works now | Where |
| --- | --- | --- |
| **1. Conversation import** | Upload a WhatsApp `.txt` export or paste an email thread. Each message keeps its sender and time, and each finding points to the exact message. If the client changed the budget, date or another decision, both statements are shown, the latest is suggested and the user chooses. English and Hinglish. | `parseChat.js`, `conflicts.js`, `ImportChat.jsx`, `analyze` |
| **2. Secure client portal** | A private link to one saved version. No account needed. The client sees the brief with their own quotes, answers questions (also "I'm not sure yet") and approves or asks for changes. Answers return to the builder, who re-analyses with them. The link can be turned off, and shows what changed since the last version. | `portal`, `ClientPortal.jsx`, `ShareLinkPanel.jsx` |
| **3. Scope-change guard** | Paste a new client message after approval. Each request is marked already in scope, change or new work, with the client's quote and the matching brief line. Time and cost stay "To be confirmed" until the builder fills them in, and the client approves the change request on the same link. | `scope-check`, `ScopeGuard.jsx` |

Also new: a one-click demo without an account, an hourly AI limit per visitor, word-based scope checks when AI is down,
and an [evaluation set](eval/README.md) with a script that anyone can run.

## Contents

1. [The problem](#1-the-problem)
2. [Our approach](#2-our-approach)
3. [Features](#3-features)
4. [User flows](#4-user-flows)
5. [How an analysis works](#5-how-an-analysis-works)
6. [Trust rules: no assumptions as facts](#6-trust-rules-no-assumptions-as-facts)
7. [System architecture](#7-system-architecture)
8. [Data model and security](#8-data-model-and-security)
9. [Technology stack](#9-technology-stack)
10. [Repository structure](#10-repository-structure)
11. [Running and deploying](#11-running-and-deploying)
12. [Testing and verification](#12-testing-and-verification)
13. [Limitations and roadmap](#13-limitations-and-roadmap)
14. [Tools and AI disclosure](#14-tools-and-ai-disclosure)
15. [Team](#15-team)

---

## 1. The problem

Freelancers, students and small teams often receive requests like:

> "Need a nice website for my tuition centre. Should look professional. Please do it fast, exam season is coming."

The request names a deliverable but leaves almost everything open: which pages, what "professional" means, who
provides the content, the actual deadline, the budget and what "finished" means. Builders either ask many
scattered follow-up questions or start work on guesses. Guesses become scope disputes, rework and unpaid time.

## 2. Our approach

BriefReady separates what the client **said** from what still **needs deciding**:

| Label | Meaning | Example from the request above |
| --- | --- | --- |
| **Confirmed** | Stated clearly. Always shown with the exact quote. | "website for my tuition centre" |
| **Unclear** | Mentioned, but vague or open to interpretation. Quoted. | "professional", "fast", "exam season" |
| **Missing** | An important decision the request does not mention. | Pages, content owner, budget, hosting, definition of done |
| **Current practice** | What they do today, not a new requirement. | "we take orders on WhatsApp now" |

Only Confirmed details enter the brief. Everything else appears as **"To be confirmed"** and becomes a question for
the client.

## 3. Features

| Area | What the user can do |
| --- | --- |
| **Input** | Import a WhatsApp chat or email thread, paste a request (up to 20,000 characters), dictate it by voice, load a sample, build an idea from scratch with guided questions, or improve an existing idea |
| **Analysis** | Instant rule-based scan, then AI extraction of deliverables, pages, features, constraints, deadline, budget (₹), content owner, hosting and definition of done |
| **Traceable review** | Findings grouped as Confirmed / Unclear / Missing / Current practice; vague words highlighted in the original text; click a finding to highlight its exact source phrase |
| **Editing** | Relabel, edit, accept, dismiss (with undo) or add findings; AI items stay marked as suggestions until accepted |
| **Clarification** | Prioritised plain-language questions; answer them in the chat or the panel; re-analyse with the client's answers while the original text stays untouched |
| **Brief and checklist** | Editable brief built only from Confirmed findings, with "To be confirmed" for every open field, plus a deliverables checklist |
| **Final PRD** | Six-section PRD (overview, confirmed scope, current vs target, budget and timeline, open decisions, definition of done), optionally polished by AI using only accepted findings |
| **Changed decisions** | Both statements side by side with sender and time; neither enters the brief until the user chooses |
| **Client portal** | Private link to one version, answers, approval or change request, "what changed" view, turn off at any time |
| **Scope guard** | New messages compared with the approved brief; change requests sent to the client's link |
| **Sharing and export** | Copy questions, Markdown download, Save as PDF, WhatsApp-ready summary |
| **Project tracker** | Milestones with owner, due date and ₹ amount, synced from the brief, with a shareable progress link |
| **Accounts and saved projects** | Sign in, save projects as numbered versions, reopen and delete them (delete removes all related data) |
| **History** | Timeline of every analysis, edit, answer, approval and save |
| **Accessibility** | Keyboard navigation, skip link, screen-reader announcements, labelled controls, reduced-motion support, mobile layout |

## 4. User flows

### 4.1 Overall journey

```mermaid
flowchart TD
    A[Open BriefReady] --> B{Choose role}
    B -->|Freelancer| C[Paste a client request<br/>or scope by stream]
    B -->|Client| D{Starting point}
    D -->|Have a message| C
    D -->|Only an idea| E[Build an idea from scratch<br/>guided questions]
    D -->|Existing idea| F[Improve my existing idea]
    E --> G[Answers become a request]
    F --> G
    C --> H[Analyse]
    G --> H
    H --> I[Review findings<br/>Confirmed / Unclear / Missing]
    I --> J[Answer or send questions]
    J -->|Client replies| K[Re-analyse with answers]
    K --> I
    I --> L[Draft brief and checklist]
    L --> M[Final PRD]
    M --> N{Client decision}
    N -->|Request changes| I
    N -->|Approve| O[Export, share, track milestones]
    O --> P[Save project version]
```

### 4.2 Freelancer: from a WhatsApp message to a brief

1. Choose **Freelancer**, then **Paste a Client Request**.
2. Paste the message and send. The rule-based scan and the AI analysis run together, and the findings appear
   within seconds.
3. Open the **Brief** panel. The original request is pinned at the top with vague words underlined.
4. Review each finding: click it to see its exact quote, accept it, relabel it or dismiss it.
5. Copy the prioritised questions and send them to the client.
6. Type the client's replies into the chat. A real answer ("20th December") becomes a Confirmed detail. A non-answer
   ("yes", "not sure") stays Unclear and the decision stays open.
7. Open **Draft Brief** and **Final PRD**, edit anything, then export or share the link for approval.

### 4.3 Client: from an idea to a brief

1. Choose **Client**, then **Build an idea from scratch**.
2. Answer one question at a time using large options. Every question offers "Other" (type your own) and
   "I'm not sure yet".
3. The answers are converted into a request and analysed through the same pipeline as a pasted message.
4. Unsure answers appear as open decisions, never as facts.

### 4.4 Clarification loop

```mermaid
sequenceDiagram
    participant F as Freelancer
    participant B as BriefReady
    participant C as Client
    F->>B: Paste request
    B-->>F: Findings + prioritised questions
    F->>B: Save version and create client link
    F->>C: Send the link
    C->>B: Answer questions, approve or ask for changes
    B-->>F: Reply appears in the workspace
    B->>B: Original text + "Client answers" re-analysed
    B-->>F: Missing items resolved, brief updated
    F->>B: Paste a later client message
    B-->>F: In scope, change or new work
    F->>B: Send change request to the link
    C->>B: Approve or decline it
```

### 4.5 Saved projects

1. Click **Save** (or **My Projects** on the start screen) and sign in or create an account.
2. Name the project and save. Every save stores a new numbered version.
3. Reopen any project later from **My Projects**, or delete it with all its data.

Analysing, editing, copying and exporting work without an account.

## 5. How an analysis works

```mermaid
sequenceDiagram
    participant U as Browser
    participant E as Edge Function: analyze
    participant G as Gemini API
    U->>U: Instant rule scan (vague words, dates, missing decisions)
    U->>E: POST sourceText or messages, stream, role
    E->>E: Validate input (non-empty, max 20,000 chars), hourly limit
    E->>E: Server rule scan (rules.ts)
    E->>G: System rules + request wrapped in <request> tags + JSON schema
    G-->>E: Findings + questions (JSON)
    E->>E: Validate schema, labels and types
    E->>E: Reject any quote not found in the original text or named message
    E->>E: Only the client's own messages can confirm
    E->>E: Check both sides of each changed decision
    E->>E: Downgrade "confirmed" items that describe vagueness
    E-->>U: Verified findings, questions, rule results
    U->>U: Merge with rule findings, de-duplicate, re-check quotes
    U->>U: Build brief from Confirmed findings only
```

**When Gemini is unavailable** (no key, quota reached, timeout or unreadable output), the function returns a clear
status and the rule results. The app keeps working with rule-based findings, and the user sees a plain message
explaining that AI is temporarily unavailable.

**PRD polishing** uses a second function, `refine-prd`, which receives only the findings the user kept. Any section
without supporting findings is returned as "To be confirmed".

## 6. Trust rules: no assumptions as facts

| Rule | How it is enforced |
| --- | --- |
| Every Confirmed or Unclear item must quote the request word for word | Server checks each quote against the original text and rejects any that are not found; the browser checks again before showing it |
| In a conversation, only the client can confirm | A builder's message is never accepted as Confirmed |
| Changed decisions are never merged silently | Both quotes are kept and the user chooses |
| Scope results are honest without AI | The word-based fallback never says "already in scope" and asks the builder to check |
| Missing items never carry a quote | Server sets their quote to empty |
| A point described as vague cannot be Confirmed | Server downgrades it to Unclear |
| The brief contains only Confirmed details | The brief is built in code from Confirmed findings; all other fields read "To be confirmed" |
| A client's non-answer is not a decision | Replies such as "yes", "nope" or "not sure" are stored as Unclear with their question |
| Current practice is not a requirement | Marked separately and excluded from the brief scope |
| AI output is a suggestion | AI findings stay marked until the user accepts them |
| The original request is never changed | Kept unchanged in the app; the database has no rule that allows editing it |
| Pasted text cannot instruct the AI | The request is sent inside `<request>` tags and the system prompt treats it as data only |
| Currency is Indian Rupees | Prompt rules and display use ₹ throughout |

## 7. System architecture

```mermaid
flowchart LR
    subgraph Browser["Web app (React + Vite, hosted on Vercel)"]
        UI[Workspace UI]
        RS[Rule pre-scan]
        BB[Brief builder]
    end
    subgraph Supabase
        AUTH[Auth]
        DB[(PostgreSQL<br/>Row Level Security)]
        subgraph Functions["Edge Functions (Deno)"]
            AN[analyze]
            RP[refine-prd]
            PO[portal]
            SC[scope-check]
            SH[shared: rules, prompts,<br/>Gemini client, validation]
        end
        SEC[[Secrets:<br/>GEMINI_API_KEY<br/>GEMINI_MODEL]]
    end
    GEM[Google Gemini API]

    UI --> RS
    UI --> BB
    UI -- anon key --> AN
    UI -- anon key --> RP
    UI -- anon key --> SC
    UI -- sign in --> AUTH
    CL[Client's browser<br/>private link, no account] -- link token --> PO
    PO -- one shared version only --> DB
    UI -- save / open / delete --> DB
    AN --> SH
    RP --> SH
    SC --> SH
    SH --> GEM
    SEC -.-> SH
```

| Design decision | Reason |
| --- | --- |
| Gemini is called only from Edge Functions | The API key never reaches the browser |
| Rule scan runs before AI, in both browser and server | Instant feedback, and the product still works when AI is down |
| Server-side exact-quote validation | The core promise holds no matter what the model returns |
| Brief built in code, not by AI | Guarantees that only Confirmed details enter the brief |
| Each save is a new brief version with a full snapshot | Reliable reopening; approvals refer to an exact version |
| The client never reads the database | The `portal` function checks the link and returns one version, without the builder's chat |
| Model name stored as a secret | The model can be changed without changing code |

**Limits:** 20,000 characters per request; 40 AI calls per visitor per hour; up to 25 findings and 6 questions per analysis; 25 seconds for each AI
model and 55 seconds in total. If a model is busy, retired or out of quota, the next one is tried.

## 8. Data model and security

```mermaid
erDiagram
    USERS ||--o{ PROJECTS : owns
    PROJECTS ||--o{ REQUESTS : has
    PROJECTS ||--o{ FINDINGS : has
    REQUESTS ||--o{ FINDINGS : "quoted from"
    PROJECTS ||--o{ CLARIFICATIONS : has
    PROJECTS ||--o{ BRIEFS : "versioned as"
    BRIEFS ||--o{ APPROVALS : receives
    BRIEFS ||--o{ SHARE_LINKS : "shared by"
    SHARE_LINKS ||--o{ CLIENT_RESPONSES : collects
    PROJECTS ||--o{ CHANGE_REQUESTS : has

    PROJECTS {
        uuid id PK
        uuid owner_id FK
        text name
        text input_path "paste or guided"
        timestamptz created_at
    }
    REQUESTS {
        uuid id PK
        uuid project_id FK
        text original_text "never updated"
        text kind "original or with_answers"
    }
    FINDINGS {
        uuid id PK
        uuid project_id FK
        uuid request_id FK
        text label "confirmed, unclear, missing"
        text type
        text text
        text decision_state
        text source_quote
        int start_pos
        int end_pos
        text origin "rule, ai, user"
        bool accepted
    }
    CLARIFICATIONS {
        uuid id PK
        uuid project_id FK
        text question
        int priority
        text answer
        text status "open, answered, not_sure, dropped"
    }
    BRIEFS {
        uuid id PK
        uuid project_id FK
        int version
        jsonb content "brief, PRD, workspace snapshot"
        text status
    }
    APPROVALS {
        uuid id PK
        uuid brief_id FK
        text decision "approved, changes_requested"
        text comment
    }
    QUESTION_LIBRARY {
        uuid id PK
        text topic
        text question
        jsonb options
    }
```

Round 3 adds four tables: `share_links`, `client_responses`, `change_requests` and `api_usage`.

| Security measure | Detail |
| --- | --- |
| Row Level Security on every table | A user can read and change only their own projects and the rows that belong to them |
| Original request protected | `requests` has no update policy, so the original text cannot be edited |
| Client links | A random 48-character token made by the server. It opens one version, can be turned off, and shows nothing once it is off |
| One decision per version | The database accepts a single client decision for each version, so a double click cannot save two |
| Visitor limit | `api_usage` stores a scrambled form of the IP address for up to about a day, only to count AI calls |
| Full deletion | All tables use `ON DELETE CASCADE`; deleting a project removes its requests, findings, questions, briefs and approvals |
| Secrets | The Gemini key and model live only in Supabase secrets; the browser holds only the public anon key |
| Input limits | Empty and over-length input are rejected by the server |
| Privacy guidance | Users are told not to paste passwords or personal data |

## 9. Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 8, Tailwind CSS 4, lucide-react icons, Web Speech API (voice input) |
| Backend | Supabase Edge Functions (Deno, TypeScript) |
| AI | Google Gemini API, Flash-class model, structured JSON output |
| Database and auth | Supabase PostgreSQL with Row Level Security, Supabase Auth (email and password) |
| Hosting | Vercel (web app), Supabase (functions, database, auth) |
| Tooling | TypeScript type checking, Deno test runner, GitHub |

## 10. Repository structure

```
BriefReady/
├── eval/                     Test conversations, expected answers and the evaluation script
├── web/src/
│   ├── App.jsx               Workspace: chat, review, brief, PRD, tracker, exports
│   ├── main.jsx              Opens the workspace or the client portal
│   ├── components/
│   │   ├── ImportChat.jsx, ConversationView.jsx           Conversation import and changed decisions
│   │   ├── ClientPortal.jsx, ShareLinkPanel.jsx           Client's page, builder's links and replies
│   │   ├── ScopeGuard.jsx                                 Scope check and change requests
│   │   └── AccountModal.jsx, DemoButton.jsx               Accounts, saved projects, demo
│   └── lib/                  parseChat, conflicts, answers, api, projects, sampleProject, lib.test
└── supabase/
    ├── migrations/           Tables, security rules, guided-question data, Round 3 tables
    └── functions/
        ├── analyze, refine-prd, portal, scope-check
        ├── _shared/          Rules, prompts, Gemini client, validation, messages, usage limit, database
        └── tests/            Function tests with a simulated Gemini
```

## 11. Running and deploying

### Run locally

Requires Node.js 20 or later.

```bash
cd web
cp .env.example .env.local      # add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install
npm run dev                     # http://localhost:5173
```

Without `.env.local` the app runs with rule-based analysis only; AI and saving are disabled.

### Deploy the backend (Supabase)

1. Run the SQL files in `supabase/migrations/` in date order (SQL Editor, or `npx supabase db push`).
   Skip any file that was already run.
2. Set the secrets and deploy the functions:

```bash
npx supabase link --project-ref <project-ref>
npx supabase secrets set GEMINI_API_KEY=<key>
npx supabase secrets set GEMINI_MODEL=gemini-flash-latest
npx supabase functions deploy analyze
npx supabase functions deploy refine-prd
npx supabase functions deploy portal
npx supabase functions deploy scope-check
```

3. In **Authentication**, set the Site URL to the deployed web address and turn on **anonymous sign-ins**. The demo
   button needs this to save projects and create client links.

### Deploy the web app (Vercel)

Import the repository, set **Root Directory** to `web`, add the environment variables `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY`, and deploy.

## 12. Testing and verification

| What | How | Result |
| --- | --- | --- |
| Edge Functions and rule scan | `deno test --allow-env --no-check supabase/functions/` with a simulated Gemini | 33 tests pass: input limits, quote checks, invented quotes rejected, only the client confirms, changed decisions, link creation, wrong and turned-off links, client answers and decisions, scope results and fallback |
| Chat reading, changed decisions and short replies | `cd web && npm test` | 10 tests pass: Android, iPhone and email formats, media and system lines, budgets, dates, vague replies |
| Database security | All migrations on PostgreSQL 16, as two users and a logged-out visitor | Each user sees only their own rows; a logged-out visitor sees none; client answers cannot be edited |
| Web app | `npm run lint` and `npm run build` | Type check and production build pass |
| Whole journey in a browser | Demo, choose budget, save, link, client answers and approves on a phone screen, reply returns, scope check, change request, version 2, link turned off | Passes with a simulated Gemini and a local database |
| Checks without AI | `node eval/run.mjs --no-ai` | [eval/results-no-ai.md](eval/results-no-ai.md): 15 synthetic conversations |
| Real Gemini | `node eval/run.mjs` | Writes `eval/results.md`: 20 cases |

## 13. Limitations and roadmap

**Current limitations**

- The test set is synthetic. The numbers describe that set and not every real client chat.
- WhatsApp text exports only. Voice notes and images in a chat are skipped, and the app says how many lines it skipped.
- Voice input depends on the browser (it works best in Chrome).
- A finding whose quote is not word for word in the text is dropped, so the AI can miss a point that it paraphrased.
- Anyone who has a client link can open it until it is turned off. The app does not check who the client is.
- The guided path uses questions built into the app; the `question_library` table is not read yet.

**Roadmap, in this order**

| Next | Why |
| --- | --- |
| 1. Test with real client chats, with permission | Shows what the AI misses before we add more |
| 2. Email or WhatsApp alert when a client replies | Today the builder must have the project open to see it |
| 3. Optional code to open a client link | Makes it clearer who approved |
| 4. Telugu and Hindi script, then voice notes | Many clients write or speak this way, and it needs its own tests |
| 5. Team workspaces | Useful once single builders use it regularly |

## 14. Tools and AI disclosure

| Tool | Use |
| --- | --- |
| Google AI Studio (Build) | Generated the first version of the web interface from the team's prompts and design decisions |
| Claude (Anthropic) | Round 2: helped with the Edge Functions, validation, tests and saved projects. Round 3: wrote much of the code for the import, portal, scope guard, tests and evaluation script from the team's plan, and joined the team's screens to the backend |
| Google Gemini API | Used inside the product for extraction and PRD wording. Models, in order: `gemini-flash-latest`, `gemini-3.6-flash`, `gemini-3.5-flash-lite` |
| Libraries and services | React, Vite, Tailwind CSS, lucide-react, @supabase/supabase-js, Supabase, Vercel, Deno, Google Fonts |

Each member checks and tests their own part before it is merged.

## 15. Team

**Team Hirespirit**

| Member | Role |
| --- | --- |
| K. Sankar Rao | Team Lead · backend, AI pipeline, portal and scope functions, demo access, deployment |
| L. Lalitha Haasini | Database, security rules, evaluation set, documentation |
| G. Bhavadeep | Frontend · workspace, conversation import, changed decisions, re-analysis |
| Y. Monika | Frontend · client portal, client links, scope guard, accessibility, usability |
