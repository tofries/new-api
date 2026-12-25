import { ChevronDown, ChevronUp, Clock, Eye } from 'lucide-react'
import { useState } from 'react'

import {
  MEMBERSHIP_TIERS,
  setDevMemberPreview,
  useDevMemberPreview,
} from '../memphis/membership'

/**
 * Local-dev-only floating member tier switcher (`import.meta.env.DEV`).
 * Tree-shaken out of production builds; lets the owner test all 7 member tiers
 * and the 72h OTO leapfrog state live on localhost without mutating DB rows.
 */
export function DevMemberPreviewBar() {
  const preview = useDevMemberPreview()
  const [expanded, setExpanded] = useState(false)

  if (!import.meta.env.DEV) return null

  const activeLabel = preview.tierOverride
    ? MEMBERSHIP_TIERS.find((t) => t.code === preview.tierOverride)?.shortName
    : '账号真实等级'

  return (
    <div
      className='fixed bottom-3 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2'
      aria-label='本地会员视角预览切换'
    >
      {expanded ? (
        <div className='bg-card text-foreground w-[min(92vw,360px)] rounded-2xl border-2 border-[#111111] p-3 shadow-[5px_5px_0_#111111]'>
          <div className='mb-2 flex items-center justify-between gap-2 text-xs'>
            <span className='font-bold'>本地会员登录体验预览（仅开发可见）</span>
            <button
              type='button'
              onClick={() => setExpanded(false)}
              className='text-muted-foreground hover:text-foreground rounded p-0.5'
              aria-label='收起预览栏'
            >
              <ChevronDown className='size-4' />
            </button>
          </div>

          <div className='flex flex-wrap gap-1.5'>
            <button
              type='button'
              onClick={() => setDevMemberPreview({ tierOverride: null })}
              className={`rounded-lg border px-2 py-1 text-xs font-semibold transition-colors ${
                preview.tierOverride === null
                  ? 'border-[#111111] bg-[#ffd23f] text-[#111111]'
                  : 'border-border/40 bg-muted/50 text-muted-foreground hover:text-foreground'
              }`}
            >
              真实
            </button>
            {MEMBERSHIP_TIERS.map((tier) => (
              <button
                key={tier.code}
                type='button'
                onClick={() => setDevMemberPreview({ tierOverride: tier.code })}
                className={`rounded-lg border px-2 py-1 text-xs font-semibold transition-colors ${
                  preview.tierOverride === tier.code
                    ? 'border-[#111111] bg-[#ffd23f] text-[#111111]'
                    : 'border-border/40 bg-muted/50 text-muted-foreground hover:text-foreground'
                }`}
              >
                {tier.shortName}
              </button>
            ))}
          </div>

          <div className='mt-2.5 flex items-center justify-between border-t pt-2 text-xs'>
            <span className='text-muted-foreground inline-flex items-center gap-1'>
              <Clock className='size-3.5' />
              72h 购后跳级追单
            </span>
            <button
              type='button'
              onClick={() =>
                setDevMemberPreview({ otoActive: !preview.otoActive })
              }
              className={`rounded-full border px-2.5 py-0.5 text-xs font-bold transition-colors ${
                preview.otoActive
                  ? 'border-[#111111] bg-[#ffd23f] text-[#111111]'
                  : 'border-border/40 bg-muted/60 text-muted-foreground'
              }`}
            >
              {preview.otoActive ? '已开启' : '关闭'}
            </button>
          </div>
        </div>
      ) : null}

      <button
        type='button'
        onClick={() => setExpanded((v) => !v)}
        className='bg-card text-foreground inline-flex items-center gap-1.5 rounded-full border-2 border-[#111111] px-3 py-1.5 text-xs font-bold shadow-[3px_3px_0_#111111] transition-transform hover:-translate-y-0.5'
      >
        <Eye className='size-3.5' />
        <span>会员视角：{activeLabel}</span>
        {preview.otoActive ? (
          <span className='rounded-full bg-[#ffd23f] px-1.5 py-0.5 text-[10px] text-[#111111]'>
            72h
          </span>
        ) : null}
        {expanded ? (
          <ChevronDown className='size-3.5' />
        ) : (
          <ChevronUp className='size-3.5' />
        )}
      </button>
    </div>
  )
}
