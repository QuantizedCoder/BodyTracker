import {
  ClipboardPlus,
  Gauge,
  History,
  ListOrdered,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { TranslationKey } from '@/i18n/translations';

export type TabKey = 'dashboard' | 'detail' | 'history' | 'log' | 'users';

export interface TabDef {
  key: TabKey;
  labelKey: TranslationKey;
  icon: LucideIcon;
  adminOnly: boolean;
}

export const TABS: TabDef[] = [
  { key: 'dashboard', labelKey: 'dashboard', icon: Gauge, adminOnly: false },
  { key: 'detail', labelKey: 'detail', icon: ListOrdered, adminOnly: false },
  { key: 'history', labelKey: 'history', icon: History, adminOnly: false },
  { key: 'log', labelKey: 'admin', icon: ClipboardPlus, adminOnly: true },
  { key: 'users', labelKey: 'usersTab', icon: Users, adminOnly: true },
];
