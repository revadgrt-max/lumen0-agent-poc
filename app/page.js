'use client';

// ============================================================
// THE CONTROL ROOM (runs in your browser)
// Renders the conversation, and — when the agent asks to run a
// sensitive tool — shows Approve / Deny buttons. That pause IS
// the human-in-the-loop.
// ============================================================
import { useChat } from '@ai-sdk/react';
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithApprovalResponses,
} from 'ai';
import { useState } from 'react';

const card = {
  border: '1px solid #2a2f3d',
  borderRadius: 10,
  padding: '10px 14px',
  margin: '8px 0',
  background: '#171a23',
  fontSize: 14,
  whiteSpace: 'pre-wrap',
};

export default function Chat() {
  const { messages, sendMessage, addToolApprovalResponse, status } = useChat({
    transport: new DefaultChatTransport({ api: '/api/chat' }),
    // After you click Approve/Deny, automatically resume the agent loop.
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  });
  const [input, setInput] = useState('');

  return (
    <main style={{ maxWidth: 720, margin: '0 auto', padding: 24 }}>
      <h1 style={{ fontSize: 22 }}>
        Lumen-0 <span style={{ color: '#7aa2ff' }}>Trial Feasibility Agent</span>
      </h1>
      <p style={{ color: '#9aa3b5', fontSize: 14 }}>
        Agentic loop + human-in-the-loop on Vercel. Try:{' '}
        <em>
          “Find 3 recruiting melanoma trials, give me a feasibility read, then
          draft outreach to the most promising site.”
        </em>
      </p>

      <div>
        {messages?.map(m => (
          <div key={m.id} style={{ margin: '16px 0' }}>
            <strong style={{ color: m.role === 'user' ? '#ffd479' : '#7aa2ff' }}>
              {m.role === 'user' ? 'You' : 'Lumen-0'}
            </strong>
            {m.parts?.map((part, i) => {
              // Plain text from the model
              if (part.type === 'text') {
                return (
                  <div key={i} style={{ ...card, border: 'none', background: 'transparent', padding: '6px 0' }}>
                    {part.text}
                  </div>
                );
              }

              // SAFE tool: show what the agent did automatically
              if (part.type === 'tool-searchTrials') {
                return (
                  <div key={part.toolCallId} style={card}>
                    🔎 <b>searchTrials</b>{' '}
                    {part.input ? JSON.stringify(part.input) : ''}
                    {part.state === 'output-available' && (
                      <div style={{ marginTop: 6, color: '#9aa3b5' }}>
                        → {Array.isArray(part.output) ? `${part.output.length} trials found` : JSON.stringify(part.output)}
                      </div>
                    )}
                  </div>
                );
              }

              // SENSITIVE tool: the human-in-the-loop moment
              if (part.type === 'tool-draftSiteOutreach') {
                if (part.state === 'approval-requested') {
                  return (
                    <div key={part.toolCallId} style={{ ...card, borderColor: '#ffd479' }}>
                      ⏸️ <b>The agent wants to run draftSiteOutreach</b>
                      <div style={{ margin: '6px 0', color: '#9aa3b5' }}>
                        {JSON.stringify(part.input, null, 2)}
                      </div>
                      <button
                        onClick={() =>
                          addToolApprovalResponse({
                            id: part.approval.id,
                            approved: true,
                          })
                        }
                        style={{ marginRight: 8, padding: '6px 16px', borderRadius: 6, border: 'none', background: '#3fb27f', color: 'white', cursor: 'pointer' }}
                      >
                        ✅ Approve
                      </button>
                      <button
                        onClick={() =>
                          addToolApprovalResponse({
                            id: part.approval.id,
                            approved: false,
                          })
                        }
                        style={{ padding: '6px 16px', borderRadius: 6, border: 'none', background: '#c25454', color: 'white', cursor: 'pointer' }}
                      >
                        ⛔ Deny
                      </button>
                    </div>
                  );
                }
                if (part.state === 'output-available') {
                  return (
                    <div key={part.toolCallId} style={{ ...card, borderColor: '#3fb27f' }}>
                      ✅ <b>Approved & executed:</b>
                      {'\n'}
                      {typeof part.output === 'string' ? part.output : JSON.stringify(part.output)}
                    </div>
                  );
                }
                if (part.state === 'output-denied') {
                  return (
                    <div key={part.toolCallId} style={{ ...card, borderColor: '#c25454' }}>
                      ⛔ You denied this action. Nothing was executed.
                    </div>
                  );
                }
              }
              return null;
            })}
          </div>
        ))}
      </div>

      {status === 'streaming' && (
        <div style={{ color: '#9aa3b5', fontSize: 13 }}>agent thinking…</div>
      )}

      <form
        onSubmit={e => {
          e.preventDefault();
          if (input.trim()) {
            sendMessage({ text: input });
            setInput('');
          }
        }}
        style={{ marginTop: 16 }}
      >
        <input
          value={input}
          placeholder="Ask about trial feasibility…"
          onChange={e => setInput(e.target.value)}
          style={{
            width: '100%',
            padding: '12px 14px',
            borderRadius: 10,
            border: '1px solid #2a2f3d',
            background: '#171a23',
            color: '#e8eaf0',
            fontSize: 15,
            boxSizing: 'border-box',
          }}
        />
      </form>
    </main>
  );
}
