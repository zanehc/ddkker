import { describe, expect, it } from 'vitest'
import { classifyLink } from './links'

const ORIGIN = 'https://www.ddkker.com'

describe('classifyLink', () => {
  it('상대 경로는 internal', () => {
    expect(classifyLink('/courses', ORIGIN)).toBe('internal')
  })

  it('같은 origin 절대 주소는 internal', () => {
    expect(classifyLink('https://www.ddkker.com/community', ORIGIN)).toBe('internal')
  })

  it('www 유무만 다른 우리 도메인은 internal', () => {
    expect(classifyLink('https://ddkker.com/community', ORIGIN)).toBe('internal')
    expect(classifyLink('https://www.ddkker.com/courses', 'https://ddkker.com')).toBe('internal')
  })

  it('다른 사이트는 external', () => {
    expect(classifyLink('https://www.youtube.com/@x', ORIGIN)).toBe('external')
  })

  it('우리 도메인을 흉내 낸 주소는 external', () => {
    expect(classifyLink('https://ddkker.com.evil.io/x', ORIGIN)).toBe('external')
    expect(classifyLink('https://evilddkker.com/x', ORIGIN)).toBe('external')
  })

  it('http 로 내려간 우리 도메인은 external (앱 안에서 평문으로 열지 않는다)', () => {
    expect(classifyLink('http://www.ddkker.com/courses', ORIGIN)).toBe('external')
  })

  it('자료 내려받기 주소는 download', () => {
    expect(classifyLink('https://www.ddkker.com/api/resources/download/3', ORIGIN)).toBe('download')
    expect(classifyLink('/api/resources/download/3', ORIGIN)).toBe('download')
  })

  it('mailto·tel 등은 scheme', () => {
    expect(classifyLink('mailto:a@b.c', ORIGIN)).toBe('scheme')
    expect(classifyLink('tel:010-0000-0000', ORIGIN)).toBe('scheme')
  })

  it('해석할 수 없는 주소는 internal 로 두어 기본 동작에 맡긴다', () => {
    expect(classifyLink('http://[bad', ORIGIN)).toBe('internal')
  })
})
