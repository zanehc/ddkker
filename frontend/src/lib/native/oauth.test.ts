import { describe, expect, it } from 'vitest'
import { callbackPath, parseAuthCallback } from './oauth'

describe('parseAuthCallback', () => {
  it('구글 복귀(code)를 읽는다', () => {
    expect(parseAuthCallback('com.ddkker.app://auth-callback?code=abc123')).toEqual({
      kind: 'code',
      code: 'abc123',
      next: null,
    })
  })

  it('카카오 복귀(ticket)를 읽고 next 를 함께 준다', () => {
    expect(parseAuthCallback('com.ddkker.app://auth-callback?ticket=t.s&next=%2Fmypage')).toEqual({
      kind: 'ticket',
      ticket: 't.s',
      next: '/mypage',
    })
  })

  it('다른 스킴·다른 호스트는 무시한다', () => {
    expect(parseAuthCallback('https://ddkker.com/auth-callback?code=x')).toBeNull()
    expect(parseAuthCallback('com.ddkker.app://other?code=x')).toBeNull()
    expect(parseAuthCallback('com.ddkker.app.evil://auth-callback?code=x')).toBeNull()
  })

  it('바깥으로 나가는 next 는 버린다', () => {
    expect(parseAuthCallback('com.ddkker.app://auth-callback?ticket=t&next=%2F%2Fevil.com')).toEqual({
      kind: 'ticket',
      ticket: 't',
      next: '/',
    })
  })

  it('파라미터가 없으면 null', () => {
    expect(parseAuthCallback('com.ddkker.app://auth-callback')).toBeNull()
    expect(parseAuthCallback('')).toBeNull()
  })

  it('로그인 실패 응답을 error 로 읽는다', () => {
    expect(
      parseAuthCallback('com.ddkker.app://auth-callback?error=access_denied&error_description=User+denied')
    ).toEqual({ kind: 'error', message: 'User denied' })
  })

  it('해시(#)로 온 값도 읽는다', () => {
    expect(parseAuthCallback('com.ddkker.app://auth-callback#code=zzz')).toEqual({
      kind: 'code',
      code: 'zzz',
      next: null,
    })
  })
})

describe('callbackPath', () => {
  it('code 는 /auth/callback 으로, 저장해 둔 next 를 붙인다', () => {
    expect(callbackPath({ kind: 'code', code: 'a b', next: null }, '/classroom')).toBe(
      '/auth/callback?code=a+b&next=%2Fclassroom'
    )
  })

  it('ticket 은 /auth/app-callback 으로, 주소에 실려 온 next 가 우선', () => {
    expect(callbackPath({ kind: 'ticket', ticket: 't.s', next: '/mypage' }, '/classroom')).toBe(
      '/auth/app-callback?ticket=t.s&next=%2Fmypage'
    )
  })

  it('저장해 둔 next 가 바깥 주소면 홈으로', () => {
    expect(callbackPath({ kind: 'code', code: 'a', next: null }, 'https://evil.com')).toBe(
      '/auth/callback?code=a&next=%2F'
    )
  })
})
