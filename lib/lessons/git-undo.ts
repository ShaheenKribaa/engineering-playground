import { gitSimulator, parseGitCommand, reachableCommits, type GitAction, type GitEvent, type GitState } from '@/lib/sim/git'
import type { Lesson } from './types'

export const gitUndoLesson: Lesson<GitState, GitAction, GitEvent> = {
  id: 'git-undo',
  domainId: 'git',
  title: 'Revert & Soft Reset',
  subtitle: 'Two strategies for undoing mistakes — one rewrites history, the other preserves it.',
  minutes: 12,
  level: 'Intermediate',
  simulator: gitSimulator,
  config: undefined,
  legend: [
    { label: 'commit', tone: 'green' },
    { label: 'inverse / reverted', tone: 'orange' },
    { label: 'branch pointer', tone: 'lavender' },
    { label: 'HEAD', tone: 'yellow' },
  ],
  learn: [
    { text: 'git revert creates a new inverse commit instead of erasing history', step: 3 },
    { text: 'Reverting is strictly additive, making it safe for public branches', step: 4 },
    { text: 'git reset --soft rewinds HEAD while keeping changes staged', step: 5 },
    { text: 'Soft reset enables squashing messy WIP commits into one', step: 6 },
    { text: 'The golden rule: revert for shared branches, reset for local drafts', step: 7 },
  ],
  metrics: (s) => {
    const reachable = reachableCommits(s)
    return [
      { label: 'Reachable', value: String(reachable.size), icon: 'commit' },
      { label: 'Dangling', value: String(s.order.length - reachable.size), icon: 'activity' },
      { label: 'HEAD', value: s.currentBranch ?? '—', icon: 'head', highlight: true },
      { label: 'Branches', value: String(Object.keys(s.branches).length), icon: 'branch' },
    ]
  },
  parse: parseGitCommand,
  sandboxHints: [
    'git revert main',
    'git reset --soft HEAD~1',
    'git reset --hard HEAD~1',
    'git commit -m "Squashed feature"',
    'git log',
  ],
  steps: [
    {
      label: 'Setup',
      title: 'A bug lands on main',
      tag: 'CONCEPT',
      body: [
        'You are maintaining an online storefront. Three commits exist on `main`: the initial release, a cart update, and a recent commit that accidentally broke checkout.',
        'Because other developers have already pulled `main`, you cannot simply erase the bad commit without causing conflicts for everyone on your team.',
      ],
      keyIdea: 'Once a commit is pushed to a shared branch, erasing it with reset causes divergence for everyone.',
      changes: [
        { kind: 'add', text: '3 commits on main' },
        { kind: 'add', text: 'checkout.ts: broken logic' },
      ],
      actions: [
        { cmd: 'git init', action: { type: 'init' } },
        { cmd: 'git commit -m "Initial store"', action: { type: 'commit', message: 'Initial store' } },
        {
          cmd: 'git commit -m "Add cart system" cart.ts="items = []"',
          action: { type: 'commit', message: 'Add cart system', changes: { 'cart.ts': 'items = []' } },
        },
        {
          cmd: 'git commit -m "Accidental broken checkout" checkout.ts="throw Error()"',
          action: { type: 'commit', message: 'Accidental broken checkout', changes: { 'checkout.ts': 'throw Error()' } },
        },
      ],
    },
    {
      label: 'The Dilemma',
      title: 'Reset vs. Revert',
      tag: 'CONCEPT',
      body: [
        '`git reset --hard HEAD~1` would rewind the branch pointer backward. That works fine on a private branch, but on a shared branch it orphans commits that teammates may have based work on.',
        'Instead, **git revert** is an **additive undo**: it creates a brand-new commit whose changes are the exact inverse of the bad commit.',
      ],
      keyIdea: 'Reset rewinds the clock; revert moves the clock forward with an inverse change.',
      actions: [{ cmd: 'git log', action: { type: 'log' } }],
    },
    {
      label: 'Revert',
      title: 'Execute git revert',
      tag: 'TECHNIQUE',
      body: [
        'Run `git revert main` (or provide the commit hash). Git analyzes the commit changes and generates a new commit with the inverse modifications.',
        'Notice how the graph advanced: a new commit titled `Revert "Accidental broken checkout"` was appended to `main`.',
      ],
      keyIdea: 'git revert is 100% safe for public branches because it never deletes or rewrites existing commits.',
      changes: [
        { kind: 'add', text: 'New revert commit created' },
        { kind: 'mod', text: 'main advanced forward' },
      ],
      actions: [{ cmd: 'git revert main', action: { type: 'revert', target: 'main' } }],
    },
    {
      label: 'Inspect',
      title: 'History is preserved',
      tag: 'CONCEPT',
      body: [
        'Run `git log` to inspect the chain of commits. The bad commit is still in history, followed by the revert commit.',
        'This provides full auditability: anyone inspecting the Git log can see when the bug was introduced, why it was undone, and who authorized the rollback.',
      ],
      keyIdea: 'In production systems, an immutable audit trail is safer than rewritten history.',
      actions: [{ cmd: 'git log', action: { type: 'log' } }],
    },
    {
      label: 'Soft Reset',
      title: 'Rewind without losing work',
      tag: 'TECHNIQUE',
      body: [
        'Now let us look at private feature branches. Suppose you switch to a new branch `feature-auth` and make two quick WIP commits.',
        'Before creating a pull request, you want to squash them into one clean commit. `git reset --soft HEAD~1` moves the branch pointer backward by 1 commit, but **leaves all file changes staged in the index**.',
      ],
      keyIdea: 'git reset --soft undoes the commit object, but preserves all file changes staged and ready to commit.',
      changes: [
        { kind: 'add', text: 'feature-auth branch' },
        { kind: 'add', text: 'WIP auth step 1 & 2' },
        { kind: 'mod', text: 'Soft reset rewound HEAD~1' },
      ],
      actions: [
        { cmd: 'git switch -c feature-auth', action: { type: 'switch', name: 'feature-auth', create: true } },
        {
          cmd: 'git commit -m "WIP auth token generation" token.ts="sign()"',
          action: { type: 'commit', message: 'WIP auth token generation', changes: { 'token.ts': 'sign()' } },
        },
        {
          cmd: 'git commit -m "WIP login validation" auth.ts="validate()"',
          action: { type: 'commit', message: 'WIP login validation', changes: { 'auth.ts': 'validate()' } },
        },
        { cmd: 'git reset --soft HEAD~1', action: { type: 'reset', target: 'HEAD~1', mode: 'soft' } },
      ],
    },
    {
      label: 'Squash',
      title: 'Commit the squashed result',
      tag: 'TECHNIQUE',
      body: [
        'Because the changes from the undone commit remained staged, running `git commit -m "Implement user authentication"` bundles everything into a single cohesive commit.',
        'Notice in the metrics: the old WIP commit became dangling, while the new clean commit sits cleanly at the tip of `feature-auth`.',
      ],
      keyIdea: 'Soft reset + commit is the simplest way to squash and tidy up messy local commits.',
      changes: [
        { kind: 'add', text: 'Clean squashed commit' },
        { kind: 'mod', text: 'Old WIP commit becomes dangling' },
      ],
      actions: [
        {
          cmd: 'git commit -m "Implement user authentication" auth.ts="complete"',
          action: { type: 'commit', message: 'Implement user authentication', changes: { 'auth.ts': 'complete' } },
        },
      ],
    },
    {
      label: 'Decision',
      title: 'When to use which command',
      tag: 'PITFALL',
      body: [
        'Remember this simple rule of thumb for undoing changes in Git:',
        '• **git revert**: Use on **shared / public branches** (e.g. `main`, `staging`). Never breaks teammates.',
        '• **git reset --soft**: Use on **local unpublished branches** to squash or rework commits before opening a PR.',
        '• **git reset --hard**: Use only when you want to **permanently throw away** bad unpushed experimental work.',
      ],
      keyIdea: 'Shared branch? Use revert. Local draft? Use reset.',
      actions: [{ cmd: 'git log', action: { type: 'log' } }],
    },
    {
      label: 'Practice',
      title: 'Try it in the sandbox',
      tag: 'PRACTICE',
      body: [
        'Test both undo mechanisms in the terminal below! Make commits, use `git revert` to append an inverse commit, and try `git reset --soft HEAD~1` to rewrite your local history.',
        'Check the Dangling and Reachable metrics chips above to see how Git manages commit lifecycle.',
      ],
      keyIdea: 'Observe how reset creates dangling commits while revert keeps every commit reachable.',
      actions: [],
      sandbox: true,
    },
    {
      label: 'Recap',
      title: 'Key takeaways',
      tag: 'RECAP',
      body: [
        '`git revert` is non-destructive and records an explicit inverse commit — the standard for production rollbacks.',
        '`git reset --soft` rewinds branch pointers while keeping your work staged in memory, perfect for local squashing.',
        '`git reset --hard` rewinds pointers and discards modifications.',
      ],
      keyIdea: 'You now master every undo tool in the Git arsenal: revert, soft reset, and hard reset.',
      actions: [],
    },
  ],
}
