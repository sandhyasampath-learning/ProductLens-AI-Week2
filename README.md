# ProductLens AI

A requirements review copilot for product managers. It compares proposals with approved business rules, engineering constraints and customer evidence for LedgerFlow, a fictional bookkeeping product.

**Can one exact invoice match justify automatic payment confirmation?** Draft FR-03 proposes automatic settlement up to CAD 250.00. Approved rule BR-04 requires explicit reviewer confirmation at every amount. At CAD 250.01 both require confirmation. ProductLens shows the sources so the product manager can resolve the conflict before implementation.

## Try it without credentials

1. Download and extract the repository. Open **Open-Results.html** locally in a browser. Expand Q11 for the policy conflict, Q13 for a misleading match and Q04 for an appropriate refusal.
2. Read the [four readiness decisions](Readiness/ProductLens-Readiness-Verified.md). The proposed first step is assisted search with human confirmation.
3. To inspect the decision logic in n8n, import [ProductLens-Offline-Demo.json](workflows/ProductLens-Offline-Demo.json) into a new workflow. Inspect the nodes, then execute manually. No publishing or credentials are needed.

The example uses the v6.4 query, evidence-selection and reference-checking code. Two fixed passages replace live retrieval, and a simulated model choice selects the first option for each source. The last node should show REVIEW and two citations. Change the draft choice to 99 in **Simulate Qwen selection** and rerun to see BLOCKED. The example makes no network calls. The live benchmark below came from the configured application.

## What the live system does

| Stage | How it works |
| --- | --- |
| Ingest | n8n cleans the [five synthetic documents](Corpus), removes duplicate feedback, splits text into overlapping chunks and preserves source, status, version and line numbers. A local embedding service supplies vectors for Pinecone. |
| Search | Streamlit sends a question to n8n. BM25 finds exact terms and vector search finds related wording. Reciprocal rank fusion combines both rankings. |
| Select and analyze | The selector distinguishes approved policy from draft, engineering and customer evidence. Local Qwen through Ollama selects excerpts or proposes structured claims. |
| Check | Code validates references, source roles and amounts. It can withhold invalid output or abstain when evidence is missing. Findings require human review. |
| Assess readiness | A LedgerFlow-specific checklist assigns a status for each area. The app displays disagreements with the model. |

## What the benchmark established

The [recorded v6.4 run](Evaluation/Live-results-v6.4.json) had 12 supported drafts and 3 correct abstentions across 15 synthetic questions. The project owner reviewed all 15 with AI assistance. See the [worksheet](Evaluation/Human-review-v6.4.csv) and the separate [one-cent follow-up](Evaluation/Live-comparison-v6.4.json).

Median response time was 10.0 seconds. Seven requests finished in under 10 seconds. Complete v6.4 rankings were unavailable for recall@5. These cases also guided development, so generalization remains untested. Qwen agreed with the checklist on one of four separate readiness assessments.

## Run the offline tests

From the repository root with Node.js 20 or later, run the following commands. No dependencies or API keys are required.

```sh
node Tests/validation.cjs
node Tests/amounts.cjs
node Tests/workflow.cjs
```

The tests use synthetic fixtures and simulated replies. The last test runs the example's JavaScript with a minimal local harness and checks that the three embedded scripts match the app sources. It does not test an n8n installation.

## Code map and deployment boundary

- [Streamlit interface](App/pm_app.py) handles questions, follow-ups and readiness reports.
- [Query preparation](App/query.js), [evidence selection](App/evidence.js) and [validation](App/review.js) run in n8n code nodes.
- [Workflow generator](App/setup_pm.py) shows how the PM workflow reuses existing search nodes. [Benchmark runner](App/ProductLens-PM-Evaluate.py) sends synthetic questions to the configured local app workflow.

This repository is a source showcase with a standalone offline example. Live deployment requires an existing private policy workflow export, a populated Pinecone index, n8n, embeddings and Ollama. The private ingestion and search connections, production workflow exports and webhook paths are excluded. The offline example cannot replace the private workflow for Streamlit.

## Sharing boundary

Only fictional data belongs here. Store real credentials in the local credential manager. Keep generated workflow exports, private folders, environment files, logs and personal documents outside the repository. The root ignore file permits only the listed project files by default. Review changes to those files before each commit.
