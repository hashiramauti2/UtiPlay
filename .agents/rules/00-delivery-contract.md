---
trigger: always_on
---

# UtiPlay Delivery Contract

Apply this rule to every task in this repository.

## Start from evidence

1. Read `README.md`, the relevant PRD, and the latest checkpoint before editing.
2. Run `git status --short --branch` and inspect the relevant diff. Never assume a branch, commit, or clean worktree from an older handoff.
3. Treat pre-existing modifications as user-owned. Do not edit, stage, discard, format, or include them unless the user explicitly places them in scope.
4. For Pick A Side, `src/styles/app.css` is a pre-existing user change and is out of scope unless the user explicitly says otherwise.
5. Inspect existing architecture and tests before proposing new abstractions. Preserve working Duel Rasi and launcher behavior.

## Work phase by phase

1. Use the PRD as the product contract and the checkpoint as the evidence ledger.
2. Work only on the active phase. Do not silently skip an acceptance gate.
3. Before implementation, state the active phase, intended files, and validation plan briefly.
4. At the end of a phase, update or create its checkpoint with implemented scope, exact commands/results, open acceptance items, and honest claim limits.
5. If browser, camera, device, network, or production validation was not actually performed in a trusted environment, say it is open. A build is not visual or device proof.

## Editing and Git safety

- Make the smallest coherent change that satisfies the active phase.
- Do not use destructive Git commands, discard user changes, rewrite history, or delete broad paths.
- Do not stage unrelated files. Review `git diff --check`, `git diff`, and staged diff before committing.
- Commit only when the user requested implementation or a checkpoint and the change is validated. Use a focused message.
- Never push, open a PR, deploy, mutate production data, or change hosting configuration unless the user explicitly asks for that action.
- A local commit is not a push, a push is not deployment, and deployment is not production verification. Report them separately.

## Verification and reporting

- Run checks proportional to the changed surface. For frontend changes, normally run `npm run lint`, `npm run typecheck`, `npm test -- --run`, and `npm run build`.
- Add or update tests for state transitions, cleanup, authorization, or regressions affected by the change.
- Do not fix unrelated baseline failures as part of this feature. Record them with evidence and keep scope focused.
- Lead the final report with the outcome, then list validation, remaining risks, Git state, and the next concrete phase.
- Never claim a test passed without the actual command result from the current work.

## Decision policy

- Continue autonomously when the decision is reversible and already covered by the PRD.
- Stop and ask only when a missing choice would materially change product behavior, privacy, security, data ownership, or deployment.
- Do not invent credentials, endpoints, schemas, production state, or acceptance evidence.
