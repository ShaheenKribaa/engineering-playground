'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import type { Frame } from '@/lib/sim/timeline'
import { cn } from '@/lib/utils'

interface Props {
  lines: Frame[]
  interactive: boolean
  hints?: string[]
  onRun?: (input: string) => void
  pendingCount: number
}

export function CommandConsole({ lines, interactive, hints, onRun, pendingCount }: Props) {
  const [input, setInput] = useState('')
  const [historyIdx, setHistoryIdx] = useState<number | null>(null)
  const draftInput = useRef('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [lines.length])

  // Extract past commands in execution order, ignoring consecutive duplicates
  const commandHistory = lines.reduce<string[]>((acc, l) => {
    const cmd = l.cmd?.trim()
    if (cmd && (acc.length === 0 || acc[acc.length - 1] !== cmd)) {
      acc.push(cmd)
    }
    return acc
  }, [])

  // Reset history navigation index if lines list resets
  useEffect(() => {
    setHistoryIdx(null)
    draftInput.current = ''
  }, [lines])

  const navigateHistory = (direction: 'up' | 'down') => {
    if (commandHistory.length === 0) return

    let nextIdx: number | null = null
    let nextValue = ''

    if (direction === 'up') {
      if (historyIdx === null) {
        draftInput.current = input
        nextIdx = commandHistory.length - 1
      } else if (historyIdx > 0) {
        nextIdx = historyIdx - 1
      } else {
        nextIdx = 0
      }
      nextValue = commandHistory[nextIdx]
    } else {
      // direction === 'down'
      if (historyIdx === null) return
      if (historyIdx < commandHistory.length - 1) {
        nextIdx = historyIdx + 1
        nextValue = commandHistory[nextIdx]
      } else {
        nextIdx = null
        nextValue = draftInput.current
      }
    }

    setHistoryIdx(nextIdx)
    setInput(nextValue)

    // Position cursor at the end of the loaded command
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus()
        inputRef.current.setSelectionRange(nextValue.length, nextValue.length)
      }
    }, 0)
  }

  const submit = (overrideCmd?: string) => {
    const value = (overrideCmd ?? input).trim()
    if (!value || !onRun) return
    onRun(value)
    setInput('')
    setHistoryIdx(null)
    draftInput.current = ''
    inputRef.current?.focus()
  }

  return (
    <div
      onClick={() => inputRef.current?.focus()}
      className="overflow-hidden rounded-lg border-[1.5px] border-ink bg-ink text-[12px] text-background dark:bg-[oklch(0.14_0.01_70)] dark:text-foreground cursor-text"
    >
      <div className="flex items-center gap-1.5 border-b border-background/15 px-3 py-1.5">
        <span className="size-2 rounded-full bg-strong-pink" aria-hidden="true" />
        <span className="size-2 rounded-full bg-strong-yellow" aria-hidden="true" />
        <span className="size-2 rounded-full bg-strong-green" aria-hidden="true" />
        <span className="ml-2 text-[10px] tracking-wider uppercase opacity-60">
          {interactive ? 'sandbox · type or click hints to run' : 'terminal'}
        </span>
      </div>
      <div ref={scrollRef} className="max-h-32 min-h-16 overflow-y-auto px-3 py-2" aria-live="polite">
        {lines.length === 0 && (
          <p className="opacity-50">
            {pendingCount > 0 ? 'Waiting to run commands…' : 'No commands run yet. Type a command below or click a hint to run.'}
          </p>
        )}
        {lines.map((l, i) => (
          <div key={i} className="mb-1">
            <p>
              <span className="text-tint-green">$</span> {l.cmd}
            </p>
            {l.feedback && (
              <p className={cn('pl-3', l.status === 'failure' ? 'text-tint-pink' : 'opacity-65')}>
                {l.status === 'failure' ? '✗ ' : '→ '}
                {l.feedback}
              </p>
            )}
          </div>
        ))}
      </div>
      {interactive && (
        <div className="border-t border-background/15 px-3 py-2">
          {hints && hints.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {Array.from(new Set(hints)).map((h, i) => (
                <button
                  key={`${h}-${i}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setInput(h)
                    submit(h)
                  }}
                  className="rounded border border-background/25 px-1.5 py-0.5 text-[10.5px] opacity-80 hover:opacity-100 hover:bg-background/15 transition-colors cursor-pointer"
                  title={`Click to execute: ${h}`}
                >
                  {h}
                </button>
              ))}
            </div>
          )}
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              submit()
            }}
          >
            <label htmlFor="sandbox-input" className="text-tint-green">
              $<span className="sr-only">Command</span>
            </label>
            <input
              ref={inputRef}
              id="sandbox-input"
              value={input}
              onChange={(e) => {
                setInput(e.target.value)
                setHistoryIdx(null)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) {
                  e.preventDefault()
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault()
                  navigateHistory('up')
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  navigateHistory('down')
                }
              }}
              autoComplete="off"
              spellCheck={false}
              placeholder="type a command and press Enter"
              className="flex-1 bg-transparent outline-none placeholder:opacity-40"
            />
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  navigateHistory('up')
                }}
                disabled={commandHistory.length === 0}
                className="flex size-6 items-center justify-center rounded border border-background/25 bg-background/5 text-inherit opacity-75 hover:bg-background/15 hover:opacity-100 disabled:pointer-events-none disabled:opacity-20 transition-colors cursor-pointer"
                title="Previous command (Up arrow ↑)"
                aria-label="Previous command"
              >
                <ArrowUp className="size-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  navigateHistory('down')
                }}
                disabled={commandHistory.length === 0 || historyIdx === null}
                className="flex size-6 items-center justify-center rounded border border-background/25 bg-background/5 text-inherit opacity-75 hover:bg-background/15 hover:opacity-100 disabled:pointer-events-none disabled:opacity-20 transition-colors cursor-pointer"
                title="Next command (Down arrow ↓)"
                aria-label="Next command"
              >
                <ArrowDown className="size-3" aria-hidden="true" />
              </button>
              <button
                type="submit"
                onClick={(e) => e.stopPropagation()}
                disabled={!input.trim()}
                className="rounded border border-tint-green/40 bg-tint-green/20 px-2.5 py-0.5 text-[11px] font-semibold text-tint-green hover:bg-tint-green/30 disabled:pointer-events-none disabled:opacity-30 transition-colors cursor-pointer"
              >
                Run ↵
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
