import dns from 'node:dns'
import net from 'node:net'

// Read-only diagnostics: no credentials, remote writes or system settings.
async function lookup(host) {
  return new Promise((resolve) => {
    let finished = false
    const timer = setTimeout(() => {
      finished = true
      resolve({ host, result: 'timeout' })
    }, 4000)
    dns.lookup(host, (error) => {
      if (finished) return
      clearTimeout(timer)
      resolve({ host, result: error?.code ?? 'resolved' })
    })
  })
}
async function loopback() {
  return new Promise((resolve) => {
    const server = net.createServer((socket) => socket.end('ok'))
    server.once('error', (error) => resolve('listen:' + error.code))
    server.listen(0, '127.0.0.1', () => {
      const client = net.connect({ host: '127.0.0.1', port: server.address().port })
      let finished = false
      function finish(result) {
        if (finished) return
        finished = true
        client.destroy()
        server.close()
        resolve(result)
      }
      client.setTimeout(2500, () => finish('timeout'))
      client.once('data', () => finish('ok'))
      client.once('error', (error) => finish(error.code))
    })
  })
}
const dnsResults = await Promise.all(['github.com', 'registry.npmjs.org', 'google.com'].map(lookup))
const tcpResult = await loopback()
console.log(JSON.stringify({ dns: dnsResults, loopback: tcpResult }, null, 2))
process.exitCode =
  dnsResults.every((item) => item.result === 'resolved') && tcpResult === 'ok' ? 0 : 1
