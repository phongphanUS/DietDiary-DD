const { verify, createHash } = require('node:crypto')
const MAX_BYTES = 300 * 1024 * 1024
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
function verifyManifest(envelope, publicKey, platform, currentVersion, currentBuild = 0) {
  if (
    !envelope ||
    typeof envelope.payload !== 'string' ||
    typeof envelope.signature !== 'string' ||
    envelope.payload.length > 65000 ||
    envelope.signature.length > 2048
  )
    throw new Error('Invalid update envelope')
  const bytes = Buffer.from(envelope.payload, 'base64')
  if (!verify('RSA-SHA256', bytes, publicKey, Buffer.from(envelope.signature, 'base64')))
    throw new Error('Invalid update signature')
  const value = JSON.parse(bytes.toString('utf8'))
  if (
    value.platform !== platform ||
    !/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(value.version) ||
    !Number.isSafeInteger(value.build) ||
    value.build < 1 ||
    !Number.isSafeInteger(value.size) ||
    value.size < 1 ||
    value.size > MAX_BYTES ||
    !/^[a-f0-9]{64}$/.test(value.sha256) ||
    !Array.isArray(value.parts) ||
    !value.parts.length ||
    value.parts.length > 30
  )
    throw new Error('Invalid update manifest')
  const names = new Set()
  let total = 0
  for (const part of value.parts) {
    if (
      typeof part.name !== 'string' ||
      !new RegExp(`^${platform}/[0-9.]+/part-[0-9]{3}\\.bin$`).test(part.name) ||
      names.has(part.name) ||
      !Number.isSafeInteger(part.size) ||
      part.size <= 0 ||
      part.size > 16 * 1024 * 1024 ||
      !/^[a-f0-9]{64}$/.test(part.sha256)
    )
      throw new Error('Invalid update part')
    total += part.size
    names.add(part.name)
  }
  if (total !== value.size) throw new Error('Invalid update size')
  const compare = (a, b) => {
    const aa = a.split('.').map(Number),
      bb = b.split('.').map(Number)
    for (let i = 0; i < 3; i++) {
      if (aa[i] !== bb[i]) return Math.sign(aa[i] - bb[i])
    }
    return 0
  }
  return {
    ...value,
    newer:
      platform === 'android'
        ? value.build > currentBuild
        : compare(value.version, currentVersion) > 0,
  }
}
function updateBase(config) {
  const url = new URL(config.baseUrl)
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.port ||
    url.search ||
    url.hash ||
    !url.pathname.endsWith('/storage/v1/object/public/app-updates/')
  )
    throw new Error('Invalid update source')
  return url.href
}
module.exports = { verifyManifest, sha256, updateBase, MAX_BYTES }
