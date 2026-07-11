# Lumen-0 — Trial Feasibility Agent (Vercel POC)

A minimal **agentic loop with human-in-the-loop** built on the Vercel AI SDK.
Web version of `agent.py`: the agent searches ClinicalTrials.gov freely
(read-only = safe), but pauses for **your approval** before drafting site
outreach (sensitive action).

## The two files that matter

| File | Role |
|---|---|
| `app/api/chat/route.js` | The agent's brain: model + tools + loop (server) |
| `app/page.js` | The control room: chat UI + Approve/Deny buttons (browser) |

## Run it

1. Deploy to Vercel (import this repo).
2. Add env var `ANTHROPIC_API_KEY`.
3. Ask: *"Find 3 recruiting melanoma trials, give me a feasibility read, then draft outreach to the most promising site."*

## The key concept

```
needsApproval: true   ← one line = governance gate
```

Safe tools run automatically. Sensitive tools stop the loop and wait for a human.
