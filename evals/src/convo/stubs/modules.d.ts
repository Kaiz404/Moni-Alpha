/** The phone modules' path aliases that the eval swaps for stand-ins (`../apps.ts`), typed as the phone code reads them. */
declare module '@/lib/store' {
  export const profilePreferences$: { peek(): { finance_timezone?: string | null } | null };
}
declare module '@/components/chat/ink-card' {
  export type SoftTint = string;
}
