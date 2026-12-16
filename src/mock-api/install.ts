/* Runs im-mock-api's database scenario inside the page, so a pull request deploy of this prototype needs no backend
 * and never touches real data. Only loaded when the build sets VITE_MOCK_API (see main.tsx and .env.production).
 *
 * The API base becomes a path on this origin that nothing serves, and fetch and EventSource are swapped for versions
 * that answer requests to it from the mock. axios is moved onto its fetch adapter so it goes the same way. The mock's
 * data is saved to sessionStorage, so a reload (the Prototype bar's user switch reloads) carries on where it was. */
import axios from 'axios'
import { MOCK_RESET_EVENT } from './events.ts'
import { handle, restore, snapshot } from './vendor/app.js'

export const MOCK_BASE = `${window.location.origin}/mock-api`
const STORAGE_KEY = 'IM_MOCK_API_STATE'

type Listener = (chunk?: string | Uint8Array) => void

const realFetch = window.fetch.bind(window)
const RealEventSource = window.EventSource

let resetting = false
const save = () => {
    if (resetting) {
        return
    }
    try {
        sessionStorage.setItem(STORAGE_KEY, snapshot())
    } catch (error) {
        console.warn('[mock-api] could not save the mock data', error)
    }
}

const resetMockData = () => {
    resetting = true
    sessionStorage.removeItem(STORAGE_KEY)
    /* The auth provider's cached user, which the reset may have changed (see the Prototype bar). */
    localStorage.removeItem('DHIS2_IM_CURRENT_USER')
    window.location.reload()
}

const NULL_BODY = new Set([101, 204, 205, 304])

const readBody = async (request: Request): Promise<string | Uint8Array | undefined> => {
    if (request.method === 'GET' || request.method === 'HEAD') {
        return undefined
    }
    const bytes = new Uint8Array(await request.arrayBuffer())
    if (bytes.length === 0) {
        return undefined
    }
    const type = request.headers.get('content-type') ?? ''
    return type.includes('json') || type.startsWith('text/') ? new TextDecoder().decode(bytes) : bytes
}

/* Hands the mock a Node-style request and response, and turns what it writes into a streaming Response. */
const mockFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init)
    request.signal.throwIfAborted()
    const url = new URL(request.url)
    const body = await readBody(request)

    /* Node's request buffers its body until someone listens, and the mock waits out its latency before it does. */
    const closeListeners: Listener[] = []
    const req = {
        method: request.method,
        url: url.pathname.slice(new URL(MOCK_BASE).pathname.length) + url.search,
        headers: Object.fromEntries([...request.headers.entries(), ['referer', window.location.href]]),
        on: (event: string, listener: Listener) => {
            if (event === 'data' && body !== undefined) {
                queueMicrotask(() => listener(body))
            } else if (event === 'end') {
                queueMicrotask(() => listener())
            } else if (event === 'close') {
                closeListeners.push(listener)
            }
            return req
        },
    }
    const emitClose = () => closeListeners.forEach((listener) => listener())

    const encoder = new TextEncoder()
    let controller: ReadableStreamDefaultController<Uint8Array>
    let closed = false
    const stream = new ReadableStream<Uint8Array>({
        start: (c) => {
            controller = c
        },
        cancel: () => {
            closed = true
            emitClose()
        },
    })
    const toBytes = (chunk: string | Uint8Array) => (typeof chunk === 'string' ? encoder.encode(chunk) : chunk)

    return new Promise<Response>((resolve, reject) => {
        let status = 200
        const headers = new Headers()
        let resolved = false
        const respond = () => {
            if (!resolved) {
                resolved = true
                resolve(new Response(NULL_BODY.has(status) ? null : stream, { status, headers }))
            }
        }
        const res = {
            setHeader: (name: string, value: string) => headers.set(name, value),
            writeHead: (code: number, more: Record<string, string> = {}) => {
                status = code
                Object.entries(more).forEach(([name, value]) => name.toLowerCase() !== 'transfer-encoding' && headers.set(name, value))
                respond()
                return res
            },
            write: (chunk: string | Uint8Array) => {
                if (!closed) {
                    controller.enqueue(toBytes(chunk))
                }
                return true
            },
            end: (chunk?: string | Uint8Array) => {
                respond()
                if (closed) {
                    return res
                }
                if (chunk) {
                    controller.enqueue(toBytes(chunk))
                }
                closed = true
                controller.close()
                if (request.method !== 'GET') {
                    save()
                }
                return res
            },
        }

        request.signal.addEventListener('abort', () => {
            if (!closed) {
                closed = true
                emitClose()
                controller.error(request.signal.reason)
            }
            if (!resolved) {
                reject(request.signal.reason)
            }
        })

        Promise.resolve(handle(req, res)).catch((error: unknown) => {
            console.error('[mock-api]', req.method, req.url, error)
            if (!resolved) {
                res.writeHead(500, { 'Content-Type': 'text/plain' }).end(String(error))
            }
        })
    })
}

