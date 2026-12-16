// Copyright (c) 2026 NeelFrostrain. All rights reserved.
import React, { useState } from 'react'
import { Check, Copy } from 'lucide-react'

function CodeBlock({ lang, code }: { lang: string; code: string }): React.ReactElement {
  const [copied, setCopied] = useState(false)

  const handleCopy = (): void => {
    void navigator.clipboard?.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 1400)
  }

  return (
    <div
      className="my-2 rounded-lg overflow-hidden"
      style={{
        backgroundColor: 'var(--color-surface-card)',
        border: '1px solid var(--color-border)'
      }}
    >
      <div
        className="flex items-center justify-between px-2.5 py-1 text-[10px]"
        style={{
          backgroundColor: 'var(--color-surface-elevated)',
          borderBottom: '1px solid var(--color-border)',
          color: 'var(--color-text-muted)'
        }}
      >
        <span className="font-mono uppercase tracking-wider">{lang || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 hover:opacity-100 opacity-80 cursor-pointer"
          style={{ color: copied ? 'var(--color-accent)' : 'var(--color-text-muted)' }}
        >
          {copied ? <Check size={10} /> : <Copy size={10} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-2.5 overflow-x-auto styled-scrollbar text-[11px] font-mono leading-relaxed m-0">
        <code style={{ color: 'var(--color-text-secondary)' }}>{code}</code>
      </pre>
    </div>
  )
}

function renderInline(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\))/g)
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return (
        <strong key={i} className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>
          {tok.slice(2, -2)}
        </strong>
      )
    }
    if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
      return (
        <em key={i} className="italic">
          {tok.slice(1, -1)}
        </em>
      )
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      return (
        <code
          key={i}
          className="px-1 py-0.5 rounded font-mono text-[11px]"
          style={{
            backgroundColor: 'var(--color-surface-card)',
            border: '1px solid var(--color-border)',
            color: 'var(--color-accent)'
          }}
        >
          {tok.slice(1, -1)}
        </code>
      )
    }
    const linkMatch = tok.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/)
    if (linkMatch) {
      const [, label, href] = linkMatch
      return (
        <a
          key={i}
          href={href}
          onClick={(e) => {
            e.preventDefault()
            void window.electronAPI?.openExternal(href)
          }}
          className="underline cursor-pointer"
          style={{ color: 'var(--color-accent)' }}
        >
          {label}
        </a>
      )
    }
    return tok
  })
}

export function MarkdownMessage({ text }: { text: string }): React.ReactElement {
  const segments = text.split(/(```[\w-]*\r?\n[\s\S]*?```)/g)

  return (
    <div className="space-y-1.5 break-words" style={{ color: 'var(--color-text-primary)' }}>
      {segments.map((seg, idx) => {
        if (!seg) return null
        const fenceMatch = seg.match(/^```([\w-]*)\r?\n([\s\S]*?)```$/)
        if (fenceMatch) {
          return <CodeBlock key={idx} lang={fenceMatch[1]} code={fenceMatch[2].replace(/\r?\n$/, '')} />
        }

        const lines = seg.split(/\r?\n/)
        const blocks: React.ReactNode[] = []
        let listItems: Array<{ ordered: boolean; content: string }> = []

        const flushList = (keyBase: string): void => {
          if (listItems.length === 0) return
          const ordered = listItems[0].ordered
          const Tag = ordered ? 'ol' : 'ul'
          blocks.push(
            <Tag
              key={`${keyBase}-list`}
              className={`${ordered ? 'list-decimal' : 'list-disc'} pl-4 space-y-0.5 my-1`}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {listItems.map((item, j) => (
                <li key={j}>{renderInline(item.content)}</li>
              ))}
            </Tag>
          )
          listItems = []
        }

        lines.forEach((line, li) => {
          const trimmed = line.trim()
          const ulMatch = line.match(/^\s*[-*]\s+(.+)$/)
          const olMatch = line.match(/^\s*\d+\.\s+(.+)$/)

          if (ulMatch) {
            listItems.push({ ordered: false, content: ulMatch[1] })
            return
          }
          if (olMatch) {
            listItems.push({ ordered: true, content: olMatch[1] })
            return
          }

          flushList(`${idx}-${li}`)

          if (!trimmed) return

          if (/^---+$/.test(trimmed)) {
            blocks.push(
              <hr
                key={`${idx}-${li}`}
                className="my-2 border-0 h-px"
                style={{ backgroundColor: 'var(--color-border)' }}
              />
            )
            return
          }

          const hMatch = line.match(/^(#{1,3})\s+(.+)$/)
          if (hMatch) {
            const level = hMatch[1].length
            const cls =
              level === 1
                ? 'text-sm font-semibold mt-2 mb-1'
                : level === 2
                  ? 'text-xs font-semibold mt-2 mb-0.5'
                  : 'text-xs font-medium mt-1.5 mb-0.5'
            blocks.push(
              <div key={`${idx}-${li}`} className={cls} style={{ color: 'var(--color-text-primary)' }}>
                {renderInline(hMatch[2])}
              </div>
            )
            return
          }

          if (trimmed.startsWith('> ')) {
            blocks.push(
              <blockquote
                key={`${idx}-${li}`}
                className="pl-2.5 my-1 text-xs italic"
                style={{
                  borderLeft: '2px solid var(--color-accent)',
                  color: 'var(--color-text-muted)'
                }}
              >
                {renderInline(trimmed.slice(2))}
              </blockquote>
            )
            return
          }

          blocks.push(
            <p key={`${idx}-${li}`} className="leading-relaxed">
              {renderInline(line)}
            </p>
          )
        })

        flushList(`${idx}-end`)
        return <React.Fragment key={idx}>{blocks}</React.Fragment>
      })}
    </div>
  )
}
