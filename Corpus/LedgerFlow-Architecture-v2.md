# LedgerFlow payment matching and reminders

| Document ID | Owner | Version | Reviewed | Status | Data |
| --- | --- | --- | --- | --- | --- |
| ARCH-REC-01 | Engineering | 1.4 | 2026-12-04 | Current design with proposed changes identified | Synthetic |

The examples use the fictional Canadian workspace Cedar Studio (ORG-68). Sections ARCH-01 through ARCH-06 describe the running system. ARCH-07 and ARCH-08 describe proposed changes and checks. Product Management maintains the approved rules in POL-REC-01. PRD-REC-01 is a draft.

## ARCH-01. Where the payment information comes from

The connector polls each linked account every 30 minutes. The bank feed lists the last successful sync time. Refreshing the page reads the local copy. A payment that has already left a customer's bank can still be absent from that copy.

The connector identifies a row by workspace, bank account and provider transaction ID. Repeated delivery updates that row. If the bank sends a posted item with a new ID and an explicit reference to the pending item, the connector marks the pending item as superseded. Without a reference it keeps both rows. A pending row cannot enter matching.

| Source | Fields available | Limitation |
| --- | --- | --- |
| Bank feed | Deposit ID, amount in cents, currency, provider status, posted date, optional payer and memo | The payer can be blank. The description may say only TRANSFER. |
| Invoice service | Invoice ID, customer ID, display name, issue date, due date, remaining balance, currency, state | Customer name identifies the party billed. It cannot establish who sent a deposit. |
| Studio email | Payment notices and invoice references | LedgerFlow has no mailbox connection. The reviewer reads this evidence separately. |

## ARCH-02. How the current lookup works

A reviewer opens a posted deposit and enters the amount in the invoice search. The web client asks the invoice service for open invoices in the active workspace with the same outstanding balance and currency. The service returns all results across its pages. The current screen shows invoice numbers and amounts. Reviewers open invoice details individually to see names and dates.

For DEP-701 the request uses 18000 cents and CAD. The service returns INV-1041 and INV-1048. Both are valid candidates. Neither receives a confidence score. The date fields are for display. The service does not apply an age cutoff.

The client must finish loading the list before it can report the candidate count. A failed request means the count is unknown. An empty successful response means zero eligible invoices.

## ARCH-03. Why a single result can be wrong

DEP-702 holds 45000 cents. An exact lookup returns Harbour Dental's INV-1060, also 45000 cents. Juniper Cafe's invoices, INV-1052 and INV-1053, hold 20000 and 25000 cents respectively. Neither invoice matches the full deposit by itself.

The service does not try combinations or read the remittance email. It cannot discover from those amounts alone that Juniper paid both invoices together. A reviewer can leave DEP-702 open. The current screen cannot record the two allocations.

## ARCH-04. Who can change an invoice

The reconciliation service accepts one deposit ID, one invoice ID and a request ID on the confirmation endpoint. A signed-in reviewer must have reconciliation permission for that workspace. A background job, a bank connector and a view-only user cannot confirm a match.

Example request after checking the payment email for DEP-701

```http
POST /reconciliations/confirm
Content-Type: application/json

{"deposit_id":"DEP-701","invoice_id":"INV-1048","request_id":"REQ-701-A"}
```

The service obtains the workspace and reviewer identity from the session. It checks for a previous successful request with that ID and the same input. For a new request it locks and rechecks both records, writes the link, settles the invoice, marks the deposit reconciled and saves the audit event in one transaction. An audit failure rolls back all changes.

One active link per deposit is enforced by the data model. A second call on DEP-702 cannot allocate a remaining balance. Two sequential confirmation requests cannot implement a split. The first amount would also fail the full-balance check.

## ARCH-05. Failed and repeated actions

| Trigger | Current response | Recovery |
| --- | --- | --- |
| The reviewer sends the same successful request again | HTTP 200 and the original receipt | Show the same reconciliation ID. There is one audit event. |
| A different request targets a deposit or invoice another reviewer settled | HTTP 409, state changed | Reload the deposit and invoice. Keep any existing reconciliation intact. |
| The invoice balance differs from the deposit | HTTP 422, amount mismatch | Leave the deposit open. Do not post a partial payment. |
| The session has view-only access | HTTP 403 | An authorized reviewer must confirm. |
| The audit store is unavailable | HTTP 503 and rollback | Refresh both records before trying again. |
| The browser times out after submitting | The browser cannot tell whether the write committed | Retry with the same request ID and unchanged input. A successful write returns the existing receipt. |

A stale browser tab cannot use a previously open invoice as evidence that it remains open. The client currently displays a generic error on HTTP 409. The more specific message in PRD-REC-01 is a proposed change.

## ARCH-06. Why reminders still go out

At 09:00 in the workspace time zone, the reminder worker selects overdue open invoices with reminders enabled. It checks invoice state again just before sending. It cannot see reviewer notes, deposits under investigation or payment emails. A completed reconciliation removes the paid invoice from eligibility at that check. An email already sent cannot be recalled.

The reminder worker has no per-invoice hold field. A reviewer leaving the match screen has no effect on reminder delivery. The case in INT-REC-01 at 04:06 is consistent with this design. The interview alone cannot establish the worker's exact run time.

## ARCH-07. Dependencies for proposed changes

| Draft request | Existing capability to reuse | Work still required | Responsible team |
| --- | --- | --- | --- |
| FR-01 and FR-02, find and compare | Amount lookup and customer fields | Prefill the query, load all pages, present names and dates side by side, distinguish unknown from zero | Web and Invoicing |
| FR-03, unattended reconciliation | Existing confirmation checks | Obtain a policy decision and define a permitted actor, authorization, audit identity and recovery process | Product, Identity and Reconciliation |
| FR-04, confirmation feedback | Receipt and HTTP 409 response | Refresh the queue and explain stale selections to reviewers | Web |
| FR-05, split payments | Workspace-scoped open invoices | Define allocation records, balance constraints, all-or-nothing writes, reversals and an audit trail | Invoicing and Reconciliation |
| FR-06, pause a reminder | Final invoice-state check | Define hold start and expiry, permission, reason and cancellation. Check active holds before dispatch. | Notifications and Product |

## ARCH-08. Proposed verification before a pilot

1. Replay a posted event twice with the same provider key. Verify the feed has one deposit and that opening the comparison view produces no write.
2. Force the second page of candidates to fail. Verify that the UI reports an incomplete search and never treats the first result as unique.
3. Open one invoice in two sessions. Confirm in the first, then submit in the second with a different request ID. Verify one receipt, one successful audit event and one state-change notice.
4. In a test workspace, confirm a match before the reminder worker's final check. Verify that the settled invoice is skipped and an unrelated overdue invoice still qualifies.
5. Disable the proposed comparison view. Verify the previous manual lookup is available and prior receipts remain accessible. Disabling the view must never reverse a completed match.
