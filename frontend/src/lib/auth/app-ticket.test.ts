import { describe, expect, it } from 'vitest'
import { challengeFor, isChallenge, signAppTicket, verifyAppTicket } from './app-ticket'

const SECRET = 'test-secret'
const VERIFIER = 'v'.repeat(43)
const NOW = 1_800_000_000_000

describe('앱 로그인 티켓', () => {
  const challenge = challengeFor(VERIFIER)
  const ticket = signAppTicket({ uid: 'user-1', challenge }, SECRET, NOW)

  it('맞는 검증값이면 사용자 ID 를 돌려준다', () => {
    expect(verifyAppTicket(ticket, VERIFIER, SECRET, NOW + 1000)).toBe('user-1')
  })

  it('검증값이 다르면 거부한다 (가로챈 티켓·남이 만든 티켓)', () => {
    expect(verifyAppTicket(ticket, 'x'.repeat(43), SECRET, NOW + 1000)).toBeNull()
    expect(verifyAppTicket(ticket, '', SECRET, NOW + 1000)).toBeNull()
    expect(verifyAppTicket(ticket, undefined, SECRET, NOW + 1000)).toBeNull()
  })

  it('2분이 지나면 거부한다', () => {
    expect(verifyAppTicket(ticket, VERIFIER, SECRET, NOW + 120_001)).toBeNull()
  })

  it('서명이 다르면 거부한다', () => {
    expect(verifyAppTicket(ticket, VERIFIER, 'other-secret', NOW + 1000)).toBeNull()
    const [body] = ticket.split('.')
    const forged = Buffer.from(JSON.stringify({ uid: 'admin', ch: challenge, exp: NOW + 60_000 })).toString('base64url')
    expect(verifyAppTicket(`${forged}.${ticket.split('.')[1]}`, VERIFIER, SECRET, NOW + 1000)).toBeNull()
    expect(verifyAppTicket(body, VERIFIER, SECRET, NOW + 1000)).toBeNull()
  })

  it('형식이 깨진 티켓은 거부한다', () => {
    expect(verifyAppTicket('', VERIFIER, SECRET, NOW)).toBeNull()
    expect(verifyAppTicket('a.b.c', VERIFIER, SECRET, NOW)).toBeNull()
    expect(verifyAppTicket('!!.!!', VERIFIER, SECRET, NOW)).toBeNull()
  })

  it('challenge 형식을 검사한다 (sha256 base64url 43자)', () => {
    expect(isChallenge(challenge)).toBe(true)
    expect(isChallenge('short')).toBe(false)
    expect(isChallenge(null)).toBe(false)
    expect(isChallenge('a'.repeat(42) + '=')).toBe(false)
  })
})
