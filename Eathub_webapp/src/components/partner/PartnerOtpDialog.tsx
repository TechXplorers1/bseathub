'use client';

import * as React from 'react';
import type { UseFormReturn } from 'react-hook-form';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { OtpResendControl } from '@/components/shared/OtpResendControl';

interface PartnerOtpDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  email: string;
  otpForm: UseFormReturn<{ otp: string }>;
  isSubmitting: boolean;
  onVerify: (otpData: { otp: string }) => Promise<void> | void;
  onResendOtp: () => Promise<void>;
}

export function PartnerOtpDialog({
  isOpen,
  onOpenChange,
  email,
  otpForm,
  isSubmitting,
  onVerify,
  onResendOtp,
}: PartnerOtpDialogProps) {
  const [isOtpExpired, setIsOtpExpired] = React.useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setIsOtpExpired(false);
    }
  }, [isOpen]);

  const handleResend = async () => {
    otpForm.reset({ otp: '' });
    await onResendOtp();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">Verify Your Email</DialogTitle>
          <DialogDescription className="text-sm">
            We&apos;ve sent a 6-digit code to <span className="font-semibold">{email}</span>
          </DialogDescription>
        </DialogHeader>

        <Form {...otpForm}>
          <form onSubmit={otpForm.handleSubmit(onVerify)} className="space-y-4 py-2">
            <FormField
              control={otpForm.control}
              name="otp"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="000000"
                      className="text-center text-2xl font-bold tracking-[0.5em] h-14 border-2 focus-visible:ring-orange-500"
                      maxLength={6}
                      disabled={isSubmitting || isOtpExpired}
                      autoFocus
                    />
                  </FormControl>
                  <FormMessage className="text-center text-xs" />
                </FormItem>
              )}
            />

            <OtpResendControl
              isActive={isOpen}
              onResend={handleResend}
              onExpiredChange={setIsOtpExpired}
              disabled={isSubmitting}
            />

            <Button
              type="submit"
              className="w-full h-11 text-base bg-orange-600 hover:bg-orange-700"
              disabled={isSubmitting || isOtpExpired}
            >
              {isSubmitting ? 'Verifying...' : 'Verify & Register'}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
