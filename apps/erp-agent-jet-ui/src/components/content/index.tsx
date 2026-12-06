import { h } from "preact";
import { useMemo, useState } from "preact/hooks";
import { SimulationWorkbench } from "./erp/simulation-workbench";

type Section = "overview" | "conversations" | "simulation" | "invoices" | "investigations" | "evidence" | "settings";
type Props = Readonly<{ appName?: string }>;
type Message = { id: number; role: "user" | "assistant"; text: string };

const navigation: Array<{ id: Section; label: string; icon: string; group: string }> = [
  { id: "overview", label: "Overview", icon: "◫", group: "WORKSPACE" },
  { id: "conversations", label: "Conversations", icon: "▤", group: "WORKSPACE" },
  { id: "simulation", label: "Simulation mode", icon: "⚗", group: "WORKSPACE" },
  { id: "invoices", label: "Invoices", icon: "▧", group: "ORACLE PAYABLES" },
  { id: "investigations", label: "Investigations", icon: "⌕", group: "ORACLE PAYABLES" },
  { id: "evidence", label: "Evidence & execution", icon: "▥", group: "GOVERNANCE" },
  { id: "settings", label: "Settings", icon: "⚙", group: "ADMINISTRATION" }
];

const suggestions = [
  { icon: "▧", title: "Invoice status", description: "Find an invoice and review its current status.", prompt: "Help me investigate an AP invoice." },
  { icon: "✓", title: "Approval activity", description: "Understand approval progress and pending actions.", prompt: "Show me invoice approval activity." },
  { icon: "⌕", title: "Invoice holds", description: "Identify holds and review their supporting details.", prompt: "Help me investigate invoice holds." }
];

function PageHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div class="erp-page-heading"><div><div class="erp-eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div></div>;
}

function EmptyWorkspace({ section, onStart }: { section: Exclude<Section, "overview" | "conversations" | "simulation">; onStart: () => void }) {
  const views = {
    invoices: { eyebrow: "ORACLE PAYABLES", title: "Invoices", description: "Search and review AP invoice information returned by the ERP Agent.", icon: "▧", detail: "Invoice search and result grids will be enabled when the REST integration is added." },
    investigations: { eyebrow: "ORACLE PAYABLES", title: "Investigations", description: "Track invoice investigations, clarifications and their outcomes.", icon: "⌕", detail: "Investigation history will appear here after the backend workflow is connected." },
    evidence: { eyebrow: "GOVERNANCE", title: "Evidence & execution", description: "Review query provenance, execution details and supporting evidence.", icon: "▥", detail: "Evidence and execution records will be populated from backend investigation responses." },
    settings: { eyebrow: "ADMINISTRATION", title: "Settings", description: "Configure the ERP Agent workspace and its service connections.", icon: "⚙", detail: "Backend URL, connection health and user preferences will be configured in a later phase." }
  };
  const item = views[section];
  return <section class="erp-section-page">
    <PageHeading eyebrow={item.eyebrow} title={item.title} description={item.description} />
    <div class="erp-empty-state">
      <div class="erp-empty-icon">{item.icon}</div>
      <h2>Workspace ready for integration</h2><p>{item.detail}</p>
      <button class="erp-button erp-button-primary" onClick={onStart}>Start a conversation <span aria-hidden="true">→</span></button>
    </div>
  </section>;
}

