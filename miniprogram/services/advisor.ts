import { ApiError, request } from './api'

export interface AdvisorTurn {
  role: 'user' | 'assistant'
  content: string
}

interface ApiAdvisorReply {
  text: string
  bikeIds: number[]
  activeBikeId: number
}

export interface AdvisorReply {
  text: string
  bikeIds: string[]
  activeBikeId: string
}

export interface AdvisorFailure {
  kind: 'unauthorized' | 'invalid' | 'rateLimited' | 'unavailable' | 'upstream' | 'network' | 'service'
  retryAfterSeconds: number
}

function advisorHistory(history: AdvisorTurn[]): AdvisorTurn[] {
  const recent = history.slice(-10)
  const lengthInRunes = (turn: AdvisorTurn) => Array.from(turn.content).length
  let characters = recent.reduce((total, turn) => total + lengthInRunes(turn), 0)

  while (characters > 16000) {
    for (const turn of recent.splice(0, 2)) characters -= lengthInRunes(turn)
  }
  return recent
}

export async function askAdvisor(question: string, activeBikeId: string, history: AdvisorTurn[]): Promise<AdvisorReply> {
  const bikeId = Number(activeBikeId)
  const answer = await request<ApiAdvisorReply>('/advisor/chat', {
    method: 'POST',
    auth: 'required',
    timeout: 40000,
    data: {
      question,
      activeBikeId: Number.isSafeInteger(bikeId) && bikeId > 0 ? bikeId : 0,
      history: advisorHistory(history),
    },
  })

  if (!answer || typeof answer.text !== 'string' || !answer.text.trim() || !Array.isArray(answer.bikeIds)) {
    throw new Error('车型顾问返回了无效回答')
  }

  return {
    text: answer.text,
    bikeIds: answer.bikeIds.map(String),
    activeBikeId: answer.activeBikeId > 0 ? String(answer.activeBikeId) : '',
  }
}

export function advisorFailure(error: unknown): AdvisorFailure {
  const apiError = error instanceof ApiError ? error : undefined
  switch (apiError?.status) {
    case 0: return { kind: 'network', retryAfterSeconds: 0 }
    case 400: return { kind: 'invalid', retryAfterSeconds: 0 }
    case 401: return { kind: 'unauthorized', retryAfterSeconds: 0 }
    case 429: return { kind: 'rateLimited', retryAfterSeconds: apiError.retryAfterSeconds ?? 60 }
    case 502: return { kind: 'upstream', retryAfterSeconds: 0 }
    case 503: return { kind: 'unavailable', retryAfterSeconds: 0 }
    default: return { kind: 'service', retryAfterSeconds: 0 }
  }
}
