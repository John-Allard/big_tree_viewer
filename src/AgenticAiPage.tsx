export default function AgenticAiPage() {
  const skillZipUrl = "https://bigtreeviewer.net/agentic-ai/bigtreeviewer-agent-skill.zip";
  const skillZipSha256 = "71d49643edcc1a8fc675a72b2a2ac799e96123909266707a17a517bbe5e3e12e";

  return (
    <main className="about-page api-page">
      <div className="about-page-frame">
        <nav className="site-doc-nav" aria-label="Documentation">
          <a href={`${import.meta.env.BASE_URL}#`}>Viewer</a>
          <a href={`${import.meta.env.BASE_URL}#about`}>About</a>
          <a href={`${import.meta.env.BASE_URL}#faq`}>FAQ</a>
          <a href={`${import.meta.env.BASE_URL}#metadata`}>Metadata</a>
          <a href={`${import.meta.env.BASE_URL}#share`}>Share sessions</a>
          <a href={`${import.meta.env.BASE_URL}#desktop`}>Desktop app</a>
          <a href={`${import.meta.env.BASE_URL}#api`}>API</a>
          <a href={`${import.meta.env.BASE_URL}#agentic-ai`} aria-current="page">Agentic AI</a>
        </nav>

        <header className="about-header">
          <div>
            <p className="about-kicker">Big Tree Viewer</p>
            <h1>Using BTV with agentic AI</h1>
            <p className="about-author-line">
              Coding agents can open configured trees in the desktop app, change
              their display, and export figures. Desktop builds with MCP support
              use the bundled renderer; the browser launch API remains available
              for websites and integrations without the desktop app.
            </p>
          </div>
          <a className="about-top-link" href={`${import.meta.env.BASE_URL}#`}>
            Back to viewer
          </a>
        </header>

        <section className="api-doc-section">
          <h2>Connect the desktop app to an agent</h2>
          <p>In the desktop app, choose Help → Connect an AI Agent, select Codex
            or Claude Code, and Big Tree Viewer connects it automatically. No
            configuration files need to be located or edited. Big Tree Viewer uses
            the agent's supported setup command and confirms when the connection is ready.
            The server runs locally through the installed BTV executable; no Python,
            external Chrome installation, or live BTV website is required.</p>
          <p>The bundled server uses the standard local MCP <code>stdio</code> transport,
            so it is not limited to Codex or Claude Code. BTV currently provides
            one-click registration for those two clients. For another client, choose
            Copy Setup Instructions and paste the resulting message into your agent.
            It contains the exact local <code>stdio</code> connection details for that
            installation and asks the agent to register and verify the server.</p>
          <p>Ask your agent to open a local Newick, NEXUS, or BTV session with the
            layout, metadata, and taxonomy ribbons you want. It can update that
            tree, inspect the applied settings, export PNG/SVG, and save an editable
            session. Background rendering does not open a visible window.</p>
          <p>Use <code>handoff_tree</code> to move a configured tree into the independent
            desktop app before ending the agent session. Agent-controlled windows
            close when the MCP connection ends. Each connection uses an isolated
            temporary renderer profile, while downloaded taxonomy archives and completed
            mappings remain available in a shared desktop-agent cache. First-time taxonomy
            downloads must be enabled explicitly; saved sessions can carry their existing mapping.</p>
          <p>For scripts, <code>--command /absolute/path/request.json</code> calls the
            same operations once. This is a thin alternative to MCP, with the same
            settings and results.</p>
          <pre><code>{`{
  "tool": "open_tree",
  "arguments": {
    "treePath": "/absolute/path/tree.nwk",
    "layout": "circular",
    "settings": { "showGenusLabels": true }
  }
}`}</code></pre>
          <p><code>showGenusLabels</code> controls genus/group labels. It groups
            neighboring tips by the first token of their labels, whether that
            token names a genus, strain, or gene family.</p>
          <p>The <a href={`${import.meta.env.BASE_URL}#api`}>website launch API</a> is
            a separate integration: a website can open BTV for its visitors with a
            tree and initial display settings. It does not require a local MCP connection.</p>
          <p>For cladograms in rectangular or radial views, pass
            <code> settings.showCladogram: true</code>. Standard cladograms use equal-length
            branches. To align tips, also set <code>ultrametricCladogram: true</code> and
            choose <code>ultrametricCladogramMethod</code>: <code>levels</code>,
            <code> logarithmic</code>, or <code>grafen</code>. The logarithmic layout accepts
            <code> cladogramLogStrength</code> from 1 to 10, with 1 as the default.
            These settings change the display, not the original branch lengths.</p>
        </section>

        <section className="api-doc-section">
          <h2>Download the agent skill</h2>
          <p>
            The downloadable skill is a small folder with a `SKILL.md` file and
            Python helper scripts. It is designed for Codex and follows the same
            basic Agent Skills folder structure used by Claude, so Claude Code
            can use the same instructions and scripts when installed in its
            skills directory.
          </p>
          <p>
            <a href={skillZipUrl}>Download the skill ZIP</a>
            {" · "}
            <a href={`${import.meta.env.BASE_URL}agentic-ai/bigtreeviewer-agent-skill/SKILL.md`}>View the skill instructions</a>
          </p>
          <p>
            Codex skill documentation is available from{" "}
            <a href="https://developers.openai.com/codex/skills" rel="noreferrer" target="_blank">OpenAI</a>.
            Claude Agent Skills documentation is available from{" "}
            <a href="https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview" rel="noreferrer" target="_blank">Anthropic</a>,
            and Claude Code documentation is available from{" "}
            <a href="https://code.claude.com/docs/en/overview" rel="noreferrer" target="_blank">Anthropic Docs</a>.
          </p>
          <pre><code>{`curl -L -o bigtreeviewer-agent-skill.zip ${skillZipUrl}
sha256sum bigtreeviewer-agent-skill.zip
# expected: ${skillZipSha256}
unzip bigtreeviewer-agent-skill.zip`}</code></pre>
          <p>
            For Codex, install or copy the extracted folder as a skill, or
            package it inside a Codex plugin later. For Claude Code, use the
            same extracted skill folder; a separate BTV-specific skill is not
            needed because both systems read the `SKILL.md` workflow and bundled
            scripts.
          </p>
          <p>
            For detailed styling, agents can pass a JSON launch payload with a
            `visual` object. Those setting names mirror the settings saved in
            `.btvsession` files, so the same API can control common view options
            and more detailed figure styling. Agents can also pass a `canvas`
            object for saved viewport state, collapsed clades, and manual branch
            or subtree colors, or pass a saved BTV session when the task should
            reuse a full saved state.
          </p>
        </section>

        <section className="api-doc-section">
          <h2>Ask an agent to install it</h2>
          <p>
            You can ask Codex or Claude Code to fetch and inspect the skill for
            you instead of downloading it by hand.
          </p>
          <pre><code>{`Please install the Big Tree Viewer agent skill from:
${skillZipUrl}

Before installing it, download the ZIP to a temporary directory, verify that its
SHA-256 hash is:
${skillZipSha256}

Then unzip it, show me the file list, read SKILL.md and the Python scripts, and
confirm that the scripts only use Python's standard library. If it looks safe,
install the extracted bigtreeviewer-agent-skill folder in the appropriate skills
directory for this agent.`}</code></pre>
        </section>

        <section className="api-doc-section">
          <h2>Safety and transparency</h2>
          <p>
            Agent skills are ordinary folders with a `SKILL.md` file and optional
            bundled resources. This skill is distributed as an inspectable ZIP
            from `bigtreeviewer.net`; it contains the instructions, UI metadata,
            and small Python helper scripts. There is no installer script, no
            compiled binary, and no bundled dependency manager command.
          </p>
          <p>
            Before installing any agent skill, inspect the file list and read
            `SKILL.md` plus any scripts it contains. The BTV helper scripts use
            Python&apos;s standard library and pass tree/session data to the BTV
            launch API. Automated exports run in an isolated headless
            Chrome/Chromium/Edge profile rather than opening tabs in the
            user&apos;s active browser. Use the SHA-256 hash above to check that the
            downloaded ZIP matches the version described on this page.
          </p>
        </section>

        <section className="api-doc-section">
          <h2>What you can ask an agent to do</h2>
          <ul>
            <li>Open this Newick file in Big Tree Viewer as a radial tree.</li>
            <li>Render this modest tree as an SVG with tip labels hidden and thicker branches.</li>
            <li>Make a PNG spiral view of this tree for a slide.</li>
            <li>Load this metadata table, color branches by group, and export the current view.</li>
            <li>Render this saved BTV session as a PNG without opening the UI.</li>
            <li>Create several alternate tree figures with different palettes and save them to a figures folder.</li>
          </ul>
        </section>

        <section className="api-doc-section">
          <h2>Browser helper workflow</h2>
          <p>
            `btv_render.py` uses only Python&apos;s standard library plus an
            installed Chromium-family browser. It starts an isolated headless
            browser profile, sends the local tree or session through the launch
            API, receives the rendered PNG or SVG directly, validates it, and
            saves it to the requested path. `btv_open.py` remains available
            when the user explicitly wants an interactive browser window; it
            opens the viewer in one full-window tab without requesting a
            pop-up or leaving a blank launcher tab.
          </p>
        </section>

        <section className="api-doc-section">
          <h2>Example commands</h2>
          <pre><code>{`python scripts/btv_open.py tree.nwk --view radial --tip-labels true
python scripts/btv_render.py tree.nwk --output tree.png --view radial
python scripts/btv_render.py tree.nwk --output spiral.png --view spiral
python scripts/btv_render.py saved-view.btvsession --output saved-view.png`}</code></pre>
        </section>
      </div>
    </main>
  );
}
