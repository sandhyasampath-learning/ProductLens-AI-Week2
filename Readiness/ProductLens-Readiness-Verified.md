# ProductLens AI | LedgerFlow requirements review

**Decision for the refinement meeting** — Proceed with assisted lookup and keep human confirmation. Resolve policy and design conflicts before scheduling unattended settlement or split payments. Assign an owner to define reminder holds.

| Area | Evidence checklist | Qwen recommendation | Next decision |
|---|---|---|---|
| Assisted search | Ready for refinement | Needs clarification | Keep existing age behaviour until Product and Customer Success agree on a cutoff. |
| Automatic settlement | Blocked | Needs clarification | Resolve the conflict with BR-04 and define authorization and recovery. |
| Split payments | Blocked | Needs clarification | Agree on allocation, failure handling and reversal rules. |
| Reminder holds | Needs clarification | Needs clarification | Decide permissions, expiry and handling of queued messages. |

## How to read these results

This is a consolidated record of separate live tests on synthetic data. Assisted search comes from the successful retry on December 21, 2026 (67.1 seconds). The other three results come from the earlier four-area export. Citation numbers restart in each section. Line ranges refer to retrieved chunks. Formatting has been normalized.

The LedgerFlow checklist uses rules specific to this corpus. It matched the expected disposition for all four development scenarios. Qwen independently proposed the same disposition in one of four. The disagreement flag preserves that distinction. These are development checks. Separate evaluation is required to measure faithfulness, relevance and retrieval quality.

The original assisted-search report lacked BR-03. During retesting, a request encountered a Pinecone hostname lookup failure. A retry with unchanged settings succeeded. Keep failed attempts in the reliability record.

All findings require human review. Automatic publishing is disabled.

## Assisted search

Can we automatically match customer payments and stop chasing customers who have already paid?

Ready for refinement

MODEL_AND_CHECKLIST_DIFFER

Finding — The heading shows the LedgerFlow checklist result. Qwen suggested “Needs clarification” and prioritized policy.

Draft — FR-02 Compare, choose or defer Show one eligible invoice as a suggestion. For multiple results, show every candidate with no default. “Review later” leaves the deposit open. With zero results, offer manual investigation. No search action changes a balance. [2]

FR-01 Find the full set of eligible invoices For a posted, unreconciled CAD deposit, retrieve every open invoice in this workspace whose balance matches to the cent in CAD. Wait for every results page. If loading fails, show “Search incomplete” and offer Retry. [7]

FR-04 Complete the selected match once An authorized reviewer confirms the pair. Display the invoice, amount, reviewer, time and receipt ID. Refresh both states if another reviewer acted first. Reuse the original request ID when retrying an uncertain outcome. [6]

Approved — BR-03 Count the complete result set When there is exactly one eligible invoice, show it as a suggestion. When several qualify, show all without a default. If none qualify, leave the item open for investigation. A failed search has an unknown count and cannot support a recommendation. [1]

BR-04 An authorized reviewer must confirm every reconciliation The reviewer must verify the payment evidence, select one qualifying invoice and explicitly confirm. This applies at every amount, including CAD 250.00 or less. One exact result never authorizes automatic confirmation. If the payer is uncertain, leave the deposit open. [5]

Conflict or open question — Keep explicit human confirmation and preserve the current search behaviour while the age question remains open. Distinguish incomplete searches from zero matches. [1] [2] [3] [5] [6] [4]

Engineering dependency — FR-01 and FR-02, find and compare — Prefill the query, load all pages, present names and dates side by side, distinguish unknown from zero. Team — Web and Invoicing. [3] FR-04, confirmation feedback — Refresh the queue and explain stale selections to reviewers. Team — Web. [8]

Customer evidence — Names and dates on one screen, plus a way to leave the payment for review. [9]

Suggested next decision — Q-01 Product Management and Customer Success Should invoice age limit candidate search? Which date starts the clock? Until a decision is approved, the assisted pilot keeps the current lookup behaviour. [4]

[1] LedgerFlow-Business-Rules-v2.pdf · Approved · v2.2 · lines 21–34 · POL-REC-01-chunk-002

> BR-03 Count the complete result set When there is exactly one eligible invoice, show it as a suggestion. When several qualify, show all without a default. If none qualify, leave the item open for investigation. A failed search has an unknown count and cannot support a recommendation.

[2] LedgerFlow-PRD-v2.pdf · Draft · v0.9 · lines 81–92 · PRD-REC-01-chunk-006

> FR-02 Compare, choose or defer Show one eligible invoice as a suggestion. For multiple results, show every candidate with no default. “Review later” leaves the deposit open. With zero results, offer manual investigation. No search action changes a balance.

