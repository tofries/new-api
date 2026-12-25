import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { SectionPageLayout } from '@/components/layout'
import {
  CardStaggerContainer,
  CardStaggerItem,
} from '@/components/page-transition'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard'
import { api } from '@/lib/api'
import { ROLE } from '@/lib/roles'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'

import { MemberBadge } from '../../components/member-badge'
import {
  getTierByCode,
  RECHARGE_SKUS,
  type RechargeSkuCode,
} from '../../memphis/membership'

interface PromoCodeRow {
  code: string
  sku_code: RechargeSkuCode
  note: string
  created_by: number
  redeemed_by: number | null
  redeemed_at: string | null
  granted_points: number | null
  created_at: string
}

interface AdminUserRow {
  id: number
  username: string
  displayName: string
  group: string
  quota: number
  role: number
  growthPoints: number
  tierCode: string
  totalPaidCny: number
}

function formatTs(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getMonth() + 1}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function AdminGrowthOpsPage() {
  const role = useAuthStore((s) => s.auth.user?.role ?? ROLE.GUEST)
  const isAdmin = role >= ROLE.ADMIN
  const queryClient = useQueryClient()
  const { copyToClipboard } = useCopyToClipboard({ notify: false })

  // Batch card code generator state
  const [skuCode, setSkuCode] = useState<RechargeSkuCode>('card_38')
  const [count, setCount] = useState(5)
  const [note, setNote] = useState('')
  const [generating, setGenerating] = useState(false)
  const [justGenerated, setJustGenerated] = useState<string[]>([])
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  // Manual growth grant state
  const [userSearch, setUserSearch] = useState('')
  const [targetUserId, setTargetUserId] = useState('')
  const [grantGrowth, setGrantGrowth] = useState('38')
  const [grantPoints, setGrantPoints] = useState('0')
  const [grantSource, setGrantSource] = useState<
    'admin_adjust' | 'invite_first_recharge' | 'recharge'
  >('admin_adjust')
  const [grantTitle, setGrantTitle] = useState('')
  const [granting, setGranting] = useState(false)

  const { data: health } = useQuery({
    queryKey: ['ag-health'],
    queryFn: async () => {
      const res = await api.get('/api/ag/health', { skipErrorHandler: true })
      return res?.data as {
        ok?: boolean
        storage?: string
        adminSyncEnabled?: boolean
      }
    },
    enabled: isAdmin,
    retry: false,
  })

  const {
    data: codesData,
    isLoading: codesLoading,
    refetch: refetchCodes,
  } = useQuery({
    queryKey: ['ag-admin-codes'],
    queryFn: async () => {
      const res = await api.get('/api/ag/admin/codes?limit=60', {
        skipErrorHandler: true,
      })
      const body = res?.data as { success?: boolean; data?: { codes?: PromoCodeRow[] } }
      return body?.data?.codes ?? []
    },
    enabled: isAdmin,
    retry: false,
  })

  const { data: usersData, refetch: refetchUsers } = useQuery({
    queryKey: ['ag-admin-users', userSearch],
    queryFn: async () => {
      const res = await api.get(
        `/api/ag/admin/users?q=${encodeURIComponent(userSearch.trim())}`,
        { skipErrorHandler: true },
      )
      const body = res?.data as { success?: boolean; data?: { users?: AdminUserRow[] } }
      return body?.data?.users ?? []
    },
    enabled: isAdmin,
    retry: false,
  })

  if (!isAdmin) {
    return (
      <SectionPageLayout>
        <SectionPageLayout.Title>成长卡密运营</SectionPageLayout.Title>
        <SectionPageLayout.Content>
          <Card data-card-hover='false' className='mx-auto max-w-lg py-0'>
            <CardContent className='flex flex-col items-center gap-3 p-8 text-center'>
              <ShieldAlert className='text-muted-foreground size-8' />
              <div className='text-base font-bold'>仅管理员可访问此页面</div>
              <Button size='sm' render={<Link to='/dashboard/overview' />}>
                返回概览
              </Button>
            </CardContent>
          </Card>
        </SectionPageLayout.Content>
      </SectionPageLayout>
    )
  }

  const handleGenerateCodes = async () => {
    setGenerating(true)
    try {
      const res = await api.post(
        '/api/ag/admin/codes',
        { skuCode, count, note },
        { skipErrorHandler: true },
      )
      const body = res?.data as {
        success?: boolean
        message?: string
        data?: { codes?: Array<{ code: string }> }
      }
      if (body?.success && body.data?.codes) {
        const list = body.data.codes.map((c) => c.code)
        setJustGenerated(list)
        toast.success(`已生成 ${list.length} 张充能卡密`)
        await refetchCodes()
      } else {
        toast.error(body?.message || '生成失败')
      }
    } catch {
      toast.error('生成卡密失败，请确认成长服务运行正常')
    } finally {
      setGenerating(false)
    }
  }

  const handleCopyText = async (key: string, text: string, label: string) => {
    const ok = await copyToClipboard(text)
    if (ok) {
      setCopiedCode(key)
      toast.success(label)
      window.setTimeout(() => {
        setCopiedCode((c) => (c === key ? null : c))
      }, 1600)
    }
  }

  const handleGrantGrowth = async (e: React.FormEvent) => {
    e.preventDefault()
    const uid = Number(targetUserId)
    const growth = Number(grantGrowth)
    const pts = Number(grantPoints || 0)
    if (!uid || uid <= 0) {
      toast.info('请输入或点选有效的用户 ID')
      return
    }
    if (!growth || growth <= 0) {
      toast.info('成长值增量需大于 0')
      return
    }
    setGranting(true)
    try {
      const res = await api.post(
        '/api/ag/admin/grant-growth',
        {
          userId: uid,
          amountGrowth: growth,
          pointsBonus: pts,
          source: grantSource,
          priceCny: grantSource === 'recharge' ? growth : 0,
          title: grantTitle.trim() || undefined,
        },
        { skipErrorHandler: true },
      )
      const body = res?.data as {
        success?: boolean
        message?: string
        data?: {
          growthPoints?: number
          tierCode?: string
          upgradeGiftTotal?: number
          newApiSynced?: boolean
        }
      }
      if (body?.success && body.data) {
        const tier = getTierByCode(body.data.tierCode)
        toast.success(
          `发放成功！用户 #${uid} 现为 ${tier.name}（成长值 ${body.data.growthPoints}）${body.data.newApiSynced ? ' · 已同步 New-API' : ''}`,
        )
        await Promise.all([
          refetchUsers(),
          queryClient.invalidateQueries({ queryKey: ['ag-membership'] }),
        ])
      } else {
        toast.error(body?.message || '发放失败')
      }
    } catch {
      toast.error('发放成长值失败')
    } finally {
      setGranting(false)
    }
  }

  const codes = codesData ?? []
  const users = usersData ?? []

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>成长卡密与会员运营</SectionPageLayout.Title>
      <SectionPageLayout.Actions>
        <div className='flex items-center gap-2'>
          {health ? (
            <span
              className={cn(
                'rounded-full border px-2.5 py-1 font-mono text-[11px] font-bold',
                health.adminSyncEnabled
                  ? 'border-emerald-500/40 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-amber-500/40 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
              )}
            >
              {health.storage} · {health.adminSyncEnabled ? 'New-API 实写已接通' : '未配置管理员同步'}
            </span>
          ) : null}
          <Button
            variant='outline'
            size='sm'
            className='h-8 gap-1.5 text-xs'
            onClick={() => {
              void refetchCodes()
              void refetchUsers()
            }}
          >
            <RefreshCw className='size-3.5' />
            刷新
          </Button>
        </div>
      </SectionPageLayout.Actions>

      <SectionPageLayout.Content>
        <CardStaggerContainer className='mx-auto flex w-full max-w-7xl flex-col gap-5'>
          {/* 上排：批量生成充能卡密 + 手动补发成长值 */}
          <CardStaggerItem>
            <div className='grid gap-4 lg:grid-cols-2'>
              {/* 1. 批量生卡密 */}
              <Card data-card-hover='false' className='gap-0 py-0'>
                <div className='flex items-center justify-between border-b px-4 py-3.5 sm:px-5'>
                  <div className='flex items-center gap-2'>
                    <KeyRound className='size-4 text-amber-600' />
                    <h3 className='text-sm font-black sm:text-base'>
                      批量生成通用充能卡密（AG6 ~ AG98）
                    </h3>
                  </div>
                </div>

                <CardContent className='space-y-4 p-4 sm:p-5'>
                  <div className='space-y-1.5'>
                    <div className='text-muted-foreground text-xs font-semibold'>
                      选择档位（学生核销时自动按买后实时会员等级算总加赠 + 跨级礼金）
                    </div>
                    <div className='grid grid-cols-5 gap-1.5'>
                      {RECHARGE_SKUS.map((s) => (
                        <button
                          key={s.code}
                          type='button'
                          data-gen-sku={s.code}
                          onClick={() => setSkuCode(s.code)}
                          className={cn(
                            'rounded-xl border-2 px-2 py-2 text-center transition-colors',
                            skuCode === s.code
                              ? 'border-neutral-900 bg-amber-300 text-neutral-950 dark:border-amber-400'
                              : 'border-border/50 bg-muted/30 hover:bg-muted/60',
                          )}
                        >
                          <div className='font-mono text-sm font-black'>
                            ¥{s.priceCny}
                          </div>
                          <div className='truncate text-[10px] opacity-80'>
                            {s.name}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className='grid grid-cols-3 gap-2.5'>
                    <div>
                      <label className='text-muted-foreground mb-1 block text-xs font-semibold'>
                        生成数量
                      </label>
                      <Input
                        type='number'
                        min={1}
                        max={100}
                        value={count}
                        onChange={(e) =>
                          setCount(Math.min(100, Math.max(1, Number(e.target.value) || 1)))
                        }
                        className='h-9 font-mono text-sm'
                      />
                    </div>
                    <div className='col-span-2'>
                      <label className='text-muted-foreground mb-1 block text-xs font-semibold'>
                        批次备注（可选）
                      </label>
                      <Input
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder='例如：计科院 QQ 群首批发卡'
                        className='h-9 text-xs'
                      />
                    </div>
                  </div>

                  <Button
                    data-gen-submit='true'
                    disabled={generating}
                    onClick={() => void handleGenerateCodes()}
                    className='h-10 w-full gap-1.5 text-xs'
                  >
                    {generating ? (
                      <Loader2 className='size-4 animate-spin' />
                    ) : (
                      <Plus className='size-4' />
                    )}
                    立即生成 {count} 张「¥
                    {RECHARGE_SKUS.find((s) => s.code === skuCode)?.priceCny}」充能卡密
                  </Button>

                  {justGenerated.length > 0 ? (
                    <div className='bg-muted/45 space-y-2 rounded-xl border p-3'>
                      <div className='flex items-center justify-between text-xs'>
                        <span className='font-bold'>
                          刚刚生成的卡密（{justGenerated.length} 张）
                        </span>
                        <Button
                          variant='outline'
                          size='sm'
                          className='h-7 gap-1 text-[11px]'
                          onClick={() =>
                            void handleCopyText(
                              'batch',
                              justGenerated.join('\n'),
                              '已复制全部新生成卡密',
                            )
                          }
                        >
                          {copiedCode === 'batch' ? (
                            <Check className='size-3' />
                          ) : (
                            <Copy className='size-3' />
                          )}
                          一键复制全部
                        </Button>
                      </div>
                      <pre
                        data-generated-codes='true'
                        className='bg-card max-h-32 overflow-y-auto rounded-lg border p-2 font-mono text-xs leading-relaxed select-all'
                      >
                        {justGenerated.join('\n')}
                      </pre>
                    </div>
                  ) : null}
                </CardContent>
              </Card>

              {/* 2. 手动补发成长值 & 查找用户 */}
              <Card data-card-hover='false' className='gap-0 py-0'>
                <div className='flex items-center justify-between border-b px-4 py-3.5 sm:px-5'>
                  <div className='flex items-center gap-2'>
                    <TrendingUp className='size-4 text-sky-600' />
                    <h3 className='text-sm font-black sm:text-base'>
                      用户成长值补发 / 手动升级
                    </h3>
                  </div>
                </div>

                <CardContent className='space-y-4 p-4 sm:p-5'>
                  <div className='relative'>
                    <Search className='text-muted-foreground pointer-events-none absolute top-2.5 left-3 size-4' />
                    <Input
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder='输入用户名或 ID 检索并点选目标用户...'
                      className='h-9 pl-9 text-xs'
                    />
                  </div>

                  {users.length > 0 ? (
                    <div className='max-h-32 space-y-1 overflow-y-auto rounded-xl border p-1.5'>
                      {users.slice(0, 8).map((u) => (
                        <button
                          key={u.id}
                          type='button'
                          onClick={() => setTargetUserId(String(u.id))}
                          className={cn(
                            'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors',
                            targetUserId === String(u.id)
                              ? 'bg-amber-100 dark:bg-amber-950/50'
                              : 'hover:bg-muted/60',
                          )}
                        >
                          <div className='flex min-w-0 items-center gap-2'>
                            <span className='font-mono font-bold'>#{u.id}</span>
                            <span className='truncate font-medium'>
                              {u.username}
                            </span>
                            <MemberBadge tier={getTierByCode(u.tierCode)} size='sm' />
                          </div>
                          <span className='text-muted-foreground shrink-0 font-mono text-[11px]'>
                            成长值 {u.growthPoints}
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : null}

                  <form className='space-y-3' onSubmit={(e) => void handleGrantGrowth(e)}>
                    <div className='grid grid-cols-3 gap-2'>
                      <div>
                        <label className='text-muted-foreground mb-1 block text-xs font-semibold'>
                          用户 ID
                        </label>
                        <Input
                          value={targetUserId}
                          onChange={(e) => setTargetUserId(e.target.value)}
                          placeholder='如 24'
                          className='h-9 font-mono text-sm'
                        />
                      </div>
                      <div>
                        <label className='text-muted-foreground mb-1 block text-xs font-semibold'>
                          增加成长值
                        </label>
                        <Input
                          type='number'
                          min={1}
                          value={grantGrowth}
                          onChange={(e) => setGrantGrowth(e.target.value)}
                          className='h-9 font-mono text-sm'
                        />
                      </div>
                      <div>
                        <label className='text-muted-foreground mb-1 block text-xs font-semibold'>
                          附赠积分
                        </label>
                        <Input
                          type='number'
                          min={0}
                          value={grantPoints}
                          onChange={(e) => setGrantPoints(e.target.value)}
                          className='h-9 font-mono text-sm'
                        />
                      </div>
                    </div>

                    <div className='grid grid-cols-3 gap-2'>
                      <select
                        value={grantSource}
                        onChange={(e) =>
                          setGrantSource(
                            e.target.value as
                              | 'admin_adjust'
                              | 'invite_first_recharge'
                              | 'recharge',
                          )
                        }
                        className='bg-background h-9 rounded-md border px-2 text-xs'
                      >
                        <option value='admin_adjust'>管理员调整</option>
                        <option value='recharge'>线下充能补录</option>
                        <option value='invite_first_recharge'>邀请首充补发</option>
                      </select>
                      <Input
                        value={grantTitle}
                        onChange={(e) => setGrantTitle(e.target.value)}
                        placeholder='流水标题备注（可选）'
                        className='col-span-2 h-9 text-xs'
                      />
                    </div>

                    <Button
                      type='submit'
                      variant='outline'
                      disabled={granting}
                      className='h-9 w-full gap-1.5 text-xs'
                    >
                      {granting ? (
                        <Loader2 className='size-3.5 animate-spin' />
                      ) : null}
                      确认发放并同步 New-API 分组/积分
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          </CardStaggerItem>

          {/* 下排：卡密核销台账 */}
          <CardStaggerItem>
            <Card data-card-hover='false' className='gap-0 overflow-hidden py-0'>
              <div className='flex items-center justify-between border-b px-4 py-3.5 sm:px-5'>
                <h3 className='text-sm font-black sm:text-base'>
                  充能卡密台账（最近 {codes.length} 条）
                </h3>
                <span className='text-muted-foreground text-xs'>
                  未核销 {codes.filter((c) => !c.redeemed_by).length} 张 · 已核销{' '}
                  {codes.filter((c) => Boolean(c.redeemed_by)).length} 张
                </span>
              </div>

              <div className='overflow-x-auto'>
                <table className='w-full min-w-[720px] text-left text-xs'>
                  <thead>
                    <tr className='border-b bg-muted/45 text-muted-foreground'>
                      <th className='px-4 py-2.5 font-semibold'>充能卡密</th>
                      <th className='px-3 py-2.5 font-semibold'>档位</th>
                      <th className='px-3 py-2.5 font-semibold'>状态</th>
                      <th className='px-3 py-2.5 font-semibold'>核销用户 / 实得积分</th>
                      <th className='px-3 py-2.5 font-semibold'>备注</th>
                      <th className='px-4 py-2.5 font-semibold'>创建 / 核销时间</th>
                    </tr>
                  </thead>
                  <tbody className='divide-y'>
                    {codesLoading ? (
                      <tr>
                        <td colSpan={6} className='text-muted-foreground px-4 py-6 text-center'>
                          加载中...
                        </td>
                      </tr>
                    ) : codes.length === 0 ? (
                      <tr>
                        <td colSpan={6} className='text-muted-foreground px-4 py-6 text-center'>
                          暂无卡密记录，请在上方一键批量生成。
                        </td>
                      </tr>
                    ) : (
                      codes.map((row) => {
                        const sku = RECHARGE_SKUS.find((s) => s.code === row.sku_code)
                        const used = Boolean(row.redeemed_by)
                        return (
                          <tr key={row.code}>
                            <td className='px-4 py-2.5 font-mono font-bold whitespace-nowrap'>
                              <div className='flex items-center gap-1.5'>
                                <span>{row.code}</span>
                                {!used ? (
                                  <button
                                    type='button'
                                    onClick={() =>
                                      void handleCopyText(row.code, row.code, '已复制卡密')
                                    }
                                    className='text-muted-foreground hover:text-foreground rounded p-0.5'
                                    aria-label='复制卡密'
                                  >
                                    {copiedCode === row.code ? (
                                      <Check className='size-3 text-emerald-600' />
                                    ) : (
                                      <Copy className='size-3' />
                                    )}
                                  </button>
                                ) : null}
                              </div>
                            </td>
                            <td className='px-3 py-2.5 font-mono whitespace-nowrap'>
                              ¥{sku?.priceCny ?? '?'} {sku?.name ?? row.sku_code}
                            </td>
                            <td className='px-3 py-2.5 whitespace-nowrap'>
                              <span
                                className={cn(
                                  'rounded-md px-2 py-0.5 text-[10px] font-bold',
                                  used
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                                    : 'bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200',
                                )}
                              >
                                {used ? '已核销' : '待核销'}
                              </span>
                            </td>
                            <td className='px-3 py-2.5 font-mono whitespace-nowrap'>
                              {used
                                ? `#${row.redeemed_by} · +${(row.granted_points ?? 0).toLocaleString()} 分`
                                : '—'}
                            </td>
                            <td className='text-muted-foreground px-3 py-2.5'>
                              {row.note || '—'}
                            </td>
                            <td className='text-muted-foreground px-4 py-2.5 font-mono whitespace-nowrap'>
                              {formatTs(row.created_at)}
                              {row.redeemed_at ? ` / ${formatTs(row.redeemed_at)}` : ''}
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </CardStaggerItem>
        </CardStaggerContainer>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}
