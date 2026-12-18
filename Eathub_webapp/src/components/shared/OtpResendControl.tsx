'use client';

import * as React from 'react';
import { Clock, AlertTriangle, RotateCcw, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const DEFAULT_OTP_SESSION_SECONDS = 300; // Matches backend 5-minute OTP expiry

interface OtpResendControlProps {
  isActive: boolean;
  onResend: () => Promise<void> | void;
  onExpiredChange?: (expired: boolean) => void;
  durationSeconds?: number;
  disabled?: boolean;
}

export function OtpResendControl({
  isActive,
  onResend,
  onExpiredChange,
  durationSeconds = DEFAULT_OTP_SESSION_SECONDS,
  disabled = false,
}: OtpResendControlProps) {
  const [secondsLeft, setSecondsLeft] = React.useState(durationSeconds);
  const [isResending, setIsResending] = React.useState(false);

  React.useEffect(() => {
    if (!isActive) return;
    setSecondsLeft(durationSeconds);
    onExpiredChange?.(false);
  }, [isActive, durationSeconds]);

  React.useEffect(() => {
    if (!isActive || secondsLeft <= 0) return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [isActive, secondsLeft]);

  React.useEffect(() => {
    onExpiredChange?.(isActive && secondsLeft <= 0);
  }, [isActive, secondsLeft, onExpiredChange]);

  const isExpired = secondsLeft <= 0;
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const handleResend = async () => {
    if (isResending || disabled) return;
    setIsResending(true);
    try {
      await onResend();
      setSecondsLeft(durationSeconds);
      onExpiredChange?.(false);
    } finally {
      setIsResending(false);
    }
  };

  if (!isActive) return null;

  if (isExpired) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-2.5 text-center">
        <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>OTP session timed out. Please resend a new OTP to continue.</span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleResend}
          disabled={isResending || disabled}
          className="w-full border-orange-300 bg-white text-orange-700 hover:bg-orange-50 hover:text-orange-800 font-bold"
        >
          {isResending ? (
            <>
              <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
              Resending OTP...
            </>
          ) : (
            <>
              <RotateCcw className="mr-2 h-3.5 w-3.5" />
              Resend OTP
            </>
          )}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground">
      <Clock className="h-3.5 w-3.5 text-orange-500" />
      <span>
        OTP session expires in{' '}
        <span className="font-bold tabular-nums text-foreground">
          {mins}:{secs}
        </span>
      </span>
    </div>
  );
}
