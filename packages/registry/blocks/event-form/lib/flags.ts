import type { RuleMessage } from '@/components/program-rules'

/** A rule message about what was found: a warning or an error, not one that speaks to completing. */
export type FlagMessage = RuleMessage & { kind: 'warning' | 'error' }

/** The warnings and errors among `messages`, in their order. */
export const flagsIn = (messages: readonly RuleMessage[] | undefined) =>
    (messages ?? []).filter(
        (message): message is FlagMessage =>
            message.kind === 'warning' || message.kind === 'error'
    )
