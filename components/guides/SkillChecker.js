'use client'

import { useId, useMemo, useState } from 'react'
import { checkSkillMd, SAMPLE_SKILL_MD } from '@/lib/skill-md-check'

const STYLE = {
  error: { label: 'Fix', cls: 'text-[#ff8f8f] border-[#ff8f8f]/40' },
  warn: { label: 'Improve', cls: 'text-[#ffd479] border-[#ffd479]/40' },
  note: { label: 'Note', cls: 'text-text-muted border-[#3a4144]' },
}
const BTN = 'rounded-md border border-[#262B2D] px-3 py-1.5 text-[13px] text-text-secondary hover:border-[#C6F24E]/50'

// Everything runs in the browser. The pasted text is never sent anywhere.
export default function SkillChecker() {
  const id = useId()
  const [text, setText] = useState('')
  const results = useMemo(() => checkSkillMd(text), [text])
  const errors = results.filter((r) => r.level === 'error').length
  const warnings = results.filter((r) => r.level === 'warn').length
  const summary = !text.trim() ? 'Paste a file to check it.'
    : errors ? `${errors} ${errors === 1 ? 'thing' : 'things'} to fix.`
      : warnings ? 'Nothing here is broken. A few things could be better.'
        : 'No problems found in the file. If it still does not show, check the folder.'

  return (
    <section aria-labelledby={`${id}-h`} className="my-8 rounded-xl border border-[#262B2D] bg-[#101314] p-5">
      <h2 id={`${id}-h`} className="m-0 text-lg font-semibold text-text-primary">Check your SKILL.md</h2>
      <p className="mb-3 mt-1 text-[13.5px] text-text-muted">It runs in your browser. Nothing you paste leaves this page.</p>
      <label htmlFor={`${id}-t`} className="sr-only">Contents of SKILL.md</label>
      <textarea
        id={`${id}-t`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={9}
        spellCheck={false}
        placeholder={'---\nname: my-skill\ndescription: What it does. Use when ...\n---\n\nInstructions'}
        className="t-mono w-full resize-y rounded-md border border-[#262B2D] bg-[#0A0C0D] p-3 text-[13px] leading-relaxed text-text-primary focus:border-[#C6F24E] focus:outline-none"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => setText(SAMPLE_SKILL_MD)} className={BTN}>Try a broken example</button>
        {text && <button type="button" onClick={() => setText('')} className={BTN}>Clear</button>}
      </div>
      <p role="status" className="mb-0 mt-4 text-[14.5px] font-semibold text-text-primary">{summary}</p>
      {results.length > 0 && (
        <ul className="m-0 mt-3 list-none space-y-2 p-0">
          {results.map((r, i) => (
            <li key={i} className="rounded-md border border-[#262B2D] bg-[#0A0C0D] p-3">
              <span className={`mr-2 rounded border px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${STYLE[r.level].cls}`}>{STYLE[r.level].label}</span>
              <span className="text-[14px] font-medium text-text-primary">{r.title}</span>
              <span className="mt-1 block text-[13.5px] text-text-muted">{r.fix}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
