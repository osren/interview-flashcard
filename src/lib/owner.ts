import { useAuth } from '@/components/Auth';

/**
 * 内置个人预置内容（MPX 专项、自研项目复盘等）的所有者邮箱白名单。
 * 仅该账号可见这些预置内容；其它用户与未登录访客按通用产品视图处理。
 */
export const OWNER_EMAIL = '1529924810@qq.com';

export function isOwnerEmail(email?: string | null): boolean {
  return Boolean(
    email && email.trim().toLowerCase() === OWNER_EMAIL.trim().toLowerCase()
  );
}

/** 当前登录用户是否为预置内容所有者；未登录或会话加载中均视为非所有者。 */
export function useIsOwner(): boolean {
  const { user } = useAuth();
  return isOwnerEmail(user?.email);
}
