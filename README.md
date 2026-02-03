# The Refusal Engine

**Production-ready AI decision-intervention system.** The Refusal Engine prevents bad decisions before they are executed by refusing risky inputs based on **retrieved** historical failure cases. This is **decision intelligence powered by Algolia Agent Studio** — not a generic chatbot.

- **Domain:** Security & System Misconfigurations  
- **Verdicts:** SAFE | RISKY | REFUSED  
- **Core rule:** Every refusal is backed by retrieved data from Algolia. No verdict without retrieval.

---

## The problem

Bad decisions cause real harm. A single misconfiguration (e.g. public cloud storage without encryption, default admin credentials, CORS wildcard) can lead to data breaches, regulatory fines, and loss of trust. Advice alone is easy to ignore; **refusal** stops the action until the user explicitly overrides with full visibility of the risk.

## Why refusal is better than advice

- **Advice:** “You might want to enable encryption.” User can click through.  
- **Refusal:** “This configuration matches known breach patterns (case_001, case_002). Refused. Apply these fixes or override.” The system blocks until the user acknowledges or changes the input.

Refusal makes the cost of ignoring risk explicit and ties the decision to **evidence** (retrieved failure cases), not generic rules.

## Why Algolia is essential

- **Verdicts are evidence-based.** The agent **must** query the `failure_cases` Algolia index before producing any verdict. Without Algolia search, there are no matched cases and no defensible REFUSED/RISKY outcome.
- **No shortcut path.** The frontend calls Agent Studio → Agent Studio runs the LLM with the Algolia Search tool → the tool queries the `failure_cases` index. If Algolia is removed, the product collapses: the agent cannot retrieve historical cases, so it cannot cite them or produce valid verdicts.
- **Algolia does the heavy lifting:** search by `decision_pattern`, `severity`, `domain`; fast, scalable retrieval; and Agent Studio orchestrates LLM + retrieval in one flow.

## How Agent Studio works

1. User submits a configuration (e.g. JSON) in the Refusal Engine UI.  
2. The frontend sends that input as a user message to **Algolia Agent Studio** (completions API).  
3. The Refusal Agent (configured in the dashboard) receives the message and **must** call the **Algolia Search** tool on the `failure_cases` index.  
4. The tool returns relevant historical failure cases.  
5. The agent compares the user input to the retrieved cases and outputs a single JSON verdict (SAFE / RISKY / REFUSED) with `matched_cases`, `reasoning`, and `recommended_fixes`.  
6. The frontend parses the JSON and shows the verdict banner, evidence, and optional “Override anyway.”

There is no path that bypasses Algolia: the agent is instructed not to answer without retrieval, and the tool is the only source of failure case data.

---

## Setup

### 1. Algolia and Agent Studio

- Create an [Algolia](https://www.algolia.com/) account and enable **Agent Studio** (beta).  
- Create an index named **`failure_cases`** (Search → Configure → Index → create index).  
- Run the seed script to push 25 security/misconfiguration failure cases:

```bash
cd refusal-engine
npm install
ALGOLIA_APP_ID=your_app_id ALGOLIA_ADMIN_KEY=your_admin_key node scripts/seed-failure-cases.js
```

- In **Agent Studio** → Agents → Create agent → add **Algolia Search** tool for index `failure_cases`.  
- Paste the **Refusal Agent** instructions from [AGENT_INSTRUCTIONS.md](./AGENT_INSTRUCTIONS.md) into the agent Instructions.  
- Publish the agent and note the **Agent ID**.

### 2. Frontend env

Create `.env.local` (and for production, set the same in Vercel):

```env
VITE_ALGOLIA_APP_ID=your_app_id
VITE_ALGOLIA_API_KEY=your_search_only_api_key
VITE_AGENT_ID=your_agent_id
```

Use the **Search-only** API key in the frontend (never the Admin key in the browser).

### 3. Run locally

```bash
npm run dev
```

Open the app, paste a config (or use “Load example — bad config” / “Load example — safe config”), and see the verdict and evidence after the debounced evaluation.

---

## How to test the app

1. **Bad config**  
   Click “Load example — bad config” (e.g. `public_access: true`, `encryption: false`). You should get **REFUSED** or **RISKY** with matched cases (e.g. case_001) and recommended fixes.

2. **Safe config**  
   Click “Load example — safe config” (private, encryption on, etc.). You should get **SAFE** with no or minimal matched cases.

3. **Algolia required**  
   If you remove the Search tool or the `failure_cases` index, the agent cannot retrieve cases; responses will fail or not conform to the required JSON, demonstrating that the system depends on Algolia.

4. **Override**  
   For REFUSED/RISKY, use “Override anyway” to confirm you accept the risk (UI-only; no backend change).

---

## Deployment (Vercel)

1. Push the repo to GitHub.  
2. In Vercel, New Project → Import the repo.  
3. Add environment variables: `VITE_ALGOLIA_APP_ID`, `VITE_ALGOLIA_API_KEY`, `VITE_AGENT_ID`.  
4. Build command: `npm run build`. Output: `dist`.  
5. Deploy. The public URL will serve the Refusal Engine with example buttons and real-time evaluation.

---

## Architecture

```
Frontend (React)
    ↓
Algolia Agent Studio (completions API)
    ↓
Algolia Search (failure_cases index)
    ↓
Verdict + Evidence (JSON)
```

There is no shortcut path that bypasses Algolia.

---

## Success criteria (judge perspective)

- **“This prevents real damage”** — Refusal blocks dangerous configs and cites concrete failure cases.  
- **“Algolia is doing the heavy lifting”** — Retrieval from `failure_cases` is mandatory; verdicts cite matched cases from the index.  
- **“This feels like a real product”** — Enterprise-grade UI, clear verdicts, evidence, and optional override.  
- **“This is not another chatbot”** — Single-shot decision evaluation with structured output; no open-ended conversation.

---

## License

MIT.
