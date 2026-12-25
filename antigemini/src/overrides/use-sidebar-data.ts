import {
  Activity,
  Box,
  ClipboardList,
  CreditCard,
  Crown,
  FileText,
  FlaskConical,
  Gift,
  Key,
  LayoutDashboard,
  ListTodo,
  MessageSquare,
  PlugZap,
  Radio,
  ServerCog,
  Settings,
  ShieldCheck,
  Sparkles,
  Ticket,
  User,
  Users,
  Wallet,
  Workflow,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { SidebarBadges, SidebarData } from '@/components/layout/types'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

/**
 * AntiGemini sidebar navigation override:
 * - Admin (role >= ROLE.ADMIN): keeps the complete upstream New-API menu untouched.
 * - Regular users: single flat sidebar group (no section split) with only the 5 core
 *   entries: Overview (blended with Profile & Check-in), API Keys, Usage Logs,
 *   Wallet & Recharge, and Invite. Launcher download lives in the top header.
 */
export function useSidebarData(badges: SidebarBadges = {}): SidebarData {
  const { t } = useTranslation()
  const role = useAuthStore((s) => s.auth.user?.role ?? ROLE.GUEST)
  const isAdmin = role >= ROLE.ADMIN

  if (!isAdmin) {
    return {
      navGroups: [
        {
          id: 'general',
          title: '',
          items: [
            {
              title: '概览',
              url: '/dashboard/overview',
              icon: Activity,
            },
            {
              title: 'API 密钥',
              url: '/keys',
              icon: Key,
            },
            {
              title: '使用明细',
              url: '/usage-logs/common',
              icon: FileText,
            },
            {
              title: '钱包与充值',
              url: '/wallet',
              icon: Wallet,
            },
            {
              title: '会员中心',
              url: '/membership' as never,
              icon: Crown,
            },
            {
              title: '邀请',
              url: '/invite' as never,
              icon: Gift,
            },
          ],
        },
      ],
    }
  }

  return {
    navGroups: [
      {
        id: 'chat',
        title: t('Chat'),
        items: [
          {
            title: t('Playground'),
            url: '/playground',
            icon: FlaskConical,
          },
          {
            title: t('Chat'),
            icon: MessageSquare,
            type: 'chat-presets',
          },
        ],
      },
      {
        id: 'general',
        title: t('General'),
        items: [
          {
            title: t('Overview'),
            url: '/dashboard/overview',
            icon: Activity,
          },
          {
            title: t('Dashboard'),
            url: '/dashboard/models',
            icon: LayoutDashboard,
          },
          {
            title: t('API Keys'),
            url: '/keys',
            icon: Key,
          },
          {
            title: t('Usage Logs'),
            url: '/usage-logs/common',
            icon: FileText,
          },
          {
            title: t('Audit Logs'),
            url: '/usage-logs/audit',
            icon: ClipboardList,
          },
          {
            title: t('Task Logs'),
            url: '/usage-logs/task',
            activeUrls: ['/usage-logs/drawing'],
            configUrls: ['/usage-logs/drawing', '/usage-logs/task'],
            icon: ListTodo,
          },
        ],
      },
      {
        id: 'personal',
        title: t('Personal'),
        items: [
          {
            title: t('Wallet'),
            url: '/wallet',
            icon: Wallet,
          },
          {
            title: '会员中心',
            url: '/membership' as never,
            icon: Crown,
          },
          {
            title: '邀请',
            url: '/invite' as never,
            icon: Gift,
          },
          {
            title: t('Profile'),
            url: '/profile',
            icon: User,
          },
          {
            title: t('Security & Access'),
            url: '/security',
            icon: ShieldCheck,
          },
        ],
      },
      {
        id: 'admin',
        title: t('Admin'),
        items: [
          {
            title: t('Channels'),
            url: '/channels',
            icon: Radio,
          },
          {
            title: t('Models'),
            url: '/models/metadata',
            icon: Box,
          },
          {
            title: t('Users'),
            url: '/users',
            icon: Users,
          },
          {
            title: t('Redemption Codes'),
            url: '/redemption-codes',
            icon: Ticket,
          },
          {
            title: '成长卡密运营',
            url: '/admin-growth' as never,
            icon: Sparkles,
            requiredRole: ROLE.ADMIN,
          },
          {
            title: t('Subscriptions'),
            url: '/subscriptions',
            icon: CreditCard,
          },
          {
            title: t('System Info'),
            url: '/system-info',
            icon: ServerCog,
            requiredRole: ROLE.SUPER_ADMIN,
          },
          {
            title: t('Plugins'),
            url: '/task-plugins',
            icon: PlugZap,
            requiredRole: ROLE.SUPER_ADMIN,
          },
          {
            title: t('Request processing'),
            url: '/request-processing',
            icon: Workflow,
            requiredRole: ROLE.SUPER_ADMIN,
          },
          {
            title: t('System Settings'),
            url: '/system-settings/site',
            activeUrls: ['/system-settings'],
            icon: Settings,
            requiredRole: ROLE.SUPER_ADMIN,
            badge: badges.modelPricing,
          },
        ],
      },
    ],
  }
}
