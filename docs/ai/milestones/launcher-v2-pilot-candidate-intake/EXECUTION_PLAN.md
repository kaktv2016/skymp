# Launcher V2 P0 Pilot — candidate intake execution

Milestone: launcher-v2-pilot-candidate-intake
Revision: 1

## Strategy

Load the approved revision and preserve the owner WIP. Compare source and authenticated offline evidence on the exact supplied artifact set. Record the candidate identity only after reconciliation.

## Tasks

1. Run Gate A at the clean comparison pin. Validate the explicitly approved paths and compare candidate source to the accepted Restore Preflight and Depot Retention work. Record candidate source and build identities.
2. Verify artifact length and hash, Authenticode identity and timestamp, updater and fresh content envelopes against the approved trust roots, selected profile and candidate window. Record a precise blocker for any item that needs online trust or an additional artifact.
3. Check same-candidate native/client/server provenance, ABI/protocol and profile pairing from supplied evidence. Redact private endpoint and installation identifiers in tracked outputs.
4. Produce the candidate intake receipt and downstream fixture qualification plan. Obtain independent review and checkpoint the disposition.

## Skills

Use `frostveil-context-manager`, `frostveil-native` for pairing and applicable read-only verification guidance from `frostveil-release`.

## Subagent assignments

Main owns scope and receipts. The release and native reviewers can inspect disjoint approved artifact sets. Gate D independently checks candidate binding and whether any claims exceed the evidence.

## Quality gates

- Gate A records approved source, tool and scoped artifact identities.
- Gates B/C check the candidate receipt schema and same-candidate cross-references, manifest coverage, recorded verifier outcomes and redaction. Existing product regression receipts provide historical context.
- Gate D independently checks trust evidence, expiry, exact pairing and the classification of open qualifications.
- Runtime, signed installer execution and owner gates remain separately authorized qualification steps.
