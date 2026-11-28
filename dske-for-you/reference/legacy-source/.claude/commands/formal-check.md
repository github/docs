---
description: "Generate -> check -> repair loop against a formal contract."
---

1. Before writing code, state the contract: preconditions, postconditions,
   invariants. Use Dafny / TLA+ / SMT notation if the project already has a
   verifier; otherwise write them as executable assertions.
2. Propose the implementation.
3. Run the verifier (`dafny verify`, TLC, `z3`, or the project's runtime
   monitor). If it rejects, do not rationalize — feed the exact verifier
   output back into the repair step.
4. Repeat until the verifier accepts. Stop and report if 5 iterations fail.
