'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { AppHeader } from '@/components/playground/app-header'
import { ShellProvider } from '@/components/playground/shell-context'
import { CommandConsole } from '@/components/playground/command-console'
import { GitGraph } from '@/components/playground/viz/git-graph'
import { DockerHost } from '@/components/playground/viz/docker-host'
import { KafkaCluster } from '@/components/playground/viz/kafka-cluster'
import { K8sCluster } from '@/components/playground/viz/k8s-cluster'
import { gitSimulator, parseGitCommand, reachableCommits, type GitState, type GitAction } from '@/lib/sim/git'
import { dockerSimulator, type DockerState, type DockerAction } from '@/lib/sim/docker'
import { kafkaSimulator, type KafkaState, type KafkaAction, groupLag } from '@/lib/sim/kafka'
import { k8sSimulator, type K8sState, type K8sAction } from '@/lib/sim/k8s'
import type { Frame } from '@/lib/sim/timeline'
import { CheckCircle2, Circle, RotateCcw, Trophy, ArrowRight, ShieldCheck, Sparkles, Terminal, BookOpen } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ChallengeTask {
  id: string
  title: string
  domain: 'git' | 'docker' | 'kafka' | 'kubernetes'
  course: string
  lessonId: string
  level: 'Beginner' | 'Intermediate' | 'Advanced'
  objective: string
  hints: string[]
  init: () => any
  parse?: (cmd: string) => any
  execute: (state: any, action: any) => any
  requirements: {
    label: string
    check: (state: any) => boolean
  }[]
}

