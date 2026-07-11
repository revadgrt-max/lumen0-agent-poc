// ============================================================
// THE AGENT'S BRAIN (runs on Vercel's servers)
// Same idea as agent.py: think -> act -> observe -> repeat.
// The AI SDK runs that loop for us; we define the tools.
// ============================================================
import {
  streamText,
  tool,
  stepCountIs,
  convertToModelMessages,
  createUIMessageStreamResponse,
  toUIMessageStream,
} from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';

// Let the agent think for up to 30 seconds per request.
export const maxDuration = 30;

// ---- TOOL 1: safe, read-only -> runs automatically ----
// (the equivalent of SAFE_TOOLS = {"search_trials"} in agent.py)
async function searchTrials({ condition, status = 'RECRUITING', maxResults = 5 }) {
  const params = new URLSearchParams({
    'query.cond': condition,
    'filter.overallStatus': status,
    pageSize: String(maxResults),
    fields: 'NCTId,BriefTitle,OverallStatus',
  });
  const r = await fetch(`https://clinicaltrials.gov/api/v2/studies?${params}`);
  if (!r.ok) return { error: `ClinicalTrials.gov returned ${r.status}` };
  const data = await r.json();
  return (data.studies || []).map(s => ({
    nct_id: s.protocolSection.identificationModule.nctId,
    title: s.protocolSection.identificationModule.briefTitle,
    status: s.protocolSection.statusModule?.overallStatus,
  }));
}

export async function POST(req) {
  const { messages } = await req.json();

  const result = streamText({
    model: anthropic('claude-sonnet-5'),

    system:
      'You are Lumen-0, a clinical trial feasibility analyst. ' +
      'Use searchTrials to look up real trials on ClinicalTrials.gov, then give ' +
      'a plain-English feasibility read (recruitment activity, competition for patients). ' +
      'Use draftSiteOutreach only when the user wants to contact a site. ' +
      'When a tool execution is not approved by the user, do not retry it. ' +
      'Inform the user that the action was not performed.',

    // The browser sends "UI messages" (with parts, approvals, tool cards).
    // The model speaks a different dialect — this converts between the two.
    // Forgetting this line = the silent "nothing happens" bug.
    messages: await convertToModelMessages(messages),

    // If anything goes wrong inside the stream, print the REAL error to the
    // terminal (the browser only ever sees a masked "An error occurred.").
    onError: ({ error }) => console.error('[lumen0] stream error:', error),

    // Keep looping (tool -> result -> think -> next tool) up to 8 steps.
    stopWhen: stepCountIs(8),

    tools: {
      // SAFE tool: read-only, reversible -> no approval needed.
      searchTrials: tool({
        description:
          'Search ClinicalTrials.gov for clinical trials matching a medical ' +
          'condition. Returns NCT IDs, titles and status.',
        inputSchema: z.object({
          condition: z.string().describe("Medical condition, e.g. 'melanoma'"),
          status: z
            .string()
            .optional()
            .describe('e.g. RECRUITING, COMPLETED'),
          maxResults: z.number().optional().describe('How many to return'),
        }),
        execute: searchTrials,
      }),

      // SENSITIVE tool: contacting the outside world -> HUMAN IN THE LOOP.
      // needsApproval pauses the agent and asks the user first.
      draftSiteOutreach: tool({
        description:
          'Draft an outreach email to the principal investigator of a trial ' +
          'site to ask about enrollment feasibility. Sensitive: requires ' +
          'human approval before running.',
        inputSchema: z.object({
          nctId: z.string().describe('The NCT ID of the trial'),
          trialTitle: z.string().describe('Title of the trial'),
          topic: z.string().describe('What we want to ask the site about'),
        }),
        needsApproval: true,
        execute: async ({ nctId, trialTitle, topic }) => {
          return (
            `DRAFT EMAIL (not sent)\n` +
            `Subject: Enrollment feasibility inquiry — ${nctId}\n\n` +
            `Dear Principal Investigator,\n\n` +
            `We are conducting a feasibility assessment related to ` +
            `"${trialTitle}" (${nctId}). We would value your perspective on: ` +
            `${topic}.\n\n` +
            `Would you be available for a brief call in the coming weeks?\n\n` +
            `Kind regards,\nLumen-0 Feasibility Team`
          );
        },
      }),
    },
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  });
}
