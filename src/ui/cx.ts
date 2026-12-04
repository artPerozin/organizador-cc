/** Junta classes ignorando falsy: cx('btn', ativo && 'btn--primary'). */
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