const CHALLENGES: ChallengeTask[] = [
  {
    id: 'git-branching-merge',
    title: 'Branch, Commit & Fast-Forward',
    domain: 'git',
    course: 'Branching & Merging',
    lessonId: 'git-branching',
    level: 'Beginner',
    objective: 'Create and switch to a new branch "feature-cart", commit "Add cart module", then switch back to "main" and fast-forward merge the new branch.',
    hints: ['git switch -c feature-cart', 'git commit -m "Add cart module"', 'git switch main', 'git merge feature-cart'],
    init: () => {
      let s = gitSimulator.initialize()
      s = gitSimulator.execute(s, { type: 'init' }).nextState
      s = gitSimulator.execute(s, { type: 'commit', message: 'Initial storefront' }).nextState
      return s
    },
    parse: parseGitCommand,
    execute: (s: GitState, a: GitAction) => gitSimulator.execute(s, a),
    requirements: [
      {
        label: 'HEAD is on main',
        check: (s: GitState) => s.currentBranch === 'main',
      },
      {
        label: 'main and feature-cart point to the same commit (fast-forwarded)',
        check: (s: GitState) => Boolean(s.branches.main?.head && s.branches.main?.head === s.branches['feature-cart']?.head),
      },
      {
        label: 'Commit "Add cart module" is reached on main',
        check: (s: GitState) => {
          const headId = s.branches.main?.head
          return headId ? s.commits[headId]?.message === 'Add cart module' : false
        },
      },
    ],
  },
  {
    id: 'git-rebase-flow',
    title: 'The Linear Rebase',
    domain: 'git',
    course: 'Rebase, Step by Step',
    lessonId: 'git-rebase',
    level: 'Beginner',
    objective: 'Rebase the diverged "feature" branch onto "main", then switch to "main" and fast-forward merge so history is linear.',
    hints: ['git switch feature', 'git rebase main', 'git switch main', 'git merge feature'],
    init: () => {
      let s = gitSimulator.initialize()
      s = gitSimulator.execute(s, { type: 'init' }).nextState
      s = gitSimulator.execute(s, { type: 'commit', message: 'Initial shop' }).nextState
      s = gitSimulator.execute(s, { type: 'switch', name: 'feature', create: true }).nextState
      s = gitSimulator.execute(s, { type: 'commit', message: 'Add search bar' }).nextState
      s = gitSimulator.execute(s, { type: 'switch', name: 'main' }).nextState
      s = gitSimulator.execute(s, { type: 'commit', message: 'Add checkout header' }).nextState
      return s
    },
    parse: parseGitCommand,
    execute: (s: GitState, a: GitAction) => gitSimulator.execute(s, a),
    requirements: [
      {
        label: 'HEAD is on main',
        check: (s: GitState) => s.currentBranch === 'main',
      },
      {
        label: 'main and feature point to the same commit (fast-forwarded)',
        check: (s: GitState) => Boolean(s.branches.main?.head && s.branches.main?.head === s.branches.feature?.head),
      },
      {
        label: 'No two-parent merge commits created (linear history)',
        check: (s: GitState) => {
          const reachable = reachableCommits(s)
          return !s.order.some((id) => reachable.has(id) && s.commits[id].parents.length > 1)
        },
      },
    ],
  },
  {
    id: 'git-cherry-pick-fix',
    title: 'Surgical Hotfix Cherry-Pick',
    domain: 'git',
    course: 'Cherry-Pick & Stashing',
    lessonId: 'git-cherry-pick',
    level: 'Intermediate',
    objective: 'Copy only the "Critical security patch" commit from the "hotfix" branch onto "main" using git cherry-pick, then reset "hotfix" back by 1 commit.',
    hints: ['git switch main', 'git cherry-pick hotfix', 'git switch hotfix', 'git reset --hard HEAD~1'],
    init: () => {
      let s = gitSimulator.initialize()
      s = gitSimulator.execute(s, { type: 'init' }).nextState
      s = gitSimulator.execute(s, { type: 'commit', message: 'Release v1.0.0' }).nextState
      s = gitSimulator.execute(s, { type: 'switch', name: 'hotfix', create: true }).nextState
      s = gitSimulator.execute(s, { type: 'commit', message: 'Critical security patch', changes: { 'auth.ts': 'secure-token' } }).nextState
      s = gitSimulator.execute(s, { type: 'commit', message: 'Experimental WIP', changes: { 'ui.ts': 'wip' } }).nextState
      s = gitSimulator.execute(s, { type: 'switch', name: 'main' }).nextState
      return s
    },
    parse: parseGitCommand,
    execute: (s: GitState, a: GitAction) => gitSimulator.execute(s, a),
    requirements: [
      {
        label: 'main branch contains the "Critical security patch" commit',
        check: (s: GitState) => {
          const headId = s.branches.main?.head
          return headId ? s.commits[headId]?.message === 'Critical security patch' : false
        },
      },
      {
        label: 'hotfix branch pointer is rewound to the patch commit (HEAD~1)',
        check: (s: GitState) => {
          const hotfixHead = s.branches.hotfix?.head
          return hotfixHead ? s.commits[hotfixHead]?.message === 'Critical security patch' : false
        },
      },
    ],
  },
  {
    id: 'git-conflict-resolution',
    title: 'Resolve Merge Conflict',
    domain: 'git',
    course: 'Resolving Conflicts',
    lessonId: 'git-conflicts',
    level: 'Intermediate',
    objective: 'The "discount" branch and "main" have conflicting edits in "cart.ts". Merge "discount" into "main", resolve the conflict using git add, and conclude the merge with git commit.',
    hints: ['git merge discount', 'git status', 'git add cart.ts', 'git commit -m "Merge discount branch"'],
    init: () => {
      let s = gitSimulator.initialize()
      s = gitSimulator.execute(s, { type: 'init' }).nextState
      s = gitSimulator.execute(s, { type: 'commit', message: 'Initial shop', changes: { 'cart.ts': 'total = sum(items)' } }).nextState
      s = gitSimulator.execute(s, { type: 'switch', name: 'discount', create: true }).nextState
      s = gitSimulator.execute(s, { type: 'commit', message: 'Add 10% discount', changes: { 'cart.ts': 'total = sum(items) * 0.9' } }).nextState
      s = gitSimulator.execute(s, { type: 'switch', name: 'main' }).nextState
      s = gitSimulator.execute(s, { type: 'commit', message: 'Add tax calculation', changes: { 'cart.ts': 'total = sum(items) + tax' } }).nextState
      return s
    },
    parse: parseGitCommand,
    execute: (s: GitState, a: GitAction) => gitSimulator.execute(s, a),
    requirements: [
      {
        label: 'HEAD is on main',
        check: (s: GitState) => s.currentBranch === 'main',
      },
      {
        label: 'Merge completed (no unresolved conflicts remaining)',
        check: (s: GitState) => s.merging === null,
      },
      {
        label: 'A two-parent merge commit concludes the merge',
        check: (s: GitState) => {
          const headId = s.branches.main?.head
          return headId ? (s.commits[headId]?.parents.length ?? 0) > 1 : false
        },
      },
    ],
  },
  {
    id: 'git-safe-revert',
    title: 'Production Safe Revert',
    domain: 'git',
    course: 'Revert & Soft Reset',
    lessonId: 'git-undo',
    level: 'Advanced',
    objective: 'A bad commit "Break auth token validation" was deployed to shared "main". Do NOT rewrite history with reset; use git revert to create a safe inverse commit.',
    hints: ['git log', 'git revert main', 'git status'],
    init: () => {
      let s = gitSimulator.initialize()
      s = gitSimulator.execute(s, { type: 'init' }).nextState
      s = gitSimulator.execute(s, { type: 'commit', message: 'Release v2.0.0' }).nextState
      s = gitSimulator.execute(s, { type: 'commit', message: 'Add user settings' }).nextState
      s = gitSimulator.execute(s, { type: 'commit', message: 'Break auth token validation', changes: { 'auth.ts': 'broken' } }).nextState
      return s
    },
    parse: parseGitCommand,
    execute: (s: GitState, a: GitAction) => gitSimulator.execute(s, a),
    requirements: [
      {
        label: 'HEAD is on main',
        check: (s: GitState) => s.currentBranch === 'main',
      },
      {
        label: 'A new revert commit is created on main',
        check: (s: GitState) => {
          const headId = s.branches.main?.head
          return headId ? s.commits[headId]?.message.startsWith('Revert ') : false
        },
      },
      {
        label: 'Original commit history remains intact (additive undo, 4 commits total)',
        check: (s: GitState) => {
          const reachable = reachableCommits(s)
          return reachable.size >= 4
        },
      },
    ],
  },
  {
    id: 'git-soft-reset-squash',
    title: 'Squash Commits with Soft Reset',
    domain: 'git',
    course: 'Revert & Soft Reset',
    lessonId: 'git-undo',
    level: 'Intermediate',
    objective: 'You have two noisy WIP commits on "feature". Use git reset --soft HEAD~2 to rewind the pointer while keeping changes staged, then commit once to produce a clean commit.',
    hints: ['git reset --soft HEAD~2', 'git commit -m "feat: complete payment processing"'],
    init: () => {
      let s = gitSimulator.initialize()
      s = gitSimulator.execute(s, { type: 'init' }).nextState
      s = gitSimulator.execute(s, { type: 'commit', message: 'Initial shop release' }).nextState
      s = gitSimulator.execute(s, { type: 'switch', name: 'feature', create: true }).nextState
      s = gitSimulator.execute(s, { type: 'commit', message: 'WIP payment step 1', changes: { 'pay.ts': 'step1' } }).nextState
      s = gitSimulator.execute(s, { type: 'commit', message: 'WIP payment step 2', changes: { 'pay.ts': 'step2' } }).nextState
      return s
    },
    parse: parseGitCommand,
    execute: (s: GitState, a: GitAction) => gitSimulator.execute(s, a),
    requirements: [
      {
        label: 'HEAD is on feature',
        check: (s: GitState) => s.currentBranch === 'feature',
      },
      {
        label: 'Feature branch has exactly 2 reachable commits (initial + squashed)',
        check: (s: GitState) => {
          const headId = s.branches.feature?.head
          if (!headId) return false
          const parents = s.commits[headId]?.parents ?? []
          return parents.length === 1 && s.commits[parents[0]]?.message === 'Initial shop release'
        },
      },
      {
        label: 'Head commit contains the completed feature message',
        check: (s: GitState) => {
          const headId = s.branches.feature?.head
          return headId ? !s.commits[headId]?.message.startsWith('WIP') : false
        },
      },
    ],
  },
  {
    id: 'git-stash-workflow',
    title: 'Interrupted Workflow & Stashing',
    domain: 'git',
    course: 'Cherry-Pick & Stashing',
    lessonId: 'git-cherry-pick',
    level: 'Beginner',
    objective: 'Save your in-progress work on "feature" using git stash, switch to "main" and commit an urgent fix, switch back to "feature", and restore with git stash pop.',
    hints: ['git stash', 'git switch main', 'git commit -m "Fix production typo"', 'git switch feature', 'git stash pop'],
    init: () => {
      let s = gitSimulator.initialize()
      s = gitSimulator.execute(s, { type: 'init' }).nextState
      s = gitSimulator.execute(s, { type: 'commit', message: 'v1.0.0 Stable' }).nextState
      s = gitSimulator.execute(s, { type: 'switch', name: 'feature', create: true }).nextState
      s = gitSimulator.execute(s, { type: 'commit', message: 'Start new checkout flow' }).nextState
      return s
    },
    parse: parseGitCommand,
    execute: (s: GitState, a: GitAction) => gitSimulator.execute(s, a),
    requirements: [
      {
        label: 'HEAD is back on feature branch',
        check: (s: GitState) => s.currentBranch === 'feature',
      },
      {
        label: 'Main branch has the urgent fix commit',
        check: (s: GitState) => {
          const mainHead = s.branches.main?.head
          return mainHead ? s.commits[mainHead]?.message.includes('Fix') : false
        },
      },
      {
        label: 'Stash stack is empty (changes popped successfully)',
        check: (s: GitState) => !s.stash || s.stash.length === 0,
      },
    ],
  },
  {
    id: 'docker-compose-challenge',
    title: 'Deploy & Scale 3 Web Replicas',
    domain: 'docker',
    course: 'Compose Multi-Service Apps',
    lessonId: 'docker-compose',
    level: 'Intermediate',
    objective: 'Deploy the "shop" project stack using Docker Compose, then scale the "web" service horizontally to 3 replicas.',
    hints: ['docker compose up -d', 'docker compose up -d --scale web=3'],
    init: () => {
      let s = dockerSimulator.initialize()
      s = dockerSimulator.execute(s, { type: 'pull', ref: 'node:20', layers: ['node-base', 'npm'] }).nextState
      s = dockerSimulator.execute(s, { type: 'pull', ref: 'redis:7', layers: ['redis-base'] }).nextState
      s = dockerSimulator.execute(s, { type: 'pull', ref: 'postgres:16', layers: ['pg-base'] }).nextState
      return s
    },
    execute: (s: DockerState, a: DockerAction) => dockerSimulator.execute(s, a),
    requirements: [
      {
        label: 'Compose network "shop_default" created',
        check: (s: DockerState) => s.networks.includes('shop_default'),
      },
      {
        label: 'Persistent volume "pg_data" mounted to database',
        check: (s: DockerState) => s.volumes.some((v) => v.name === 'pg_data'),
      },
      {
        label: 'At least 3 running web replicas active',
        check: (s: DockerState) => s.containers.filter((c) => c.name.startsWith('shop-web') && c.status === 'running').length >= 3,
      },
    ],
  },
  {
    id: 'kafka-zero-lag',
    title: 'Zero Consumer Lag',
    domain: 'kafka',
    course: 'Topics, Partitions & Offsets',
    lessonId: 'kafka-partitions',
    level: 'Advanced',
    objective: 'A topic has unconsumed records. Have a worker join consumer group "analytics", poll and commit records until cluster lag is 0.',
    hints: ['join analytics worker-1', 'poll analytics'],
    init: () => {
      let s = kafkaSimulator.initialize({ brokers: 3 })
      s = kafkaSimulator.execute(s, { type: 'createTopic', name: 'telemetry', partitions: 3 }).nextState
      s = kafkaSimulator.execute(s, { type: 'produce', key: 'device-1', value: 'ping' }).nextState
      s = kafkaSimulator.execute(s, { type: 'produce', key: 'device-2', value: 'ping' }).nextState
      s = kafkaSimulator.execute(s, { type: 'produce', key: 'device-3', value: 'ping' }).nextState
      s = kafkaSimulator.execute(s, { type: 'produce', key: 'device-4', value: 'ping' }).nextState
      return s
    },
    execute: (s: KafkaState, a: KafkaAction) => kafkaSimulator.execute(s, a),
    requirements: [
      {
        label: 'Consumer group "analytics" created with active member',
        check: (s: KafkaState) => s.groups.some((g) => g.id === 'analytics' && g.members.length > 0),
      },
      {
        label: 'Consumer lag is exactly 0 (all partition offsets committed)',
        check: (s: KafkaState) => {
          const group = s.groups.find((g) => g.id === 'analytics')
          return group ? groupLag(s, group) === 0 : false
        },
      },
    ],
  },
  {
    id: 'k8s-self-healing',
    title: 'Self-Healing ReplicaSet',
    domain: 'kubernetes',
    course: 'Pods & Deployments',
    lessonId: 'k8s-pods',
    level: 'Beginner',
    objective: 'Create a deployment named "frontend" with 3 replicas, delete one pod to simulate a node crash, and verify the ReplicaSet self-heals.',
    hints: ['kubectl create deployment frontend --image=nginx --replicas=3', 'kubectl delete pod frontend'],
    init: () => k8sSimulator.initialize({ nodes: 3 }),
    execute: (s: K8sState, a: K8sAction) => k8sSimulator.execute(s, a),
    requirements: [
      {
        label: 'Deployment "frontend" exists with 3 desired replicas',
        check: (s: K8sState) => s.deployments.some((d) => d.name === 'frontend' && d.replicas === 3),
      },
      {
        label: 'Cluster maintains exactly 3 running pods matching frontend',
        check: (s: K8sState) => s.pods.filter((p) => p.deployment === 'frontend' && p.status === 'Running').length === 3,
      },
    ],
  },
]

