import { auditRepository } from '../repositories/audit.repository.js';
import type { AuthenticatedUser } from '../types/index.js';

/**
 * Append-only trail of administrative actions (who did what to whom, when).
 * Best-effort by design: an audit insert failing must never break the action
 * it describes.
 */
export async function audit(
  actor: AuthenticatedUser | null,
  action: string,
  targetType?: string,
  targetId?: string | null,
  detail?: Record<string, unknown>,
): Promise<void> {
  try {
    await auditRepository.insert({
      actorId: actor?.id ?? null,
      actor: actor?.username ?? 'system',
      action,
      targetType: targetType ?? null,
      targetId: targetId != null ? String(targetId) : null,
      detail: detail ?? null,
    });
  } catch (e) {
    console.error(`[audit] failed to record ${action}:`, e instanceof Error ? e.message : e);
  }
}
