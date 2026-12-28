import type { NextRequest } from 'next/server'

import { resolveVaultProbeConfig } from '@/server/consoleIntegrations'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type ProbeBody = {
  target?: 'vault'
  vaultUrl?: string
  vaultToken?: string
}

function jsonError(message: string, status = 400): Response {
  return Response.json({ error: message }, { status })
}

async function probeVault(body: ProbeBody): Promise<Response> {
  const config = resolveVaultProbeConfig({
    vaultUrl: body.vaultUrl,
    vaultToken: body.vaultToken,
  })

  if (!config.vaultUrl) {
    return jsonError('Vault URL is not configured.', 400)
  }

  try {
    const response = await fetch(`${config.vaultUrl}/v1/sys/health`, {
      method: 'GET',
      headers: config.vaultToken
        ? {
            'X-Vault-Token': config.vaultToken,
          }
        : undefined,
      cache: 'no-store',
    })

    const text = await response.text()

    return Response.json({
      ok: response.ok,
      target: 'vault',
      vaultUrl: config.vaultUrl,
      tokenSource: config.tokenSource,
      status: response.status,
      body: text.slice(0, 2000),
    })
  } catch (error) {
    return Response.json(
      {
        ok: false,
        target: 'vault',
        vaultUrl: config.vaultUrl,
        tokenSource: config.tokenSource,
        error: error instanceof Error ? error.message : 'Failed to probe Vault.',
      },
      { status: 502 },
    )
  }
}

export async function POST(request: NextRequest): Promise<Response> {
  let body: ProbeBody

  try {
    body = (await request.json()) as ProbeBody
  } catch {
    return jsonError('Invalid JSON body.', 400)
  }

  switch (body.target) {
    case 'vault':
      return probeVault(body)
    default:
      return jsonError('Unsupported probe target.', 400)
  }
}
