"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { createClient } from "@/lib/supabase/client";

const won = (n: number) => `₩${n.toLocaleString("ko-KR")}`;

type Props = {
  courseId: number;
  price: number;
  orderName: string;
  /** 비로그인이면 null */
  userId: string | null;
  /** 이미 구매(수강권 보유) 여부 */
  enrolled: boolean;
  /** 결제 성공/수강하기 시 이동 경로 */
  successHref?: string;
  variant?: "primary" | "secondary";
  className?: string;
};

type PayMethodOption = {
  key: string;
  label: string;
  channelKey: string;
  payMethod: "CARD" | "EASY_PAY";
};

/**
 * 결제수단 목록을 환경변수(채널 키)로부터 구성한다.
 *   - NEXT_PUBLIC_PORTONE_CHANNEL_KEY_CARD     → 신용카드
 *   - NEXT_PUBLIC_PORTONE_CHANNEL_KEY_EASYPAY  → 간편결제
 *   - NEXT_PUBLIC_PORTONE_CHANNEL_KEY          → (구버전 호환) 간편결제로 취급
 * 설정된 채널이 2개면 사용자가 선택, 1개면 그대로 사용한다.
 *
 * KPN은 단일 채널이 카드·간편결제를 모두 처리하므로 두 변수에 같은 채널 키를 넣는다.
 * (PG를 분리 운영할 때만 서로 다른 채널 키를 넣으면 된다.)
 */
function getPayMethods(): PayMethodOption[] {
  const cardCh = process.env.NEXT_PUBLIC_PORTONE_CHANNEL_KEY_CARD;
  const easyCh =
    process.env.NEXT_PUBLIC_PORTONE_CHANNEL_KEY_EASYPAY ||
    process.env.NEXT_PUBLIC_PORTONE_CHANNEL_KEY;

  const methods: PayMethodOption[] = [];
  if (cardCh)
    methods.push({ key: "card", label: "신용카드", channelKey: cardCh, payMethod: "CARD" });
  if (easyCh)
    methods.push({ key: "easypay", label: "간편결제", channelKey: easyCh, payMethod: "EASY_PAY" });
  return methods;
}

/**
 * 프리미엄 강의 구매 버튼 (상태별 CTA).
 *   - 구매완료(enrolled)   → "수강하기"
 *   - 비로그인(userId 없음) → "로그인 후 구매"
 *   - 로그인·미구매         → 결제수단 선택 + "구매하기 ₩{price}" → 포트원 결제 실행
 */
export function PurchaseButton({
  courseId,
  price,
  orderName,
  userId,
  enrolled,
  successHref = "/classroom",
  variant = "primary",
  className,
}: Props) {
  const router = useRouter();
  const methods = getPayMethods();
  const [methodKey, setMethodKey] = useState(methods[0]?.key ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phone, setPhone] = useState("");

  // 구매완료
  if (enrolled) {
    return (
      <Button href={successHref} variant={variant} size="lg" className={className}>
        수강하기
      </Button>
    );
  }

  // 비로그인
  if (!userId) {
    return (
      <Button
        href="/auth/login?next=/premium"
        variant={variant}
        size="lg"
        className={className}
      >
        로그인 후 구매
      </Button>
    );
  }

  async function handlePurchase() {
    setError(null);

    // 결제창 PG가 구매자 연락처를 요구할 수 있어 수집한다. (구글 로그인엔 없으므로 입력받음)
    const phoneNumber = phone.replace(/[^0-9]/g, "");
    if (phoneNumber.length < 10 || phoneNumber.length > 11) {
      setError("휴대폰 번호를 정확히 입력해 주세요. (숫자만, 예: 01012345678)");
      return;
    }

    const storeId = process.env.NEXT_PUBLIC_PORTONE_STORE_ID;
    const method = methods.find((m) => m.key === methodKey) ?? methods[0];
    if (!storeId || !method) {
      setError("결제 모듈이 아직 설정되지 않았습니다. 관리자에게 문의해 주세요.");
      return;
    }

    setLoading(true);
    try {
      // 결제창 PG가 구매자 이메일을 요구한다. 세션에서 직접 확보(호출부 의존 X).
      const supabase = createClient();
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();
      const email = authUser?.email ?? undefined;
      const fullName =
        (authUser?.user_metadata?.full_name as string | undefined) ??
        (authUser?.user_metadata?.name as string | undefined) ??
        undefined;

      if (!email) {
        setError("결제를 위해 이메일 정보가 필요합니다. 다시 로그인 후 시도해 주세요.");
        setLoading(false);
        return;
      }

      const PortOne = await import("@portone/browser-sdk/v2");
      // KPN은 paymentId에 0-9a-zA-Z만 허용한다. 하이픈/언더스코어 금지.
      const paymentId = `pay${crypto.randomUUID().replace(/-/g, "")}`;

      const response = await PortOne.requestPayment({
        storeId,
        channelKey: method.channelKey,
        paymentId,
        orderName,
        totalAmount: price,
        currency: "CURRENCY_KRW",
        payMethod: method.payMethod,
        customer: { email, fullName, phoneNumber },
        customData: { userId, courseId },
        // 모바일 리다이렉트 결제 복귀 경로 (결제완료 페이지가 서버 검증 수행)
        redirectUrl: `${window.location.origin}/premium/complete?courseId=${courseId}`,
      });

      if (!response || response.code != null) {
        setError(response?.message ?? "결제가 취소되었거나 실패했습니다.");
        setLoading(false);
        return;
      }

      // 결제완료 페이지로 이동 → 서버 검증·수강권 부여·결과 표시 (멱등)
      router.push(
        `/premium/complete?paymentId=${encodeURIComponent(
          response.paymentId ?? paymentId
        )}&courseId=${courseId}`
      );
    } catch (e) {
      setError((e as Error).message ?? "결제 처리 중 오류가 발생했습니다.");
      setLoading(false);
    }
  }

  return (
    <div className={className}>
      {/* 1단계: 결제수단 선택 (2개 이상일 때만 노출) */}
      {methods.length > 1 && (
        <div className="flex gap-2 mb-4">
          {methods.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setMethodKey(m.key)}
              aria-pressed={methodKey === m.key}
              className={`flex-1 min-h-[44px] rounded-md border text-sm font-medium transition-colors ${
                methodKey === m.key
                  ? "border-primary bg-primary/5 text-primary"
                  : "border-hairline bg-canvas text-muted hover:border-primary/40"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}

      {/* 2단계: 구매자 휴대폰 번호 (결제창 PG 요구사항) */}
      <div className="mb-4">
        <label htmlFor={`purchase-phone-${courseId}`} className="block mb-1.5 text-sm font-medium text-ink">
          휴대폰 번호
        </label>
        <input
          id={`purchase-phone-${courseId}`}
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="예: 01012345678"
          className="w-full min-h-[48px] px-3 rounded-md border border-hairline bg-canvas text-base text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
        <p className="mt-1.5 text-xs text-muted">결제 영수증·본인확인에 사용됩니다.</p>
      </div>

      {/* 3단계: 결제 (전체 폭) */}
      <Button
        onClick={handlePurchase}
        variant={variant}
        size="lg"
        className="w-full"
        disabled={loading}
      >
        {loading ? "결제 진행 중…" : `구매하기 ${won(price)}`}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600 leading-snug">{error}</p>
      )}
    </div>
  );
}
