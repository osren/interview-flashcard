/**
 * 前端只用来判断「要不要显示重置按钮」（重置仅开发者可用）。
 * 是否不受每日次数限制，由服务端 env AI_QUOTA_WHITELIST 决定，
 * 通过 llm-quota 返回的 unlimited 字段下发，前端不复制白名单。
 */
export const AI_QUOTA_ADMIN_EMAIL = '1529924810@qq.com';

export function isAiQuotaAdmin(email: string | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === AI_QUOTA_ADMIN_EMAIL.toLowerCase();
}
