# Launcher V2 W05 — download recovery acceptance

Milestone: launcher-v2-w05-download-recovery
Revision: 1

## Machine criteria

| ID | Required evidence |
|---|---|
| W05-A1 | An authenticated incomplete partial gets one bounded full restart after a 416 with matching signed length. Show exact Range/If-Range and subsequent full request, final size/SHA-256, attempt count and immutable asset identity. Existing valid 206 and full 200 behavior pass. |
| W05-A2 | Missing or wrong 416 length, repeated 416, no available attempt, cancellation after headers and before the zero-prefix checkpoint, malformed full response and interruption between that checkpoint and truncation leave a usable authenticated state or safe refusal. Invalid, substituted and aliased partials refuse safely. Two instances with distinct signed references to the same final payload preserve one writer without taking the caller's installer lease. |
| W05-A3 | Corrupt final cache entry stays byte-for-byte and file-ID identical. The normal repair consumer reports an actionable integrity conflict, with zero transport or promotion for the corrupt signed payload and zero installation writes for that repair attempt. Count release metadata and other verified payload requests separately. Protected and unknown cache entries remain intact. |
| W05-A4 | Bounded prefix hashing, exact installed repair, verified unchanged-file skip, retained recovery records and fixture resource evidence. Report read bound, temporary copies and counted bytes. State any actual candidate volume or peak evidence still needed. |
| W05-A5 | Focused and full exact-source receipts, independent review, WIP and prior worktree preservation, isolated scope, and validated Context Manager checkpoint. |

## Owner checks

Approve the isolated downloader changes. Later verify the actual signed candidate's authorized storage and package measurements and its combined Prepare, Repair, Play and Restore path.

## Definition of Done

The isolated scope demonstrates recoverable signed downloads, safe refusal for protected corruption and bounded resource behavior. Actual candidate volume accounting, signed release and owner testing require their own evidence.

## Rollback

Revert the scoped downloader, optional bounded read helper, tests and workflow commits. Retain receipts and prior recovery data. Generated inputs remain in the disposable fixture scope.
