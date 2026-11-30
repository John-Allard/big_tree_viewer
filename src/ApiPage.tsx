export default function ApiPage() {
  const origin = "https://bigtreeviewer.net/";
  const simpleNewick = `${origin}?btv_newick=%28A%3A1%2CB%3A1%29Root%3B`;
  const remoteNewick = `${origin}?btv_newick_url=https%3A%2F%2Fexample.org%2Ftrees%2Fmy-tree.nwk&btv_view=radial`;
  const remoteSession = `${origin}?btv_session_url=https%3A%2F%2Fexample.org%2Ftrees%2Fmy-tree.btvsession`;
  const exportSvg = `${origin}?btv_newick=%28A%3A1%2CB%3A1%29Root%3B&btv_view=radial&btv_export=svg&btv_export_filename=tree.svg`;
  const metadataExample = `${origin}?btv_newick=%28A%3A1%2C%28B%3A1%2CC%3A1%29Clade1%3A1%29Root%3B&btv_metadata=name%2Cgroup%0AA%2Cred_group%0AB%2Cblue_group%0AC%2Cblue_group%0A&btv_metadata_key=name&btv_metadata_value=group&btv_metadata_enabled=true`;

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
          <a href={`${import.meta.env.BASE_URL}#api`} aria-current="page">API</a>
          <a href={`${import.meta.env.BASE_URL}#agentic-ai`}>Agentic AI</a>
        </nav>
        <header className="about-header">
          <div>
            <p className="about-kicker">Big Tree Viewer</p>
            <h1>Launch API</h1>
            <p className="about-author-line">
              Open Big Tree Viewer with a tree, metadata, and selected display
              settings already applied. Everything still runs locally in the
              user&apos;s browser.
            </p>
          </div>
          <a className="about-top-link" href={`${import.meta.env.BASE_URL}#`}>
            Back to viewer
          </a>
        </header>

        <section className="api-doc-section">
          <h2>Small trees in a URL</h2>
          <p>
            For short Newick strings, put the tree in the query string with
            `btv_newick`. The Newick text must be URL encoded with
            `encodeURIComponent`.
          </p>
          <pre><code>{simpleNewick}</code></pre>
          <pre><code>{`const newick = "(A:1,B:1)Root;";
const url = \`${origin}?btv_newick=\${encodeURIComponent(newick)}\`;
window.open(url, "_blank");`}</code></pre>
        </section>

        <section className="api-doc-section">
          <h2>Remote tree or session files</h2>
          <p>
            Use `btv_newick_url` to load a public Newick or NEXUS file, or
            `btv_session_url` to load a saved Big Tree Viewer session containing
            the tree, metadata, visual settings, manual clade colors, collapsed
            clades, taxonomy mappings, and viewport. A session saved after
            taxonomy mapping can therefore open with taxonomy ribbons already
            available, without requiring the visitor to download the NCBI
            taxonomy dump. Session files are gzip-compressed by default, and older
            uncompressed JSON session files are still accepted. The file is fetched
            directly by the visitor&apos;s browser, so the host must allow cross-origin
            requests from `bigtreeviewer.net`.
          </p>
          <pre><code>{remoteNewick}</code></pre>
          <pre><code>{remoteSession}</code></pre>
        </section>

        <section className="api-doc-section">
          <h2>Base64url parameters</h2>
          <p>
            Use `btv_newick_b64` and `btv_metadata_b64` when a tree or metadata
            table contains characters that are awkward in a URL. The value is
            UTF-8 text encoded as base64url. This still has browser URL length
            limits, so it is intended for modest trees.
          </p>
          <pre><code>{`function base64Url(text) {
  return btoa(unescape(encodeURIComponent(text)))
    .replace(/\\+/g, "-")
    .replace(/\\//g, "_")
    .replace(/=+$/g, "");
}

const url = \`${origin}?btv_newick_b64=\${base64Url(newick)}\`;`}</code></pre>
        </section>

        <section className="api-doc-section">
          <h2>Metadata-driven branch colors</h2>
          <p>
            Metadata is supplied as CSV or TSV text. `btv_metadata_key` names the
            column matched to tree labels, and `btv_metadata_value` names the
            column used for colors. Set `btv_metadata_scope=subtree` if keys are
            internal node labels and the whole matched subtree should be colored.
          </p>
          <pre><code>{metadataExample}</code></pre>
          <h3>Chronological date mode</h3>
          <p>
            Set <code>metadata.colorMode: &quot;date&quot;</code> to color the selected
            column in chronological order. Accepted ISO formats are
            <code> YYYY</code>, <code>YYYY-MM</code>, and <code>YYYY-MM-DD</code>.
            A partial year uses January 1; a partial month uses its first day.
            These are approximations, not inferred collection dates. Parsing is
            deterministic in UTC and validates leap years. Invalid or missing
            dates receive no metadata color; ambiguous slash-separated dates,
            timestamps, and impossible dates are not accepted.
          </p>
          <p>
            Date mode uses a linear elapsed-time scale and all existing
            <code> continuousPalette</code> choices: <code>blueOrange</code>,
            <code> viridis</code>, <code>redBlue</code>, and <code>tealRose</code>.
            Set <code>reverseScale: true</code> to reverse both colors and legend.
            Set <code>continuousMinInput</code> and <code>continuousMaxInput</code>
            to ISO date strings, or leave them empty for automatic bounds.
            Out-of-range dates use the nearest endpoint color. Legends show date
            labels; numeric square-root and log transforms do not apply to dates.
          </p>
          <pre><code>{`metadata: {
  text: "seq_id,date\\nseq_001,2024-02-29\\nseq_002,2024-03\\n",
  keyColumn: "seq_id",
  valueColumn: "date",
  enabled: true,
  colorMode: "date",
  continuousPalette: "viridis",
  reverseScale: false,
  continuousMinInput: "2024-01-01",
  continuousMaxInput: "2024-12-31"
}`}</code></pre>
          <p>
            These launch clamp fields are strings, not timestamps. Internally,
            parsed date bounds are UTC milliseconds since 1970-01-01. For a date
            heat map, keep <code>visual.metadataTipTableMode: &quot;heatmap&quot;</code>
            and use a column such as
            <code>{` { column: "date", label: "Collection date" }`}</code>
            in <code>visual.metadataTipTableColumns</code>; the existing
            <code> metadataTipTablePalette</code> choices also work for dates.
            Column types are detected automatically from matched rows. ISO dates
            and calendar-year columns are chronological; binary states and other
            categories remain discrete alongside numeric heat maps or bars.
            An optional <code>valueType</code> of <code>number</code> or
            <code>date</code> overrides numeric/date inference.
            <code> metadataTipTableCellWidthPx</code> (12-240) sets each column&apos;s
            width, including its bar plotting area. Category keys are limited to
            20 named values per column, with additional values grouped as Other.
            Tables also render as concentric data rings in radial and fan views.
            <code> metadataTipTableHeaderFontSizePx</code> (8-32, default 11)
            controls column-name size. Radial column widths are constrained to
            the viewport so wide tables do not consume the whole tree.
          </p>
        </section>

        <section className="api-doc-section">
          <h2>Shared metadata mappings</h2>
          <p>
            One table can include <code>seq_id</code>, <code>display_name</code>,
            <code> country</code>, <code>date</code>, <code>ncbi_taxid</code>,
            <code> genus</code>, and <code>family</code>. Set
            <code> metadata.keyColumn: &quot;seq_id&quot;</code> to match original tree
            IDs, then choose the columns for each purpose through
            <code> metadata</code>. These fields work in launch payloads and
            desktop updates. <strong>Open label mapping file</strong> in
            tip-label detail settings and <strong>Open taxonomy mapping file</strong>
            under Custom Taxonomy both replace the same loaded metadata table. Their key
            column is shared with the Metadata panel, not an independent mapping.
          </p>
          <pre><code>{`visual: {
  showTipLabels: true
},
metadata: {
  text: "seq_id,display_name,country,date,ncbi_taxid,genus,family\\n"
    + "seq_001,Human sample,UK,2024-02-29,9606,Homo,Hominidae\\n",
  keyColumn: "seq_id",
  tipLabelColumn: "display_name",
  collapseColumn: "country",
  rankColumns: { genus: "genus", family: "family" }
}`}</code></pre>
          <p>
            <code>metadata.tipLabelColumn</code> sets the same display-only
            setting as <code>visual.tipLabelMetadataColumn</code>.
            Original IDs remain the matching keys and exported Newick
            labels; missing display names fall back to the original labels.
            An empty string restores original labels.
          </p>
          <p>
            <code>visual.customCladeRibbons</code> adds independent clade annotations
            without replacing mapped taxonomy. Each entry has <code>id</code>,
            <code> node</code> (a BTV node index for this exact tree),
            <code> label</code>, <code>color</code> (hex),
            <code> placement</code> (<code>inside</code> or <code>outside</code>
            relative to taxonomy), and <code>enabled</code>.
            Optional <code>widthPx</code> (4-120, default 22) and
            <code> labelSizePx</code> (5–48, default 12) control their styling.
            Labels automatically fit the ribbon; <code>labelSizePx / 12</code> scales
            that fitted size rather than specifying a fixed pixel height. Send an empty array
            to clear them. They are saved in sessions and exported with the tree;
            they are hidden during comparison mode.
          </p>
          <p>
            <code>metadata.collapseColumn</code> sets the same grouping setting as
            <code> visual.metadataCollapseColumn</code>. It collapses maximal internal
            clades with at least two descendant tips sharing the same nonempty
            value. Missing values, unmatched tips, or conflicting duplicate keys
            block collapse of clades containing those tips. Separate occurrences
            of one value stay separate; internal-node metadata is not inherited.
            An empty string disables metadata grouping.
          </p>
          <p>
            For NCBI lookup from IDs, set
            <code> metadata.taxIdColumn: &quot;ncbi_taxid&quot;</code>, select
            <code> taxonomy.source: &quot;ncbi&quot;</code>, and request standard mapping
            with <code>taxonomy.runMapping: true</code>. Values must be positive
            integer NCBI TaxIDs; empty or unmatched rows stay unmapped. This route
            needs the NCBI database, unlike custom ranks supplied directly by metadata.
            <code> visual.metadataTaxIdColumn</code> only preselects the UI control;
            it does not supply CSV IDs to an automatic API mapping request.
          </p>
          <pre><code>{`metadata: {
  text: "seq_id,ncbi_taxid\\nseq_001,9606\\n",
  keyColumn: "seq_id",
  taxIdColumn: "ncbi_taxid"
},
taxonomy: {
  source: "ncbi",
  runMapping: true
}`}</code></pre>
          <p>
            <code>metadata.rankColumns</code> maps existing taxonomy rank
            slots to column names, for example
            <code>{` { genus: "genus", family: "family" }`}</code>, and immediately
            applies custom taxonomy during launch or a desktop update, without
            a taxonomy database. Custom rank imports and a <code>taxonomy</code>
            payload are mutually exclusive: do not send both in one request.
            Optional ranks use existing supported slots, not arbitrary new rank
            names. The resulting mapping has
            <code> mappingOrigin: &quot;metadata-ranks&quot;</code>.
          </p>
          <p>
            Set <code>metadata.autoRankColumns: true</code> to detect rank-named
            headers automatically; explicit <code>rankColumns</code> override
            detected assignments. Supply a mapping table with
            <code> metadata.text</code> or an HTTP(S) <code>metadata.url</code>.
            Desktop MCP tools accept the same options plus a local
            <code> metadataPath</code>.
          </p>
          <p>
            Generate independent subtree ribbons with
            <code>{` metadata.cladeRibbons: { labelColumn: "country", mode: "tips" }`}</code>.
            Use <code>mode: &quot;nodes&quot;</code> for rows matched to unique internal
            node names. Imports replace earlier metadata-generated ribbons but
            preserve manual ribbons and mapped taxonomy. Optional
            <code> widthPx</code> and <code>labelSizePx</code> set thickness and
            fitted label scaling (12 = 100%).
          </p>
          <p>
            In contrast, <code>visual.metadataRankColumns</code> only preselects
            the custom rank controls; it does not apply a mapping automatically.
            The setting is not named <code>taxonomyRankColumns</code>.
            Select <strong>Custom Taxonomy</strong> in the taxonomy source menu.
            Rank-named columns are detected automatically; optional overrides
            are under <strong>Edit column assignments</strong>.
            Click <strong>Apply custom taxonomy ribbons</strong> to build
            the mapping in the UI.
          </p>
        </section>

        <section className="api-doc-section">
          <h2>Automated export</h2>
          <p>
            Rendering is available directly through the launch API. Add
            `btv_export=svg` or `btv_export=png` to launch, render, and export
            the loaded view automatically. Browser links normally use
            `btv_export_delivery=download`. Agent scripts can use
            `btv_export_delivery=postMessage` to receive the rendered SVG text
            or PNG data URL programmatically.
          </p>
          <p>
            PNG defaults are browser-window-scale: 1600 x 1000 pixels for
            rectangular or radial views and 1200 x 1200 pixels for spiral views.
            SVG is useful for smaller or moderately detailed vector
            figures, but for huge trees PNG is usually safer because SVG output
            can contain an enormous number of vector elements.
          </p>
          <p>
            The viewer sends `big-tree-viewer:ready` once per document. A
            `big-tree-viewer:loaded` reply means the requested tree, canvas
            state, taxonomy mapping, and metadata overlays are ready, so a
            current-view export can be requested immediately without polling
            internal UI state.
          </p>
          <pre><code>{exportSvg}</code></pre>
          <pre><code>{`viewer.postMessage({
  type: "big-tree-viewer:load",
  payload: {
    newick: "(A:1,B:1)Root;",
    visual: { viewMode: "radial" },
    export: {
      format: "svg",
      delivery: "postMessage",
      filename: "tree.svg"
    }
  }
}, "${origin.replace(/\/$/, "")}");`}</code></pre>
        </section>

        <section className="api-doc-section">
          <h2>Useful URL options</h2>
          <table className="api-options-table" aria-label="Useful URL options">
            <colgroup><col /><col /><col /></colgroup>
            <thead><tr><th scope="col">Option</th><th scope="col">Values</th><th scope="col">Description</th></tr></thead>
            <tbody>
              <tr><th scope="row"><code>btv_view</code></th><td><code>rectangular</code>, <code>radial</code>, <code>spiral</code></td><td>The legacy <code>circular</code> and <code>fan</code> values remain accepted. Spiral mode requires at least 1,000 tips.</td></tr>
              <tr><th scope="row"><code>btv_radial_span</code></th><td>30 to 360</td><td>Radial angular span in degrees. Use 180 for a fan and 360 for a full circle.</td></tr>
              <tr><th scope="row"><code>btv_radial_opening</code></th><td>0 to 0.85</td><td>Radial inner radius as a fraction.</td></tr>
              <tr><th scope="row"><code>btv_order</code></th><td><code>asc</code>, <code>desc</code>, <code>input</code></td><td>Sort by ascending or descending subtree size, or retain the input order.</td></tr>
              <tr><th scope="row"><code>btv_tip_labels</code></th><td><code>true</code>, <code>false</code></td><td>Show tip labels.</td></tr>
              <tr><th scope="row"><code>btv_align_tip_labels</code></th><td><code>true</code>, <code>false</code></td><td>Align tip labels at the rectangular tree edge with dotted leaders or at the radial outer radius.</td></tr>
              <tr><th scope="row"><code>btv_genus_labels</code></th><td><code>true</code>, <code>false</code></td><td>Show genus/group labels for neighboring tips with the same leading token.</td></tr>
              <tr><th scope="row"><code>btv_taxonomy</code></th><td><code>true</code>, <code>false</code></td><td>Show taxonomy overlays if taxonomy is loaded in the payload.</td></tr>
              <tr><th scope="row"><code>btv_taxonomy_branch_colors</code></th><td><code>true</code>, <code>false</code></td><td>Color branches from taxonomy mapping.</td></tr>
              <tr><th scope="row"><code>btv_map_taxonomy</code></th><td><code>true</code>, <code>false</code></td><td>Run standard taxonomy mapping after launch using the selected cached taxonomy archive.</td></tr>
              <tr><th scope="row"><code>btv_taxonomy_source</code></th><td><code>ncbi</code>, <code>catalogue-of-life</code></td><td>Choose the taxonomy source. The default is NCBI.</td></tr>
              <tr><th scope="row"><code>btv_taxonomy_identifier_mode</code></th><td><code>scientific-name</code>, <code>ncbi-taxid</code></td><td>When omitted, BTV detects explicit TaxID labels automatically. TaxID mode accepts forms such as <code>taxid=9606</code>, <code>_taxid_9606</code>, or a bare numeric ID and requires NCBI Taxonomy.</td></tr>
              <tr><th scope="row"><code>btv_taxonomy_allow_download</code></th><td><code>true</code>, <code>false</code></td><td>Set to <code>true</code> to allow launch/API taxonomy mapping to download the selected official archive if it is not already available.</td></tr>
              <tr><th scope="row"><code>btv_palette</code></th><td>Palette key</td><td>Choose the taxonomy color palette.</td></tr>
              <tr><th scope="row"><code>btv_branch_thickness</code></th><td>Number, e.g. 1.5</td><td>Scale branch thickness.</td></tr>
              <tr><th scope="row"><code>btv_cladogram</code></th><td><code>true</code>, <code>false</code></td><td>Display topology with equal-length branches. Off by default; unavailable in spiral and comparison modes.</td></tr>
              <tr><th scope="row"><code>btv_cladogram_ultrametric</code></th><td><code>true</code>, <code>false</code></td><td>Align tips using topology-only node heights when cladogram display is enabled. Off by default.</td></tr>
              <tr><th scope="row"><code>btv_cladogram_method</code></th><td><code>levels</code>, <code>logarithmic</code>, <code>grafen</code></td><td>Choose branching levels (the default), logarithmic descendant counts, or Grafen descendant counts. Heights do not represent divergence times.</td></tr>
              <tr><th scope="row"><code>btv_cladogram_log_strength</code></th><td>1 to 10; default 1</td><td>Adjust the logarithmic layout's height curve. Higher values move internal nodes toward the tips.</td></tr>
              <tr><th scope="row"><code>btv_time_axis</code></th><td><code>linear</code>, <code>log</code></td><td>Choose the time-axis scale.</td></tr>
              <tr><th scope="row"><code>btv_metadata_labels</code></th><td><code>true</code>, <code>false</code></td><td>Show metadata text labels.</td></tr>
              <tr><th scope="row"><code>btv_metadata_markers</code></th><td><code>true</code>, <code>false</code></td><td>Show metadata markers.</td></tr>
              <tr><th scope="row"><code>btv_newick_url</code></th><td>Public URL</td><td>Load a Newick or NEXUS file. Requires host CORS support.</td></tr>
              <tr><th scope="row"><code>btv_session_url</code></th><td>Public URL</td><td>Load a <code>.btvsession</code> file. Requires host CORS support.</td></tr>
              <tr><th scope="row"><code>btv_export</code></th><td><code>svg</code>, <code>png</code></td><td>Export after launch.</td></tr>
              <tr><th scope="row"><code>btv_export_delivery</code></th><td><code>download</code>, <code>postMessage</code></td><td>Download the exported file or return it through postMessage.</td></tr>
              <tr><th scope="row"><code>btv_export_width</code></th><td>Pixels</td><td>PNG width for an API current-view export. All geometries support landscape or portrait dimensions. The separate Export View panel exports the complete tree, tightly cropped, using a chosen width and an automatically derived height.</td></tr>
              <tr><th scope="row"><code>btv_export_height</code></th><td>Pixels</td><td>PNG height for an API current-view export.</td></tr>
              <tr><th scope="row"><code>btv_export_filename</code></th><td>Filename</td><td>Suggested filename for downloads and automation results.</td></tr>
            </tbody>
          </table>
        </section>

        <section className="api-doc-section">
          <h2>Large trees with postMessage</h2>
          <p>
            URLs are not suitable for large trees. Open Big Tree Viewer with
            `?btv_api=1`, wait for `big-tree-viewer:ready`, then send a load
            message containing the payload. Open the viewer synchronously from
            the user&apos;s click before awaiting any API request, otherwise the
            browser may block the new tab.
          </p>
          <pre><code>{`const btvOrigin = "${origin.replace(/\/$/, "")}";
const viewer = window.open(
  btvOrigin + "/?btv_api=1",
  "BigTreeViewer"
);

window.addEventListener("message", (event) => {
  if (event.origin !== btvOrigin || event.source !== viewer) return;
  if (event.data?.type !== "big-tree-viewer:ready") return;
  viewer.postMessage({
    type: "big-tree-viewer:load",
    payload: {
      newick: "(A_species:1,B_species:1)Root;",
      label: "example tree",
      visual: {
        viewMode: "radial",
        showTipLabels: true,
        showGenusLabels: false
      },
      metadata: {
        text: "name,group\\nA_species,Alpha\\nB_species,Beta\\n",
        keyColumn: "name",
        valueColumn: "group",
        enabled: true
      }
    }
  }, btvOrigin);
});`}</code></pre>
        </section>

        <section className="api-doc-section">
          <h2>Compact taxonomy handoff</h2>
          <p>
            A site that already knows the taxonomy for every tree tip can send a
            deduplicated taxon graph in `taxonomy.compact`. This avoids downloading
            the NCBI taxdump and does not require the sender to know Big Tree
            Viewer&apos;s internal node numbers. Each zero-based `tipIndex` identifies
            a leaf in left-to-right Newick input order. The optional `tipLabel` is
            checked against the parsed tree so mismatched data fails explicitly.
          </p>
          <p>
            Taxon records may include species, unranked, or intermediate nodes.
            Big Tree Viewer follows `parentTaxId` links and extracts the standard
            ranks by default. Supported intermediate ranks such as superfamily,
            tribe, and subgenus are retrieved only when explicitly requested in
            taxonomy overlay settings or the API. A parent link may skip omitted intermediate nodes and point
            directly to the next supplied ancestor. End a lineage with a null,
            omitted, or self-referencing parent.
          </p>
          <pre><code>{`viewer.postMessage({
  type: "big-tree-viewer:load",
  payload: {
    newick: "(Homo_sapiens:1,Pan_troglodytes:1)Hominini;",
    label: "TimeTree query",
    taxonomy: {
      compact: {
        format: "big-tree-viewer-compact-taxonomy",
        version: 1,
        taxa: [
          { taxId: 1, parentTaxId: 1, rank: "no rank", name: "root" },
          { taxId: 2759, parentTaxId: 1, rank: "superkingdom", name: "Eukaryota" },
          { taxId: 7711, parentTaxId: 2759, rank: "phylum", name: "Chordata" },
          { taxId: 40674, parentTaxId: 7711, rank: "class", name: "Mammalia" },
          { taxId: 9443, parentTaxId: 40674, rank: "order", name: "Primates" },
          { taxId: 9604, parentTaxId: 9443, rank: "family", name: "Hominidae" },
          { taxId: 9605, parentTaxId: 9604, rank: "genus", name: "Homo" },
          { taxId: 9606, parentTaxId: 9605, rank: "species", name: "Homo sapiens" },
          { taxId: 9596, parentTaxId: 9604, rank: "genus", name: "Pan" },
          { taxId: 9598, parentTaxId: 9596, rank: "species", name: "Pan troglodytes" }
        ],
        tips: [
          { tipIndex: 0, tipLabel: "Homo_sapiens", taxId: 9606 },
          { tipIndex: 1, tipLabel: "Pan_troglodytes", taxId: 9598 }
        ]
      }
    },
    visual: { viewMode: "radial", taxonomyEnabled: true }
  }
}, "${origin.replace(/\/$/, "")}");`}</code></pre>
        </section>

        <section className="api-doc-section">
          <h2>Payload shape</h2>
          <p>
            Metadata supports chronological date colors, alternate tip names,
            collapse by a shared column value, and NCBI TaxIDs from a spreadsheet.
            Set <code>metadata.rankColumns</code> to apply custom taxonomy ribbons
            without a database; do not combine that with database taxonomy mapping.
            Independent clade ribbons can coexist with taxonomy through
            <code> visual.customCladeRibbons</code>. Their node numbers refer to
            the original tree&apos;s zero-based Newick preorder, including internal
            nodes (root is 0), not current display order or tip indices.
          </p>
          <p>
            Scale placement is automatic. Partial radial trees use the more
            visible opening edge below 270 degrees, with ties favoring the edge nearest zero degrees.
            At 270 to 359 degrees with the center visible, they default to central time labels without an axis or ticks;
            when the center is off-screen, opening-edge or viewport-edge scales are used instead;
            viewport-edge axes use the bottom or left. The master
            <code> showScaleBars</code> switch disables every scale component.
            <code> showCircularCenterRadialScaleBar</code> controls only the internal
            bar in every radial configuration, not automatic opening-edge or viewport-edge bars.
            Within <code>figureStyles.scale</code>, <code>showTimeGuideLabels</code>
            corresponds to Show Time Stripe Labels in the interface. It adds
            top-of-stripe labels in rectangular views, or retains radial/spiral
            labels when scale-bar labels are off. Full-circle manual angle settings
            do not position opening-edge scales. Calendar axes require linear
            rectangular layout and branch lengths already measured in years.
          </p>
          <p>
            The `visual` object accepts the same setting names saved in a
            `.btvsession` file, so automation can control detailed styling such
            as time stripe style, label classes, taxonomy rank visibility,
            metadata marker settings, and PhyloPic placement. URL query
            parameters cover common settings; use `btv_payload` or postMessage
            JSON for session-style visual and rendering control. Use `canvas`
            for session-style viewport state, collapsed clades, and manual
            branch or subtree colors. Use `session` or `sessionUrl` to launch
            from a saved Big Tree Viewer session, including saved taxonomy,
            silhouettes, metadata, and canvas state.
          </p>
          <pre><code>{`{
  newick: string,
  newickUrl?: string,
  session?: object,
  sessionUrl?: string,
  label?: string,
  taxonomy?: {
    map?: object,
    compact?: {
      format: "big-tree-viewer-compact-taxonomy",
      version: 1,
      taxa: Array<{ taxId: number, parentTaxId?: number | null, rank: string, name: string }>,
      tips: Array<{ tipIndex: number, tipLabel?: string, taxId: number }>
    },
    runMapping?: boolean,
    source?: "ncbi" | "catalogue-of-life",
    identifierMode?: "scientific-name" | "ncbi-taxid",
    ranks?: string[],
    lowMemoryMode?: boolean,
    allowDownload?: boolean
  },
  export?: {
    format?: "svg" | "png",
    delivery?: "download" | "postMessage",
    filename?: string,
    width?: number,
    height?: number
  },
  visual?: {
    viewMode?: "rectangular" | "radial" | "spiral",
    radialAngularSpanDegrees?: number,
    radialCenterOpeningRatio?: number,
    order?: "asc" | "desc" | "input",
    showTipLabels?: boolean,
    tipLabelMetadataColumn?: string, // display-only; empty restores original IDs
    metadataCollapseColumn?: string, // maximal uniform clades; empty disables grouping
    metadataTaxIdColumn?: string, // UI selection only; API mapping uses metadata.taxIdColumn
    metadataRankColumns?: { [rank: string]: string | undefined }, // preselects controls; requires UI Apply
    alignTipLabels?: boolean,
    showGenusLabels?: boolean, // Genus/group labels, including strains and gene families with a shared leading token
    showInternalNodeLabels?: boolean,
    showBootstrapLabels?: boolean,
    showNodeHeightLabels?: boolean,
    showNodeErrorBars?: boolean,
    errorBarStyle?: "rectangle" | "capped-line",
    errorBarColor?: string,
    errorBarOpacity?: number,
    errorBarShowNodeDot?: boolean,
    errorBarThicknessPx?: number,
    errorBarCapSizePx?: number,
    branchThicknessScale?: number,
    showTimeStripes?: boolean,
    timeStripeStyle?: "age-gradient" | "dashed" | "bands" | "geologic-periods", // ICS chart; ultrametric trees in Ma
    showScaleBars?: boolean,
    showCladogram?: boolean,
    ultrametricCladogram?: boolean,
    ultrametricCladogramMethod?: "levels" | "logarithmic" | "grafen",
    cladogramLogStrength?: number, // 1 to 10; default 1, logarithmic layout only
    showMyaTimeUnit?: boolean,
    customTimeUnit?: string,
    timeAxisScale?: "linear" | "log",
    timeAxisLogBase?: number,
    scaleTickIntervalInput?: string, // "" chooses ticks automatically; e.g. "10" fixes spacing
    showIntermediateScaleTicks?: boolean,
    showScaleZeroTick?: boolean,
    extendRectScaleToTick?: boolean, // rectangular only
    useAutoCircularCenterScaleAngle?: boolean, // internal radial scale angle
    circularCenterScaleAngleDegrees?: number, // manual internal angle, when auto is false
    showCircularCenterRadialScaleBar?: boolean, // prefer internal axis above 270 degrees when the center is visible
    customCladeRibbons?: Array<{
      id: string, node: number, label: string, color: string,
      placement: "inside" | "outside", enabled: boolean, widthPx?: number, labelSizePx?: number
    }>, // original zero-based Newick preorder node IDs; [] removes all independent ribbons
    // internalNode.metadataPlacement: "auto" fits text along the incoming branch, otherwise above its crossbar.
    // Metadata X offset applies to rectangular views; circular/fan use internalNode.metadataAngularOffsetDegrees.
    metadataLabelOffsetXPx?: number,
    metadataLabelOffsetYPx?: number,
    taxonomyEnabled?: boolean,
    taxonomyBranchColoringEnabled?: boolean,
    useAutomaticTaxonomyRankVisibility?: boolean,
    taxonomyRankVisibility?: { [rank: string]: boolean | undefined },
    taxonomyRankDisplayModes?: { kingdom?: "hidden" | "label-only" | "ribbon", [rank: string]: "hidden" | "label-only" | "ribbon" | undefined },
    figureStyles?: {
      // Taxonomy labelVisibilityThreshold: 0.1 to 2, default 1. Lower values allow smaller labels.
      tip?: { sizeScale?: number, showGuideTicks?: boolean, limitWidth?: boolean, maxWidthPx?: number, overflowMode?: "truncate" | "scale" },
      taxonomy?: {
        sizeScale?: number, taxonomyGap?: number, thickenOutermostRibbon?: boolean, labelVisibilityThreshold?: number,
        bandThicknessScale?: number, // shared by rectangular and radial
        spiralBandThicknessScale?: number, comparisonBandThicknessScale?: number,
      },
      internalNode?: { angularOffsetDegrees?: number, metadataAngularOffsetDegrees?: number, sizeScale?: number, offsetXPx?: number, offsetYPx?: number, polarOrientation?: "tangential" | "radial", metadataPlacement?: "node" | "stem" | "auto", metadataColorMode?: "branch" | "fixed", metadataColor?: string },
      bootstrap?: { angularOffsetDegrees?: number, sizeScale?: number, decimalPlaces?: number, polarOrientation?: "tangential" | "radial" },
      nodeHeight?: { angularOffsetDegrees?: number, sizeScale?: number, decimalPlaces?: number, polarOrientation?: "tangential" | "radial" },
      scale?: { sizeScale?: number, showScaleBar?: boolean, showScaleBarLabels?: boolean, showTimeGuideLabels?: boolean, calendarAxis?: boolean, calendarRootYear?: number, geologicBandOpacity?: number, showGeologicPeriodLabels?: boolean }, // band opacity 0-1, default 0.22
      [labelClass: string]: object | undefined
    },
    metadataMarkersEnabled?: boolean,
    metadataLegendEnabled?: boolean,
    metadataLegendPosition?: "top-right" | "bottom-right" | "bottom-left" | "top-left",
    metadataLegendPlacement?: { x: number, y: number } | null, // normalized custom position, 0..1
    metadataLegendComponents?: { branchColors?: boolean, markers?: boolean, pies?: boolean, tipTables?: boolean },
    metadataTipTableEnabled?: boolean,
    metadataTipTableMode?: "bars" | "heatmap" | "categorical", // numeric display; legacy categorical aliases automatic heatmap
    metadataTipTableCellStyle?: "filled" | "circle" | "square" | "check" | "check-cross" | "text",
    metadataTipTableBinaryStyle?: "filled" | "circle" | "square" | "check" | "check-cross" | "text",
    metadataTipTableTextStyle?: "filled" | "circle" | "square" | "text",
    metadataTipTableColumns?: Array<{ column: string, label?: string, valueType?: "number" | "date" }>,
    metadataTipTablePalette?: "blueOrange" | "viridis" | "redBlue" | "tealRose",
    metadataTipTableBarWidthPx?: number, // legacy saved field; use cell width for mixed tables
    metadataTipTableCellWidthPx?: number, // 12-240; includes each numeric bar plotting area
    metadataTipTableHeaderFontSizePx?: number, // 8-32; column names, default 11
    metadataTipTablePlacement?: "inside" | "outside", // relative to taxonomy; default outside
    phylopicEnabled?: boolean,
    phylopicPlacement?: "after-label" | "outside-ribbon",
    phylopicSizeScale?: number
  },
  canvas?: {
    camera?: object | null,
    viewportWidth?: number,
    viewportHeight?: number,
    collapsedNodes?: number[],
    manualBranchColors?: Array<[number, string]>,
    manualSubtreeColors?: Array<[number, string]>,
    taxonomyRootColors?: Array<[string, string]>
  },
  metadata?: {
    text?: string,
    url?: string, // browser API: HTTP(S) CSV/TSV; desktop MCP uses metadataPath instead
    label?: string,
    firstRowIsHeader?: boolean,
    enabled?: boolean,
    keyColumn?: string,
    valueColumn?: string,
    tipLabelColumn?: string, // same display-only setting as visual.tipLabelMetadataColumn
    collapseColumn?: string, // same grouping setting as visual.metadataCollapseColumn
    taxIdColumn?: string, // CSV TaxIDs for taxonomy.runMapping; NCBI only
    rankColumns?: { [rank: string]: string | undefined }, // applies custom taxonomy immediately; omit taxonomy
    autoRankColumns?: boolean, // detect rank headers; rankColumns overrides them
    cladeRibbons?: { labelColumn: string, mode: "nodes" | "tips", widthPx?: number, labelSizePx?: number },
    colorMode?: "categorical" | "continuous" | "date",
    applyScope?: "branch" | "subtree",
    labelsEnabled?: boolean,
    labelColumn?: string,
    markersEnabled?: boolean,
    markerColumn?: string,
    piesEnabled?: boolean,
    pieStartColumn?: string,
    pieEndColumn?: string,
    piePalette?: "categorical" | "viridis" | "warm",
    pieColorOverrides?: Record<string, string>,
    pieSizePx?: number,
    reverseScale?: boolean,
    continuousPalette?: "blueOrange" | "viridis" | "redBlue" | "tealRose",
    continuousTransform?: "linear" | "sqrt" | "log",
    continuousMinInput?: string, // ISO date in date mode; blank uses data minimum
    continuousMaxInput?: string, // ISO date in date mode; blank uses data maximum
    categoryColorOverrides?: object,
    markerStyleOverrides?: object,
    markerSizePx?: number,
    labelMaxCount?: number,
    labelMinSpacingPx?: number,
    labelOffsetXPx?: number,
    labelOffsetYPx?: number
  }
}`}</code></pre>
        </section>
      </div>
    </main>
  );
}
