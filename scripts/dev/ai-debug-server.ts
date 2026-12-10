import { appendFile, mkdir, rename, stat } from 'node:fs/promises'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { join } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { parseAiDebugEntry } from '../../src/domain/ai-debug.ts'

export const aiDebugPath = '/__dev/ai-debug'
const maxBody = 256 * 1024
const maxFile = 10 * 1024 * 1024

export function createAiDebugMiddleware(root: string, token: string, fileLimit = maxFile) {
  const directory = join(root, 'artifacts')
  const file = join(directory, 'ai-debug.jsonl')
  let writes = Promise.resolve()
  let pending = 0
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (req.url?.split('?')[0] !== aiDebugPath) return next()
    const reply = (status: number) => {
      res.writeHead(status, { 'Cache-Control': 'no-store', 'Content-Length': '0' })
      res.end()
    }
    if (req.method !== 'POST') return reply(405)
    const supplied = req.headers['x-dietdiary-debug']
    let sameOrigin = false
    try {
      const origin = new URL(String(req.headers.origin))
      sameOrigin = ['http:', 'https:'].includes(origin.protocol) && origin.host === req.headers.host
    } catch {
      /* reject missing/invalid origin */
    }
    if (
      !sameOrigin ||
      req.headers['sec-fetch-site'] === 'cross-site' ||
      typeof supplied !== 'string' ||
      Buffer.byteLength(supplied) !== Buffer.byteLength(token) ||
      !timingSafeEqual(Buffer.from(supplied), Buffer.from(token))
    )
      return reply(403)
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') return reply(415)
    if (Number(req.headers['content-length']) > maxBody) return reply(413)
    if (pending >= 64) return reply(429)
    pending++
    req.setTimeout(5000, () => req.destroy())
    try {
      const chunks: Buffer[] = []
      let size = 0
      for await (const chunk of req) {
        const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
        size += bytes.length
        if (size > maxBody) return reply(413)
        chunks.push(bytes)
      }
      let line: string
      try {
        line =
          JSON.stringify(parseAiDebugEntry(JSON.parse(Buffer.concat(chunks).toString('utf8')))) +
          '\n'
      } catch {
        return reply(400)
      }
      const write = writes.then(async () => {
        await mkdir(directory, { recursive: true })
        const size = await stat(file)
          .then((info) => info.size)
          .catch((error: NodeJS.ErrnoException) => {
            if (error.code !== 'ENOENT') throw error
            return 0
          })
        if (size && size + Buffer.byteLength(line) > fileLimit)
          await rename(file, join(directory, 'ai-debug.previous.jsonl'))
        await appendFile(file, line, { encoding: 'utf8', mode: 0o600 })
      })
      writes = write.catch(() => {})
      await write
      reply(204)
    } catch {
      console.warn('[DietDiary] Không ghi được file log AI.')
      reply(500)
    } finally {
      pending--
    }
  }
}

export function aiDebugPlugin(): Plugin {
  const token = randomBytes(24).toString('hex')
  return {
    name: 'dietdiary-local-ai-debug',
    apply: 'serve',
    config(config, env) {
      return {
        define: { __DEV_AI_LOG_TOKEN__: JSON.stringify(env.isPreview ? '' : token) },
        server: {
          fs: {
            // Vite 8.3.4 defaults; recheck this list when upgrading Vite.
            deny: [
              '.env',
              '.env.*',
              '*.{crt,pem,key,p12,pfx,cer,der}',
              '.npmrc',
              '.yarnrc.yml',
              '**/.git/**',
              ...(config.server?.fs?.deny ?? []),
              '**/artifacts/**',
            ],
          },
        },
      }
    },
    configureServer(server) {
      const middleware = createAiDebugMiddleware(server.config.root, token)
      server.middlewares.use((req, res, next) => {
        void middleware(req, res, next)
      })
    },
  }
}
