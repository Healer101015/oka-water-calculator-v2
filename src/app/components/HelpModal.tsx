/** Help & documentation modal (accordion), ported and updated from the old tool. */
import { Accordion, Modal } from 'react-bootstrap';
import { useAppStore } from '../state/store';

export function HelpModal() {
  const open = useAppStore((s) => s.helpOpen);
  const setOpen = useAppStore((s) => s.setHelpOpen);
  return (
    <Modal show={open} onHide={() => setOpen(false)} size="lg" scrollable aria-label="Help and documentation">
      <Modal.Header closeButton>
        <Modal.Title>Help &amp; documentation</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Accordion alwaysOpen={false} defaultActiveKey="0">
          <Accordion.Item eventKey="0">
            <Accordion.Header>Overview — what this tool does</Accordion.Header>
            <Accordion.Body>
              <p>
                This calculator helps water systems plan <strong>sustainable, affordable rates</strong>. It
                compares your current rate structure against a "What-If" alternative, projects finances over
                time, and includes a rule-based Financial Advisor that suggests a transition plan toward
                full cost recovery.
              </p>
              <p className="mb-0">
                It is an educational planning aid — <strong>not</strong> a substitute for a certified rate
                study, and some grant programs require analysis by certified officials.
              </p>
            </Accordion.Body>
          </Accordion.Item>
          <Accordion.Item eventKey="1">
            <Accordion.Header>Getting started</Accordion.Header>
            <Accordion.Body>
              <ol className="mb-0">
                <li><strong>Guided mode</strong> walks you through six short steps — most communities can finish in about five minutes. Fields marked * are required; everything else has a sensible default.</li>
                <li><strong>Advanced mode</strong> shows every input at once, side-by-side with the results — built for analysts and Oka' staff.</li>
                <li>Load a <strong>sample community</strong> from the header menu to explore with realistic numbers.</li>
                <li>Your work autosaves in this browser; use the <strong>Data</strong> tab to save a file or copy a shareable link.</li>
              </ol>
            </Accordion.Body>
          </Accordion.Item>
          <Accordion.Item eventKey="2">
            <Accordion.Header>Input guide</Accordion.Header>
            <Accordion.Body>
              <dl className="mb-0">
                <dt>Customer classes</dt>
                <dd>Groups of customers billed the same way (residential, commercial, wholesale, inside/outside city). Each has its own account count and average usage; multipliers or a full rate override adjust what a class pays.</dd>
                <dt>Rate structure</dt>
                <dd>A fixed base rate + optional add-on fee, plus any number of usage tiers priced per 1,000 gallons. The last tier has no upper limit.</dd>
                <dt>Starting reserve balance</dt>
                <dd>Money in the bank today. Projections start from this balance — it answers "we have savings, do we really need an increase?"</dd>
                <dt>Infrastructure funding method</dt>
                <dd><em>Sinking fund</em> assumes annual deposits earn interest until replacement is due (smaller deposits). <em>Straight line</em> divides the cost evenly (the original tool's method).</dd>
                <dt>Water loss</dt>
                <dd>Percent of <em>produced</em> water lost before it is billed — leaks, breaks, theft.</dd>
              </dl>
            </Accordion.Body>
          </Accordion.Item>
          <Accordion.Item eventKey="3">
            <Accordion.Header>Understanding results</Accordion.Header>
            <Accordion.Body>
              <dl className="mb-0">
                <dt>Affordability</dt>
                <dd>The average bill as a percent of median household income. EPA guidance treats ~2.5% (all utilities) as the upper bound; ≤1.5% is comfortable. The poverty-level view shows the burden on lower-income households.</dd>
                <dt>Cost recovery %</dt>
                <dd>Revenue ÷ what the system needs each year (operations + debt + infrastructure set-aside − grants). 100% = full cost recovery.</dd>
                <dt>Operating ratio</dt>
                <dd>Revenue ÷ (operations + debt service). 1.0 means just breaking even; ORWA guidance says aim for <strong>1.25 and steady or climbing</strong>.</dd>
                <dt>DSCR (debt service coverage ratio)</dt>
                <dd>(Revenue − operating cost) ÷ debt payments. Lenders usually require <strong>1.2+</strong>.</dd>
                <dt>Show Math</dt>
                <dd>Toggles step-by-step formulas next to results — generated from the same code that computes them, so they always match.</dd>
              </dl>
            </Accordion.Body>
          </Accordion.Item>
          <Accordion.Item eventKey="4">
            <Accordion.Header>The Financial Advisor</Accordion.Header>
            <Accordion.Body>
              <p>
                The advisor derives a long-term target structure that covers the full cost of service, split
                across base rate and usage tiers, capped so the average bill stays within the affordability
                threshold. It then plans a year-by-year transition, never raising any component faster than
                the <em>max annual increase</em> setting (default 12%) to avoid rate shock.
              </p>
              <p className="mb-0">
                It is deterministic and rule-based — the same inputs always give the same plan. Tune its
                assumptions in the settings panel at the bottom of the Advisor tab, and use{' '}
                <strong>Apply target to What-If</strong> to study the target like any other scenario.
              </p>
            </Accordion.Body>
          </Accordion.Item>
          <Accordion.Item eventKey="5">
            <Accordion.Header>Saving, sharing, and integrations</Accordion.Header>
            <Accordion.Body>
              <ul className="mb-0">
                <li><strong>JSON profile</strong>: the canonical save file; re-imports losslessly.</li>
                <li><strong>CSV</strong>: a spreadsheet-friendly export of inputs and results.</li>
                <li><strong>Old-tool CSVs</strong>: exports from the original calculator import here automatically.</li>
                <li><strong>Shareable links</strong> carry the data inside the URL — nothing is stored on a server.</li>
                <li><strong>Integrations</strong>: external systems can deep-link with <code>#/advanced?profileUrl=&lt;hosted JSON&gt;</code> conforming to the published schema (<code>schema/community-profile.v1.schema.json</code>) — the hook for a future community-profile portal.</li>
              </ul>
            </Accordion.Body>
          </Accordion.Item>
          <Accordion.Item eventKey="6">
            <Accordion.Header>Troubleshooting</Accordion.Header>
            <Accordion.Body>
              <ul className="mb-0">
                <li><strong>Results look wrong?</strong> Turn on Show Math and walk the formulas; check units (usage is gallons/month, rates are per 1,000 gallons).</li>
                <li><strong>Advisor shows a lasting deficit?</strong> The rate-shock or affordability guard is binding — consider grants, cost reductions, or a longer projection period.</li>
                <li><strong>Import fails?</strong> JSON must match the published schema; CSVs must be unmodified exports from this tool or the original one.</li>
                <li><strong>A loan counted twice?</strong> Give a loan-funded project and its loan the same name so they are de-duplicated.</li>
              </ul>
            </Accordion.Body>
          </Accordion.Item>
        </Accordion>
      </Modal.Body>
    </Modal>
  );
}