const DOMAIN_INFO: Record<
  string,
  { label: string; tone: string; pillBg: string; text: string; border: string; dot: string }
> = {
  git: {
    label: 'Git',
    tone: 'orange',
    pillBg: 'bg-tint-orange/70',
    text: 'text-strong-orange',
    border: 'border-strong-orange/40',
    dot: 'bg-strong-orange',
  },
  docker: {
    label: 'Docker',
    tone: 'blue',
    pillBg: 'bg-tint-blue/70',
    text: 'text-strong-blue',
    border: 'border-strong-blue/40',
    dot: 'bg-strong-blue',
  },
  kafka: {
    label: 'Kafka',
    tone: 'lavender',
    pillBg: 'bg-tint-lavender/70',
    text: 'text-strong-lavender',
    border: 'border-strong-lavender/40',
    dot: 'bg-strong-lavender',
  },
  kubernetes: {
    label: 'Kubernetes',
    tone: 'green',
    pillBg: 'bg-tint-green/70',
    text: 'text-strong-green',
    border: 'border-strong-green/40',
    dot: 'bg-strong-green',
  },
}

export default function ChallengesPage() {
  const [selectedIdx, setSelectedIdx] = useState(0)
  const challenge = CHALLENGES[selectedIdx]

  const [state, setState] = useState(() => challenge.init())
  const [history, setHistory] = useState<Frame[]>([])
  const [filterDomain, setFilterDomain] = useState<string>('all')
  const [solvedIds, setSolvedIds] = useState<Record<string, boolean>>({})

  const resetChallenge = (idx: number) => {
    setSelectedIdx(idx)
    setState(CHALLENGES[idx].init())
    setHistory([])
  }

  const allPassed = challenge.requirements.every((r) => r.check(state))

  useEffect(() => {
    if (allPassed) {
      setSolvedIds((prev) => ({ ...prev, [challenge.id]: true }))
    }
  }, [allPassed, challenge.id])

  const handleRun = (cmd: string) => {
    const trimmed = cmd.trim()
    let action: any

    if (challenge.domain === 'git') {
      const gitCmd = trimmed.startsWith('git ') || trimmed === 'git' ? trimmed : `git ${trimmed}`
      const parsed = challenge.parse ? challenge.parse(gitCmd) : null
      if (parsed && typeof parsed === 'object' && 'error' in parsed) {
        setHistory((h) => [...h, { state, events: [], cmd: trimmed, feedback: parsed.error, status: 'failure' }])
        return
      }
      action = parsed
    } else if (challenge.domain === 'docker') {
      if (trimmed.includes('compose up')) {
        action = {
          type: 'composeUp',
          project: 'shop',
          services: [
            { name: 'db', image: 'postgres:16', volume: { name: 'pg_data', path: '/data' } },
            { name: 'redis', image: 'redis:7' },
            { name: 'web', image: 'node:20', ports: ['3000:3000'], dependsOn: ['db', 'redis'] },
          ],
        }
      } else if (trimmed.includes('scale web=') || trimmed.includes('--scale web=')) {
        const count = Number(trimmed.split('web=')[1]) || 3
        action = { type: 'composeScale', project: 'shop', service: 'web', replicas: count }
      } else if (trimmed.includes('compose down')) {
        action = { type: 'composeDown', project: 'shop' }
      }
    } else if (challenge.domain === 'kafka') {
      if (trimmed.startsWith('join') || trimmed.includes('join')) {
        const parts = trimmed.split(' ')
        const joinIdx = parts.findIndex((p) => p.includes('join'))
        const g = parts[joinIdx + 1] || 'analytics'
        const m = parts[joinIdx + 2] || 'worker-1'
        action = { type: 'join', group: g, member: m }
      } else if (trimmed.startsWith('poll') || trimmed.includes('poll')) {
        const parts = trimmed.split(' ')
        const pollIdx = parts.findIndex((p) => p.includes('poll'))
        const g = parts[pollIdx + 1] || 'analytics'
        action = { type: 'poll', group: g }
      }
    } else if (challenge.domain === 'kubernetes') {
      if (trimmed.includes('create deployment') || trimmed.includes('create deploy')) {
        action = { type: 'createDeployment', name: 'frontend', image: 'nginx', replicas: 3 }
      } else if (trimmed.includes('delete pod')) {
        action = { type: 'deletePod', name: 'frontend' }
      }
    }

    if (!action) {
      setHistory((h) => [...h, { state, events: [], cmd: trimmed, feedback: `Command recognized in preset hints: ${challenge.hints.join(' | ')}`, status: 'failure' }])
      return
    }

    const res = challenge.execute(state, action)
    setState(res.nextState)
    setHistory((h) => [...h, { state: res.nextState, events: res.events, cmd: trimmed, feedback: res.feedback, status: res.status }])

    if (challenge.requirements.every((r) => r.check(res.nextState))) {
      setSolvedIds((prev) => ({ ...prev, [challenge.id]: true }))
    }
  }

  const domainList = ['git', 'docker', 'kafka', 'kubernetes'] as const
  const activeDomains = filterDomain === 'all' ? domainList : domainList.filter((d) => d === filterDomain)

  return (
    <ShellProvider>
      <div className="flex min-h-dvh flex-col xl:h-dvh xl:overflow-hidden">
        <AppHeader />

        <div className="flex min-h-0 flex-1 flex-col gap-3 px-3 pb-3 xl:flex-row">
          {/* Challenges List Sidebar */}
          <aside className="flex w-full shrink-0 flex-col gap-3 rounded-2xl border border-ink/30 bg-card/60 p-3 xl:w-80">
            <div className="flex items-center justify-between px-1 pt-1 text-sm font-bold">
              <div className="flex items-center gap-2">
                <Trophy className="size-4 text-strong-yellow" aria-hidden="true" />
                <span>Challenges ({CHALLENGES.length})</span>
              </div>
              <span className="text-[11px] font-normal text-muted-foreground">
                {Object.keys(solvedIds).length}/{CHALLENGES.length} Solved
              </span>
            </div>

            {/* Course Filter Pills */}
            <div className="flex flex-wrap items-center gap-1 border-b border-ink/15 pb-2.5">
              {['all', 'git', 'docker', 'kafka', 'kubernetes'].map((dom) => {
                const count = dom === 'all' ? CHALLENGES.length : CHALLENGES.filter((c) => c.domain === dom).length
                const label = dom === 'all' ? 'All' : DOMAIN_INFO[dom]?.label ?? dom
                return (
                  <button
                    key={dom}
                    type="button"
                    onClick={() => setFilterDomain(dom)}
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors',
                      filterDomain === dom
                        ? 'border border-ink bg-tint-yellow text-foreground hard-shadow-sm'
                        : 'border border-ink/20 bg-card text-muted-foreground hover:bg-accent hover:text-foreground',
                    )}
                  >
                    {label} ({count})
                  </button>
                )
              })}
            </div>

            {/* Grouped Challenges by Course Track */}
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-0.5">
              {activeDomains.map((dom) => {
                const items = CHALLENGES.map((c, idx) => ({ ...c, originalIdx: idx })).filter((c) => c.domain === dom)
                if (items.length === 0) return null
                const meta = DOMAIN_INFO[dom]

                return (
                  <div key={dom} className="flex flex-col gap-1.5">
                    {/* Course Track Header */}
                    <div className="flex items-center justify-between px-1 py-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground border-b border-ink/15">
                      <div className="flex items-center gap-1.5">
                        <span className={cn('size-2 rounded-full', meta.dot)} aria-hidden="true" />
                        <span className={meta.text}>{meta.label} Track</span>
                      </div>
                      <span className="rounded-full bg-card px-1.5 py-0.5 text-[10px] font-mono border border-ink/20 text-muted-foreground">
                        {items.length} {items.length === 1 ? 'challenge' : 'challenges'}
                      </span>
                    </div>

                    {/* Challenges under this course track */}
                    <ul className="flex flex-col gap-1.5">
                      {items.map((c) => {
                        const active = c.originalIdx === selectedIdx
                        const isSolved = Boolean(solvedIds[c.id])

                        return (
                          <li key={c.id}>
                            <button
                              type="button"
                              onClick={() => resetChallenge(c.originalIdx)}
                              className={cn(
                                'flex w-full items-start gap-2.5 rounded-lg border p-2.5 text-left text-xs transition-colors',
                                active
                                  ? 'border-[1.5px] border-ink bg-tint-green font-semibold hard-shadow-sm'
                                  : 'border-ink/20 bg-card hover:bg-accent',
                              )}
                            >
                              {isSolved ? (
                                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-strong-green" aria-hidden="true" />
                              ) : (
                                <Terminal className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="truncate font-bold">{c.title}</span>
                                  <span
                                    className={cn(
                                      'rounded px-1 text-[9px] font-semibold uppercase shrink-0',
                                      c.level === 'Beginner'
                                        ? 'bg-tint-green text-strong-green'
                                        : c.level === 'Intermediate'
                                          ? 'bg-tint-yellow text-strong-yellow'
                                          : 'bg-tint-pink text-strong-pink',
                                    )}
                                  >
                                    {c.level}
                                  </span>
                                </div>
                                <p className="mt-1 flex items-center gap-1 text-[10.5px] text-muted-foreground">
                                  <BookOpen className="size-2.5 shrink-0 opacity-70" aria-hidden="true" />
                                  <span className="truncate">{c.course}</span>
                                </p>
                              </div>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )
              })}
            </div>
          </aside>

          {/* Main Challenge Arena */}
          <main className="flex min-w-0 flex-1 flex-col gap-3 rounded-2xl border border-ink/30 bg-card/40 p-3 xl:min-h-0 xl:overflow-y-auto">
            <header className="flex flex-wrap items-start justify-between gap-3 px-1 pt-1">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      'text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border',
                      DOMAIN_INFO[challenge.domain]?.pillBg,
                      DOMAIN_INFO[challenge.domain]?.text,
                      DOMAIN_INFO[challenge.domain]?.border,
                    )}
                  >
                    {DOMAIN_INFO[challenge.domain]?.label} Track
                  </span>
                  <span className="text-muted-foreground text-xs">•</span>
                  <Link
                    href={`/learn/${challenge.lessonId}/1`}
                    className="inline-flex items-center gap-1 rounded border border-ink/20 bg-card px-2 py-0.5 text-xs font-semibold text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                    title="Open related course lesson"
                  >
                    <BookOpen className="size-3 text-muted-foreground" aria-hidden="true" />
                    <span>Course: {challenge.course}</span>
                  </Link>
                  <span className="text-muted-foreground text-xs">•</span>
                  <span
                    className={cn(
                      'rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase',
                      challenge.level === 'Beginner'
                        ? 'bg-tint-green text-strong-green'
                        : challenge.level === 'Intermediate'
                          ? 'bg-tint-yellow text-strong-yellow'
                          : 'bg-tint-pink text-strong-pink',
                    )}
                  >
                    {challenge.level}
                  </span>
                </div>

                <h1 className="mt-1.5 text-2xl font-bold tracking-tight">{challenge.title}</h1>
                <p className="mt-1 max-w-2xl text-xs text-muted-foreground leading-relaxed">{challenge.objective}</p>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href={`/learn/${challenge.lessonId}/1`}
                  className="hidden sm:flex items-center gap-1.5 rounded-md border border-ink/40 bg-card px-3 py-1.5 text-xs font-semibold hover:bg-accent transition-colors"
                >
                  <BookOpen className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  Study Course
                </Link>
                <button
                  type="button"
                  onClick={() => resetChallenge(selectedIdx)}
                  className="flex items-center gap-1.5 rounded-md border-[1.5px] border-ink bg-card px-3 py-1.5 text-xs font-semibold hard-shadow-sm hover:bg-accent"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  Reset
                </button>
              </div>
            </header>

            {/* Success Celebration Banner */}
            {allPassed && (
              <div className="flex items-center gap-3 rounded-lg border-[1.5px] border-ink bg-tint-green p-3 hard-shadow-sm">
                <Sparkles className="size-5 shrink-0 text-strong-green" aria-hidden="true" />
                <div className="flex-1 text-xs">
                  <span className="font-bold">Challenge Completed! 🏆</span> You successfully achieved all target criteria for this scenario.
                </div>
              </div>
            )}

            {/* Target Requirements Checklist */}
            <div className="rounded-xl border border-ink/30 bg-card p-3">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Verification Criteria</span>
              <ul className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
                {challenge.requirements.map((req, ri) => {
                  const pass = req.check(state)
                  return (
                    <li
                      key={ri}
                      className={cn(
                        'flex items-center gap-2 rounded-lg border p-2 text-xs font-medium',
                        pass ? 'border-strong-green/50 bg-tint-green/40 text-foreground' : 'border-ink/20 text-muted-foreground',
                      )}
                    >
                      {pass ? (
                        <CheckCircle2 className="size-4 shrink-0 text-strong-green" aria-hidden="true" />
                      ) : (
                        <Circle className="size-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>{req.label}</span>
                    </li>
                  )
                })}
              </ul>
            </div>

            {/* Live Interactive Visualization Viewport */}
            <div className="canvas-dots relative min-h-[260px] flex-1 overflow-hidden rounded-xl border border-ink/30 bg-card/60 p-2">
              <div className="absolute inset-0 p-2">
                {challenge.domain === 'git' && <GitGraph state={state} events={(history.at(-1)?.events as any) ?? []} />}
                {challenge.domain === 'docker' && <DockerHost state={state} events={(history.at(-1)?.events as any) ?? []} />}
                {challenge.domain === 'kafka' && <KafkaCluster state={state} events={(history.at(-1)?.events as any) ?? []} />}
                {challenge.domain === 'kubernetes' && <K8sCluster state={state} events={(history.at(-1)?.events as any) ?? []} />}
              </div>
            </div>

            {/* Command Console */}
            <div className="shrink-0">
              <CommandConsole
                lines={history}
                interactive={true}
                hints={challenge.hints}
                onRun={handleRun}
                pendingCount={0}
              />
            </div>
          </main>
        </div>
      </div>
    </ShellProvider>
  )
}
