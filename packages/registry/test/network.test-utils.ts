import type { BrowserCommandContext } from 'vitest/node'

interface Answering {
    answer?: { status: number; json: string }
    urls: string[]
}

const answering = new WeakMap<
    BrowserCommandContext['context'],
    Map<string, Answering>
>()
const answeringIn = (context: BrowserCommandContext['context']) => {
    const known = answering.get(context)
    if (known !== undefined) return known
    const fresh = new Map<string, Answering>()
    answering.set(context, fresh)
    return fresh
}

export const networkCommands = {
    async answerRequests(
        { context }: BrowserCommandContext,
        urlPattern: string,
        status: number,
        json: string
    ) {
        const known = answeringIn(context).get(urlPattern)
        if (known !== undefined) {
            known.answer = { status, json }
            known.urls = []
            return
        }
        const state: Answering = { answer: { status, json }, urls: [] }
        answeringIn(context).set(urlPattern, state)
        await context.route(urlPattern, async (route) => {
            if (state.answer === undefined) {
                await route.abort()
                return
            }
            state.urls.push(route.request().url())
            await route.fulfill({
                status: state.answer.status,
                contentType: 'application/json',
                headers: { 'access-control-allow-origin': '*' },
                body: state.answer.json,
            })
        })
    },
    async requestedUrls(
        { context }: BrowserCommandContext,
        urlPattern: string
    ) {
        return [...(answeringIn(context).get(urlPattern)?.urls ?? [])]
    },
    async stopAnswering(
        { context }: BrowserCommandContext,
        urlPattern: string
    ) {
        const state = answeringIn(context).get(urlPattern)
        if (state !== undefined) {
            state.answer = undefined
            state.urls = []
        }
    },
}

declare module 'vitest/browser' {
    interface BrowserCommands {
        answerRequests: (
            urlPattern: string,
            status: number,
            json: string
        ) => Promise<void>
        requestedUrls: (urlPattern: string) => Promise<string[]>
        stopAnswering: (urlPattern: string) => Promise<void>
    }
}
