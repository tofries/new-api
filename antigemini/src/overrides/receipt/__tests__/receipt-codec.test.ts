import { describe, expect, it } from 'vitest'

import {
  fmtReceiptCNY,
  fmtReceiptPoints,
  parseSharedReceiptFromSearch,
  parseSharedReceiptPayload,
  parseShortReceiptIdFromSearch,
  RECEIPT_CNY_RATE,
} from '../codec'

function encodeBase64Url(obj: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj))
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

describe('receipt share codec', () => {
  const sample = {
    t: 'gold',
    o: 'AG-20261229-1234',
    sc: '消耗概览 · 今日',
    c: 42,
    k: [120000, 35000, 800000, 15000, 12000],
    $: 2,
    m: [['gpt-5.4', 28, 1.5]],
    tm: '12-29 18:50',
    n: 'Nolan测试',
  }

  it('decodes standard query payloads and aligns CNY rate with V6 7.25', () => {
    const d = encodeBase64Url(sample)
    const parsed = parseSharedReceiptFromSearch(`?d=${d}&aff=ABCD12`)
    expect(parsed).not.toBeNull()
    expect(parsed?.tierId).toBe('gold')
    expect(parsed?.customerName).toBe('Nolan测试')
    expect(parsed?.affCode).toBe('ABCD12')
    expect(RECEIPT_CNY_RATE).toBe(7.25)
    expect(fmtReceiptCNY(2)).toBe('¥14.50')
    expect(fmtReceiptPoints(2)).toBe('290 积分')
  })

  it('tolerates mobile scanner / chat linkifier quirks (spaces, trailing punctuation, hash query, percent-encoding)', () => {
    const standardB64 = btoa(
      Array.from(new TextEncoder().encode(JSON.stringify(sample)), (b) =>
        String.fromCharCode(b),
      ).join(''),
    )
    // Simulate URLSearchParams turning '+' into ' ' and WeChat appending Chinese period
    const mangled = standardB64.replace(/\+/g, ' ') + '。）'
    const fromQuery = parseSharedReceiptFromSearch(`?d=${mangled}&aff=INV99`)
    expect(fromQuery?.orderNo).toBe('AG-20261229-1234')
    expect(fromQuery?.affCode).toBe('INV99')

    const d = encodeBase64Url(sample)
    const fromPercentEncoded = parseSharedReceiptFromSearch(
      `?d=${encodeURIComponent(d)}`,
    )
    expect(fromPercentEncoded?.orderNo).toBe('AG-20261229-1234')

    const fromHash = parseSharedReceiptFromSearch('', `#/r?d=${d}&aff=HASH1`)
    expect(fromHash?.orderNo).toBe('AG-20261229-1234')
    expect(fromHash?.affCode).toBe('HASH1')
  })

  it('extracts and normalizes short receipt IDs from pathname, query, or hash', () => {
    expect(parseShortReceiptIdFromSearch('', '', '/r/Ab3k9X2m')).toBe('ab3k9x2m')
    expect(parseShortReceiptIdFromSearch('', '', '/r/ab3k9x2m。')).toBe('ab3k9x2m')
    expect(parseShortReceiptIdFromSearch('', '#/r/xy78ab90')).toBe('xy78ab90')
    expect(parseShortReceiptIdFromSearch('?s=Ab3k9X2m')).toBe('ab3k9x2m')
    expect(parseShortReceiptIdFromSearch('?s=ab3k9x2m。')).toBe('ab3k9x2m')
    expect(parseShortReceiptIdFromSearch('', '#/r?s=xy78ab90')).toBe('xy78ab90')
    expect(parseShortReceiptIdFromSearch('?s=../evil')).toBe('')
    expect(parseShortReceiptIdFromSearch('', '', '/r/../evil')).toBe('')
  })

  it('parses direct JSON objects returned from short-link API', () => {
    const parsed = parseSharedReceiptPayload(sample, 'AFF88')
    expect(parsed?.orderNo).toBe('AG-20261229-1234')
    expect(parsed?.affCode).toBe('AFF88')
    expect(parsed?.pointsCost).toBe(290)
  })
})