export function Content({ appName = "ERP Agent" }: Props) {
  const [activeSection, setActiveSection] = useState<Section>("overview");
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");
  const activeItem = useMemo(() => navigation.find((item) => item.id === activeSection), [activeSection]);

  const submitPrompt = (event: Event) => {
    event.preventDefault();
    const text = prompt.trim();
    if (!text) return;
    const now = Date.now();
    setMessages((current) => current.concat([
      { id: now, role: "user", text },
      { id: now + 1, role: "assistant", text: "Your message is captured in this frontend preview. The FastAPI investigation service is not connected yet; live investigation is planned for the next phase." }
    ]));
    setPrompt("");
    setActiveSection("conversations");
  };

  const selectSection = (section: Section) => {
    setActiveSection(section);
    setSidebarOpen(false);
  };

  const startSuggestion = (value: string) => {
    setPrompt(value);
    setActiveSection("conversations");
  };

  return <div class="erp-shell">
    {sidebarOpen && <button class="erp-mobile-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
    <aside class={"erp-sidebar" + (sidebarOpen ? " erp-sidebar-open" : "")}>
      <div class="erp-brand">
        <div class="erp-brand-mark">E</div>
        <div class="erp-brand-copy"><strong>{appName}</strong><span>ORACLE E-BUSINESS SUITE</span></div>
        <button class="erp-sidebar-close" aria-label="Close navigation" onClick={() => setSidebarOpen(false)}>×</button>
      </div>
      <div class="erp-workspace-picker">
        <div class="erp-workspace-avatar">AP</div>
        <div><strong>Accounts Payable</strong><span>ERP workspace</span></div>
        <span class="erp-picker-chevron">⌄</span>
      </div>
      <nav class="erp-navigation" aria-label="Main navigation">
        {(["WORKSPACE", "ORACLE PAYABLES", "GOVERNANCE", "ADMINISTRATION"] as const).map((group) =>
          <div class="erp-nav-group" key={group}>
            <div class="erp-nav-label">{group}</div>
            {navigation.filter((item) => item.group === group).map((item) =>
              <button key={item.id} class={"erp-nav-item" + (activeSection === item.id ? " erp-nav-item-active" : "")}
                onClick={() => selectSection(item.id)} aria-current={activeSection === item.id ? "page" : undefined}>
                <span class="erp-nav-icon" aria-hidden="true">{item.icon}</span><span>{item.label}</span>
                {item.id === "conversations" && messages.length > 0 && <span class="erp-nav-count">{messages.length / 2}</span>}
              </button>
            )}
          </div>
        )}
      </nav>
      <div class="erp-sidebar-bottom">
        <div class="erp-environment"><span class="erp-status-dot" /><div><strong>Frontend preview</strong><span>Backend not connected</span></div></div>
        <div class="erp-user"><div class="erp-user-avatar">AM</div><div class="erp-user-copy"><strong>Workspace user</strong><span>Local development</span></div><button class="erp-icon-button" aria-label="User options">•••</button></div>
      </div>
    </aside>

    <main class="erp-main">
      <header class="erp-topbar">
        <div class="erp-topbar-left">
          <button class="erp-menu-toggle" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}>☰</button>
          <div class="erp-breadcrumb"><span>ERP Agent</span><span>/</span><strong>{activeItem?.label ?? "Overview"}</strong></div>
        </div>
        <div class="erp-topbar-actions">
          <label class="erp-search"><span aria-hidden="true">⌕</span>
            <input aria-label="Search workspace" value={search} onInput={(event) => setSearch((event.currentTarget as HTMLInputElement).value)} placeholder="Search workspace" />
            <kbd>⌘ K</kbd>
          </label>
          <button class="erp-icon-button erp-notification" aria-label="Notifications">♧<span /></button>
          <div class="erp-topbar-avatar" title="Workspace user">AM</div>
        </div>
      </header>

      <div class="erp-content">
        {activeSection === "overview" && <section class="erp-overview">
          <div class="erp-welcome">
            <div class="erp-welcome-copy"><div class="erp-eyebrow">ACCOUNTS PAYABLE WORKSPACE</div>
              <h1>Good work starts with<br /><span>the right questions.</span></h1>
              <p>Investigate invoices, understand approval activity and explore supporting evidence with your ERP Agent.</p>
            </div>
            <div class="erp-welcome-art" aria-hidden="true">
              <div class="erp-art-orbit erp-art-orbit-one" /><div class="erp-art-orbit erp-art-orbit-two" />
              <div class="erp-art-core"><span>✧</span></div><div class="erp-art-chip erp-art-chip-one">AP</div>
              <div class="erp-art-chip erp-art-chip-two">✓</div><div class="erp-art-chip erp-art-chip-three">⌕</div>
            </div>
          </div>

          <div class="erp-chat-card">
            <div class="erp-chat-card-heading"><div class="erp-agent-avatar">✧</div>
              <div><strong>Ask your ERP Agent</strong><span>Start with a question in natural language</span></div>
              <span class="erp-preview-pill">UI PREVIEW</span>
            </div>
            <form class="erp-prompt-form" onSubmit={submitPrompt}>
              <textarea value={prompt} onInput={(event) => setPrompt((event.currentTarget as HTMLTextAreaElement).value)}
                onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); submitPrompt(event); } }}
                placeholder="For example, find invoice 12345 and explain its approval status..." rows={2} aria-label="Message the ERP Agent" />
              <div class="erp-prompt-footer"><span>Enter to send · Shift + Enter for a new line</span>
                <button class="erp-send-button" type="submit" disabled={!prompt.trim()} aria-label="Send message">↑</button></div>
            </form>
          </div>

          <div class="erp-section-intro"><div><h2>What would you like to do?</h2><p>Choose a starting point for your investigation.</p></div><span class="erp-section-note">SUGGESTED TASKS</span></div>
          <div class="erp-task-grid">{suggestions.map((item) =>
            <button class="erp-task-card" key={item.title} onClick={() => startSuggestion(item.prompt)}>
              <span class="erp-task-icon">{item.icon}</span><strong>{item.title}</strong>
              <span class="erp-task-description">{item.description}</span><span class="erp-task-arrow">Explore <b>→</b></span>
            </button>
          )}</div>
          <div class="erp-notice"><span class="erp-notice-icon">i</span>
            <p><strong>Development preview</strong> — This shell runs independently. Backend connectivity, live invoice data and investigation execution will be added in a subsequent phase.</p>
          </div>
        </section>}

        {activeSection === "simulation" && <SimulationWorkbench />}

        {activeSection === "conversations" && <section class="erp-conversation-view">
          <PageHeading eyebrow="WORKSPACE" title="Conversations" description="Ask questions and work through Oracle EBS investigations with your ERP Agent." />
          <div class="erp-conversation-panel">
            {messages.length === 0 ? <div class="erp-empty-state"><div class="erp-empty-icon">✧</div><h2>Your conversation starts here</h2><p>Ask about an invoice, an approval workflow or an invoice hold.</p></div> :
              <div class="erp-message-list" aria-live="polite">{messages.map((message) =>
                <div class={"erp-message erp-message-" + message.role} key={message.id}>
                  <div class="erp-message-avatar">{message.role === "assistant" ? "✧" : "AM"}</div>
                  <div><span class="erp-message-role">{message.role === "assistant" ? "ERP Agent" : "You"}</span><p>{message.text}</p></div>
                </div>
              )}</div>}
            <form class="erp-prompt-form erp-conversation-composer" onSubmit={submitPrompt}>
              <textarea value={prompt} onInput={(event) => setPrompt((event.currentTarget as HTMLTextAreaElement).value)} placeholder="Ask a follow-up question..." rows={2} aria-label="Conversation message" />
              <div class="erp-prompt-footer"><span>Backend integration pending</span><button class="erp-send-button" type="submit" disabled={!prompt.trim()} aria-label="Send message">↑</button></div>
            </form>
          </div>
        </section>}

        {activeSection !== "overview" && activeSection !== "conversations" && activeSection !== "simulation" &&
          <EmptyWorkspace section={activeSection} onStart={() => selectSection("conversations")} />}
      </div>
    </main>
  </div>;
}
