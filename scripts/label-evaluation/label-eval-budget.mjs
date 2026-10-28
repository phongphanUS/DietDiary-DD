// Pure budget policy. Prices are the explicitly approved Luna evaluation rates.
export function requestUpperBoundUsd(inputTokens, maxOutputTokens) {
  if (![inputTokens, maxOutputTokens].every((n) => Number.isSafeInteger(n) && n > 0))
    throw new Error('invalid_token_bound')
  return (inputTokens * 0.2 + maxOutputTokens * 1.2) / 1e6
}

export function reserve(ledger, id, inputBound, outputBound) {
  if (ledger.entries.some((e) => e.id === id)) throw new Error('already_attempted_no_retry')
  const reservedUsd = requestUpperBoundUsd(inputBound, outputBound)
  const committed = ledger.entries.reduce((sum, e) => sum + (e.chargedUsd ?? e.reservedUsd), 0)
  if (committed + reservedUsd > ledger.apiCapUsd + 1e-12) return null
  return { id, inputBound, outputBound, reservedUsd, status: 'reserved' }
}

export function settle(entry, usage) {
  if (![usage?.input, usage?.output].every((n) => Number.isSafeInteger(n) && n >= 0))
    return { ...entry, chargedUsd: entry.reservedUsd, status: 'unknown_usage_reserved_in_full' }
  const chargedUsd = (usage.input * 0.2 + usage.output * 1.2) / 1e6
  return {
    ...entry,
    usage,
    chargedUsd,
    status:
      usage.input > entry.inputBound || usage.output > entry.outputBound
        ? 'token_bound_exceeded_stop'
        : 'settled',
  }
}