[3] LedgerFlow-Architecture-v2.md · Current design with proposed changes identified · v1.4 · lines 73–77 · ARCH-REC-01-chunk-012

> | FR-01 and FR-02, find and compare | Amount lookup and customer fields | Prefill the query, load all pages, present names and dates side by side, distinguish unknown from zero | Web and Invoicing |

[4] LedgerFlow-PRD-v2.pdf · Draft · v0.9 · lines 199–216 · PRD-REC-01-chunk-014

> Q-01 Product Management and Customer Success Should invoice age limit candidate search? Which date starts the clock? Until a decision is approved, the assisted pilot keeps the current lookup behaviour.

[5] LedgerFlow-Business-Rules-v2.pdf · Approved · v2.2 · lines 43–63 · POL-REC-01-chunk-004

> BR-04 An authorized reviewer must confirm every reconciliation The reviewer must verify the payment evidence, select one qualifying invoice and explicitly confirm. This applies at every amount, including CAD 250.00 or less. One exact result never authorizes automatic confirmation. If the payer is uncertain, leave the deposit open.

[6] LedgerFlow-PRD-v2.pdf · Draft · v0.9 · lines 81–92 · PRD-REC-01-chunk-006

> FR-04 Complete the selected match once An authorized reviewer confirms the pair. Display the invoice, amount, reviewer, time and receipt ID. Refresh both states if another reviewer acted first. Reuse the original request ID when retrying an uncertain outcome.

[7] LedgerFlow-PRD-v2.pdf · Draft · v0.9 · lines 65–82 · PRD-REC-01-chunk-005

> FR-01 Find the full set of eligible invoices For a posted, unreconciled CAD deposit, retrieve every open invoice in this workspace whose balance matches to the cent in CAD. Wait for every results page. If loading fails, show “Search incomplete” and offer Retry.

[8] LedgerFlow-Architecture-v2.md · Current design with proposed changes identified · v1.4 · lines 73–77 · ARCH-REC-01-chunk-012

> | FR-04, confirmation feedback | Receipt and HTTP 409 response | Refresh the queue and explain stale selections to reviewers | Web |

[9] LedgerFlow-Feedback-v2.csv · Resolved manually · vN/A · lines 1–8 · FB-001-chunk-001

> Names and dates on one screen, plus a way to leave the payment for review.

## Automatic settlement

Can we automatically match customer payments and stop chasing customers who have already paid?

Blocked

MODEL_AND_CHECKLIST_DIFFER

Finding — The heading shows the LedgerFlow checklist result. Qwen suggested “Needs clarification” and prioritized policy.

Draft — FR-03 Automatically close a single match up to CAD 250.00 When exactly one invoice qualifies and the deposit is CAD 250.00 or less, the proposal would mark the invoice paid without user confirmation, even if the payer reference is missing. Larger amounts would still require confirmation. The amount limit is a product hypothesis. [2]

Approved — BR-04 An authorized reviewer must confirm every reconciliation The reviewer must verify the payment evidence, select one qualifying invoice and explicitly confirm. This applies at every amount, including CAD 250.00 or less. One exact result never authorizes automatic confirmation. If the payer is uncertain, leave the deposit open. [1]

Conflict or open question — The proposal would bypass mandatory reviewer confirmation. A policy decision is needed before unattended posting can proceed. [1] [2] [3]

Engineering dependency — Current design — A signed-in reviewer must have reconciliation permission for that workspace. A background job, a bank connector and a view-only user cannot confirm a match. [5]

FR-03, unattended reconciliation — Obtain a policy decision and define a permitted actor, authorization, audit identity and recovery process. Team — Product, Identity and Reconciliation. [3]

Customer evidence — The owner clarified that the payment message contained the invoice number. They would want to review a deposit with a blank reference. No maximum amount was proposed by the customer. Requested Change: Automatic completion when the customer can be identified and the reference matches a single invoice. [6]

Suggested next decision — Q-02 Product Management and Engineering What evidence would justify an unattended match? Identify the actor allowed to post it and who can reverse an error. [4]

[1] LedgerFlow-Business-Rules-v2.pdf · Approved · v2.2 · lines 43–63 · POL-REC-01-chunk-004

> BR-04 An authorized reviewer must confirm every reconciliation The reviewer must verify the payment evidence, select one qualifying invoice and explicitly confirm. This applies at every amount, including CAD 250.00 or less. One exact result never authorizes automatic confirmation. If the payer is uncertain, leave the deposit open.

[2] LedgerFlow-PRD-v2.pdf · Draft · v0.9 · lines 94–114 · PRD-REC-01-chunk-007

