import { describe, expect, it } from "vitest";
import { getAdjacentLessons, progressPercent } from "@/lib/lesson-nav";

const L = (id: number, sort_order: number) => ({ id, sort_order });

describe("getAdjacentLessons", () => {
  const lessons = [L(30, 3), L(10, 1), L(20, 2)];
  it("정렬 안 된 배열에서도 prev/next를 sort_order 기준으로 찾는다", () => {
    const r = getAdjacentLessons(lessons, 20);
    expect(r.prev?.id).toBe(10);
    expect(r.next?.id).toBe(30);
  });
  it("첫 레슨은 prev가 null", () => {
    const r = getAdjacentLessons(lessons, 10);
    expect(r.prev).toBeNull();
    expect(r.next?.id).toBe(20);
  });
  it("마지막 레슨은 next가 null", () => {
    const r = getAdjacentLessons(lessons, 30);
    expect(r.next).toBeNull();
    expect(r.prev?.id).toBe(20);
  });
  it("없는 id면 둘 다 null", () => {
    expect(getAdjacentLessons(lessons, 999)).toEqual({ prev: null, next: null });
  });
});

describe("progressPercent", () => {
  it("total 0이면 0", () => expect(progressPercent(0, 0)).toBe(0));
  it("반올림", () => {
    expect(progressPercent(3, 1)).toBe(33);
    expect(progressPercent(3, 3)).toBe(100);
  });
});

import { pickContinueLesson } from "@/lib/lesson-nav";
describe("pickContinueLesson", () => {
  const ls = [L(3, 3), L(1, 1), L(2, 2)];
  it("첫 미완료 레슨", () => expect(pickContinueLesson(ls, new Set([1]))?.id).toBe(2));
  it("전부 완료면 첫 레슨", () => expect(pickContinueLesson(ls, new Set([1, 2, 3]))?.id).toBe(1));
  it("시작 전이면 첫 레슨", () => expect(pickContinueLesson(ls, new Set())?.id).toBe(1));
  it("빈 목록은 null", () => expect(pickContinueLesson([], new Set())).toBeNull());
});
