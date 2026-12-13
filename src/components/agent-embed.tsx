import Script from 'next/script';

export function AgentEmbed() {
  return (
    <Script
      id="bessites-ai-agent"
      src="https://cdn.jotfor.ms/agent/embedjs/01a268ca254070008ac545c466fd4b354aff/embed.js"
      strategy="afterInteractive"
    />
  );
}