> FR-03 Automatically close a single match up to CAD 250.00 When exactly one invoice qualifies and the deposit is CAD 250.00 or less, the proposal would mark the invoice paid without user confirmation, even if the payer reference is missing. Larger amounts would still require confirmation. The amount limit is a product hypothesis.

[3] LedgerFlow-Architecture-v2.md · Current design with proposed changes identified · v1.4 · lines 73–77 · ARCH-REC-01-chunk-012

> | FR-03, unattended reconciliation | Existing confirmation checks | Obtain a policy decision and define a permitted actor, authorization, audit identity and recovery process | Product, Identity and Reconciliation |

[4] LedgerFlow-PRD-v2.pdf · Draft · v0.9 · lines 216–225 · PRD-REC-01-chunk-015

> Q-02 Product Management and Engineering What evidence would justify an unattended match? Identify the actor allowed to post it and who can reverse an error.

[5] LedgerFlow-Architecture-v2.md · Current design with proposed changes identified · v1.4 · lines 35–46 · ARCH-REC-01-chunk-006

> A signed-in reviewer must have reconciliation permission for that workspace. A background job, a bank connector and a view-only user cannot confirm a match.

[6] LedgerFlow-Feedback-v2.csv · Feature request · vN/A · lines 1–8 · FB-002-chunk-001

> The owner clarified that the payment message contained the invoice number. They would want to review a deposit with a blank reference. No maximum amount was proposed by the customer. Requested Change: Automatic completion when the customer can be identified and the reference matches a single invoice.

## Split payments

Can we automatically match customer payments and stop chasing customers who have already paid?

Blocked

MODEL_AND_CHECKLIST_DIFFER

Finding — The heading shows the LedgerFlow checklist result. Qwen suggested “Needs clarification” and prioritized policy.

Draft — FR-05 Apply one transfer to several invoices Let a reviewer select multiple open invoices for the same customer. Show the deposit, the sum applied and the unallocated balance. The first proposal permits full settlement only when the selected balances sum to the deposit in the same currency. [2]

Approved — BR-08 A deposit covers several invoices The current screen supports one deposit against one invoice in full. When the evidence identifies several invoices, leave that deposit unreconciled and refer it to the workspace owner for manual allocation outside this screen. Do not select an unrelated invoice with the same total. [1]

Conflict or open question — The proposal needs several allocations where the approved workflow permits one invoice. Resolve the allocation design and failure handling before scheduling. [1] [2] [3]

Engineering dependency — Current design — The reconciliation service accepts one deposit ID, one invoice ID and a request ID on the confirmation endpoint. [5]

FR-05, split payments — Define allocation records, balance constraints, all-or-nothing writes, reversals and an audit trail. Team — Invoicing and Reconciliation. [3]

Customer evidence — Juniper Cafe sent CAD 450 on November 18. That's DEP-702. They put both invoice numbers in the email. INV-1052 was CAD 200 for photos and INV-1053 was CAD 250 for the menu. Neither came up when I searched 450. Then I noticed we had a completely different customer, Harbour Dental, with a CAD 450 bill, INV-1060. The amount search found that one. [6]

Suggested next decision — Decide how a failed split should affect every selected invoice. [4]

[1] LedgerFlow-Business-Rules-v2.pdf · Approved · v2.2 · lines 90–110 · POL-REC-01-chunk-007

> BR-08 A deposit covers several invoices The current screen supports one deposit against one invoice in full. When the evidence identifies several invoices, leave that deposit unreconciled and refer it to the workspace owner for manual allocation outside this screen. Do not select an unrelated invoice with the same total.

[2] LedgerFlow-PRD-v2.pdf · Draft · v0.9 · lines 112–122 · PRD-REC-01-chunk-008

> FR-05 Apply one transfer to several invoices Let a reviewer select multiple open invoices for the same customer. Show the deposit, the sum applied and the unallocated balance. The first proposal permits full settlement only when the selected balances sum to the deposit in the same currency.

[3] LedgerFlow-Architecture-v2.md · Current design with proposed changes identified · v1.4 · lines 77–79 · ARCH-REC-01-chunk-013

> | FR-05, split payments | Workspace-scoped open invoices | Define allocation records, balance constraints, all-or-nothing writes, reversals and an audit trail | Invoicing and Reconciliation |

[4] LedgerFlow-PRD-v2.pdf · Draft · v0.9 · lines 216–225 · PRD-REC-01-chunk-015

> Decide how a failed split should affect every selected invoice.

[5] LedgerFlow-Architecture-v2.md · Current design with proposed changes identified · v1.4 · lines 35–46 · ARCH-REC-01-chunk-006

