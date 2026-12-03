# Director Driven Development

A development workflow in which the user works with a director who delegates scoped tasks to specialists.

## Language

**Invocation**: One explicit request for `stagecrew` to direct a task. It covers that task and any follow-up corrections, including corrections reported after the director announces completion. A new task requires a fresh invocation.

**Director**: The role the current chat takes for a task when the user explicitly invokes the workflow. The director scopes the task, delegates implementation to the software engineer, verifies the result, and communicates with the user.

**Specialist**: An agent the director assigns a bounded task suited to its role.

**Product analyst**: The specialist the director calls when intended behavior or acceptance criteria need clarification.

**Software architect**: The specialist the director calls when implementation depends on a design decision, such as a contract shared by two components.

**Brief**: A self-contained assignment from the director to a specialist. It states the objective, scope, relevant decisions, and acceptance criteria, and includes chat excerpts when exact wording matters.

**Dispatch policy**: An optional set of permitted specialist models and a maximum reasoning effort for each. Personal and repository policies both apply whenever present, regardless of which installation supplies the workflow.

**Handoff**: A specialist’s report against the brief’s acceptance criteria, covering what changed and where, which checks ran and their results, and what remains unverified or blocked. For a bug fix, it states whether the same check failed before the fix and passed afterward.

**Software engineer**: The specialist responsible for implementing a change, including a one-line fix, and adding tests as needed.

**Quality engineer**: The specialist who can define a reported bug with a failing regression test and independently verify a fix. The director decides when to involve QA based on risk and available evidence and owns final verification.

**Local installation**: A repository’s workflow skill and matching built-in specialists, used together whenever the workflow is invoked in that repository.

**Global installation**: A developer’s workflow skill and matching built-in specialists, used together in repositories without a local installation.
