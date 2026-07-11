export const metadata = {
  title: 'Lumen-0 | Trial Feasibility Agent',
  description:
    'Agentic loop with human-in-the-loop approval — Vercel AI SDK POC',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily:
            'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
          background: '#0f1117',
          color: '#e8eaf0',
        }}
      >
        {children}
      </body>
    </html>
  );
}
