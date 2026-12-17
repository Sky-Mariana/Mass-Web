// IPC uses structured cloning, which cannot accept Vue reactive proxies.
// DTOs are JSON values; normalizing at the boundary also keeps browser and desktop calls consistent.
export function requestPayload(value: object): Record<string, unknown> {
  const json = JSON.stringify(value)
  if (json.length > 100000) throw new Error('请求内容超过允许的大小')
  return JSON.parse(json) as Record<string, unknown>
}