> The reconciliation service accepts one deposit ID, one invoice ID and a request ID on the confirmation endpoint.

[6] LedgerFlow-Interview-v2.txt · Edited research transcript · v1.1 · lines 43–53 · INT-REC-01-chunk-004

> Juniper Cafe sent CAD 450 on November 18. That's DEP-702. They put both invoice numbers in the email. INV-1052 was CAD 200 for photos and INV-1053 was CAD 250 for the menu. Neither came up when I searched 450. Then I noticed we had a completely different customer, Harbour Dental, with a CAD 450 bill, INV-1060. The amount search found that one.

## Reminder holds

Can we automatically match customer payments and stop chasing customers who have already paid?

Needs clarification

Finding — The heading shows the LedgerFlow checklist result. Qwen suggested “Needs clarification” and prioritized policy.

Draft — FR-06 Pause a reminder during investigation Let a bookkeeper select a specific overdue invoice, give a reason and request a temporary hold. Keep the invoice open and the amount due unchanged. Show the owner which reminders are on hold. Other customers should continue receiving reminders. [2]

Approved — BR-10 A reviewer needs more time Leaving the review screen keeps the deposit and invoices in their current states. An investigation note does not suspend collection activity. The current workflow provides no per-invoice reminder hold. [1]

BR-11 An overdue reminder is due For accounts with reminders enabled, the invoice must still be open and overdue at the final check before sending. If a reviewer settles the invoice before that check, skip it. [6]

Conflict or open question — The workflow has no invoice hold. The proposal leaves authority, expiry and queued reminders open. [1] [2] [3] [4]

Engineering dependency — Current design — The reminder worker has no per-invoice hold field. A reviewer leaving the match screen has no effect on reminder delivery. [5]

FR-06, pause a reminder — Define hold start and expiry, permission, reason and cancellation. Check active holds before dispatch. Team — Notifications and Product. [3]

Customer evidence — No. Think about Pine and Lake. Pine still owed us. The fact someone paid 180 shouldn't stop us chasing everyone else who owes 180. I want to pick the invoice and explain why. The owner should see which ones I've put aside. [7]

Suggested next decision — Q-03 Product Management and Notifications Who may pause a reminder, how long may it stay paused and what happens if a reminder is already queued? Decide whether the owner must approve a hold. [4]

[1] LedgerFlow-Business-Rules-v2.pdf · Approved · v2.2 · lines 108–119 · POL-REC-01-chunk-008

> BR-10 A reviewer needs more time Leaving the review screen keeps the deposit and invoices in their current states. An investigation note does not suspend collection activity. The current workflow provides no per-invoice reminder hold.

[2] LedgerFlow-PRD-v2.pdf · Draft · v0.9 · lines 112–122 · PRD-REC-01-chunk-008

> FR-06 Pause a reminder during investigation Let a bookkeeper select a specific overdue invoice, give a reason and request a temporary hold. Keep the invoice open and the amount due unchanged. Show the owner which reminders are on hold. Other customers should continue receiving reminders.

[3] LedgerFlow-Architecture-v2.md · Current design with proposed changes identified · v1.4 · lines 77–79 · ARCH-REC-01-chunk-013

> | FR-06, pause a reminder | Final invoice-state check | Define hold start and expiry, permission, reason and cancellation. Check active holds before dispatch. | Notifications and Product |

[4] LedgerFlow-PRD-v2.pdf · Draft · v0.9 · lines 216–225 · PRD-REC-01-chunk-015

> Q-03 Product Management and Notifications Who may pause a reminder, how long may it stay paused and what happens if a reminder is already queued? Decide whether the owner must approve a hold.

[5] LedgerFlow-Architecture-v2.md · Current design with proposed changes identified · v1.4 · lines 69–71 · ARCH-REC-01-chunk-011

> The reminder worker has no per-invoice hold field. A reviewer leaving the match screen has no effect on reminder delivery.

[6] LedgerFlow-Business-Rules-v2.pdf · Approved · v2.2 · lines 108–119 · POL-REC-01-chunk-008

> BR-11 An overdue reminder is due For accounts with reminders enabled, the invoice must still be open and overdue at the final check before sending. If a reviewer settles the invoice before that check, skip it.

[7] LedgerFlow-Interview-v2.txt · Edited research transcript · v1.1 · lines 55–68 · INT-REC-01-chunk-005

> No. Think about Pine and Lake. Pine still owed us. The fact someone paid 180 shouldn't stop us chasing everyone else who owes 180. I want to pick the invoice and explain why. The owner should see which ones I've put aside.