const isMock = (input: RequestInfo | URL) => (input instanceof Request ? input.url : String(input)).startsWith(MOCK_BASE)

/* Enough of EventSource for the notifications stream: named events, lastEventId, onopen, onerror and close. */
class MockEventSource extends EventTarget {
    static readonly CONNECTING = 0
    static readonly OPEN = 1
    static readonly CLOSED = 2
    readonly CONNECTING = 0
    readonly OPEN = 1
    readonly CLOSED = 2
    readonly url: string
    readonly withCredentials: boolean
    readyState = 0
    onopen: ((event: Event) => void) | null = null
    onmessage: ((event: MessageEvent) => void) | null = null
    onerror: ((event: Event) => void) | null = null
    private abort = new AbortController()

    constructor(url: string | URL, init?: EventSourceInit) {
        super()
        this.url = String(url)
        this.withCredentials = init?.withCredentials ?? false
        void this.connect()
    }

    close() {
        this.readyState = 2
        this.abort.abort()
    }

    private fire(event: Event) {
        this.dispatchEvent(event)
        const handler = { open: this.onopen, message: this.onmessage, error: this.onerror }[event.type] as ((event: Event) => void) | null | undefined
        handler?.call(this, event)
    }

    private async connect() {
        try {
            /* A real stream takes a round trip to open; opening at once races the app's first requests. */
            await new Promise((resolve) => setTimeout(resolve, 300))
            if (this.readyState === 2) {
                return
            }
            const response = await mockFetch(this.url, { signal: this.abort.signal })
            if (!response.ok || !response.body) {
                this.readyState = 2
                this.fire(new Event('error'))
                return
            }
            this.readyState = 1
            this.fire(new Event('open'))
            const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
            let buffer = ''
            let lastEventId = ''
            for (;;) {
                const { value, done } = await reader.read()
                if (done) {
                    break
                }
                buffer += value
                let end: number
                while ((end = buffer.indexOf('\n\n')) !== -1) {
                    const frame = buffer.slice(0, end)
                    buffer = buffer.slice(end + 2)
                    let type = 'message'
                    const data: string[] = []
                    for (const line of frame.split('\n')) {
                        const [field, ...rest] = line.split(':')
                        const text = rest.join(':').replace(/^ /, '')
                        if (field === 'event') {
                            type = text
                        } else if (field === 'data') {
                            data.push(text)
                        } else if (field === 'id') {
                            lastEventId = text
                        }
                    }
                    if (data.length > 0 && this.readyState === 1) {
                        this.fire(new MessageEvent(type, { data: data.join('\n'), lastEventId }))
                    }
                }
            }
        } catch {
            // Closed by close(), or the stream errored; either way it is over.
        }
        if (this.readyState !== 2) {
            this.readyState = 2
            this.fire(new Event('error'))
        }
    }
}

const saved = sessionStorage.getItem(STORAGE_KEY)
if (saved) {
    try {
        restore(saved)
    } catch (error) {
        console.warn('[mock-api] could not restore the mock data, starting over', error)
        sessionStorage.removeItem(STORAGE_KEY)
    }
}
window.addEventListener('pagehide', save)
window.addEventListener(MOCK_RESET_EVENT, resetMockData)

window._env_ = { ...window._env_, API_URL: MOCK_BASE }
axios.defaults.adapter = 'fetch'
window.fetch = (input, init) => (isMock(input) ? mockFetch(input, init) : realFetch(input, init))
window.EventSource = new Proxy(RealEventSource, {
    construct: (target, [url, init]: [string | URL, EventSourceInit?]) => (String(url).startsWith(MOCK_BASE) ? new MockEventSource(url, init) : new target(url, init)),
}) as typeof EventSource
console.warn('[mock-api] this build answers API calls from an in-page mock; nothing reaches a real backend')
