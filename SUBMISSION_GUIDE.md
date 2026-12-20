# ShipFast Part 2 — Ready-to-Submit Template & 90-Second Demo Script

> Copy the sections below into your `.docx` submission template (2–2.5 pages max).

## 1. Participant Details & Project Links

| Field | Your Details |
| --- | --- |
| Participant / Team Name | [Enter your Name or Team Name] |
| Unstop Registered Email | [Enter registered email ID] |
| Live Prototype Link | [Paste Cloudflare Pages `*.pages.dev` URL] |
| Public GitHub Repository | [Paste public GitHub repo URL] |
| 90-Second Demo Video Link | [Paste Unlisted YouTube or public Google Drive link] |

## 2. Your Assumptions (5 Bullet Points)

- **Seat Distribution (500 Total):** The 500 students are evenly allocated across 4 technical workshops (**125 seats each**), with organizer-editable capacity caps enforced atomically when issuing passes.
- **One Active Pass Per Student Per Workshop:** Each student email can hold at most one active pass per workshop to prevent duplicate seat hoarding; students may register for multiple distinct workshops.
- **Pass Format & Security:** Each pass carries a human-readable Pass Code (`PP-26-XXXXXX`) plus a high-entropy QR token generated locally via the browser's Web Crypto CSPRNG (`crypto.getRandomValues`)—requiring zero external/paid QR APIs.
- **Multi-Door Operations & Roles:** Doors run independently across 4 assigned gates (`Gate A`–`Gate D`). Admins can revoke passes, edit capacities, and resolve multi-gate conflicts; desk volunteers issue/scan passes.
- **Zero-Cost Budget & Offline Reality:** Entire system runs on a strict **\$0/month** budget (Cloudflare Pages Free + Supabase Free + IndexedDB + Service Worker), with manual JSON/CSV exports mitigating Free-tier backup limits.

## 3. How Your System Works (Simple Workflow)

1. **Issue & Store:** Organizers issue passes individually or via bulk CSV import (PapaParse). Each pass gets a CSPRNG QR token and is persisted locally in IndexedDB (and synced to Supabase Free PostgreSQL with Row Level Security when configured). QR codes render client-side with PNG download and print support.
2. **Verify at Gate:** Volunteers scan QR codes using the live camera (`@zxing/browser`) or enter a Pass Code / Roll No manually. The atomic `check_in_pass` check locks/verifies the record, blocks duplicates/revoked/wrong-workshop passes, and logs every attempt with a unique `idempotency_key`.
3. **Offline Continuity & Reconciliation:** When hall Wi-Fi drops, PassPoint writes the check-in durably to the IndexedDB offline queue *before* displaying an amber **PROVISIONAL** banner. Upon reconnection (or manual **Sync Now**), queued items replay idempotently; concurrent cross-gate scans are flagged in the **Conflict Center** for admin resolution.

## 4. Edge Cases & Failure Handling

| Failure Scenario | How PassPoint Prevents or Handles It |
| --- | --- |
| **1. Duplicate Pass Entry (Using the same pass twice)** | Both the local IndexedDB check and Supabase PostgreSQL `FOR UPDATE` atomic RPC reject any already-checked-in pass with a high-contrast **RED `DUPLICATE BLOCKED`** banner displaying the exact previous gate, volunteer, and timestamp. |
| **2. Hall Wi-Fi Drops for 5 Mins (Offline check-in & sync)** | PassPoint detects network loss (plus includes a **Simulate Offline** toggle) and persists every check-in into IndexedDB with an idempotency key *before* showing amber **PROVISIONAL** acceptance. Local duplicates are still blocked while offline. On reconnect (startup, `online` event, Background Sync where supported, or manual button), records reconcile cleanly and flag any multi-gate conflicts. |
| **3. Workshop Full / Invalid ID / Revoked Pass / Wrong Door** | Pass issuance enforces live seat caps (125/workshop) and prevents duplicate email registrations per workshop. At the gate, unknown IDs show `INVALID`, admin-revoked passes show `REVOKED`, and door-restricted mode catches `WRONG WORKSHOP` passes before entry. |

## 5. Scale & Trade-Off Reflection (3–4 Sentences)

If all 500 students arrived in the exact same minute across multiple gates, the first bottlenecks would be single-row PostgreSQL lock contention during simultaneous scans, camera autofocus latency on low-light phones, and Realtime broadcast fan-out if every desk subscribed to full log streams. In our current prototype, we mitigated Realtime overhead by restricting subscriptions to `passes` and `conflicts` with conservative rate throttling, while keeping check-in lookups indexed on `qr_token` and `pass_code`. For v2 at multi-thousand-student scale, we would shard gate validation onto an edge-cached read replica with pre-synced signed pass bundles (Ed25519 JWT QR tokens verifiable offline without server round-trips), batch offline sync uploads into chunked RPC calls, and add dedicated USB 2D barcode scanner keyboard-wedge support for sub-200ms throughput per student.

---

## Mandatory 90-Second Demo Video Script

1. **0:00 – 0:30 | Normal Flow:** Open **Passes & QR**, generate a new pass (e.g. Riya Verma), show the generated QR modal, click **Scan**, and verify her entry at the Check-In Desk (**GREEN `VERIFIED`**).
2. **0:30 – 1:00 | Stress Test 1 (Duplicate Entry):** Submit that exact same Pass Code a second time. Show the **RED `DUPLICATE BLOCKED`** banner with the previous gate & timestamp.
3. **1:00 – 1:30 | Stress Test 2 (Offline Mode):** Click **Simulate Offline** (or DevTools → Offline), check in an unused student pass (`PP-26-DEMO02`), show the amber **SAVED OFFLINE — PROVISIONAL** banner, open **Offline & Conflicts** to prove it persisted in IndexedDB with an idempotency key, then reconnect to show automatic sync.
