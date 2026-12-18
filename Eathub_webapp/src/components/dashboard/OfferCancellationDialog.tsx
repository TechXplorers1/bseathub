'use client';

import * as React from 'react';
import {
  Megaphone,
  Flame,
  Users,
  UserCheck,
  Loader2,
  AlertTriangle,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { OfferCancelPayload } from '@/services/api';

export interface OfferCancellationTarget {
  id: string;
  name: string;
  offerType?: string;
  offerValue?: number;
  offerDescription?: string;
}

interface OfferCancellationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (payload: OfferCancelPayload) => Promise<void> | void;
  item: OfferCancellationTarget | null;
  providerName?: string;
}

const PRESET_REASONS = [
  'Stock exhausted',
  'Limited-time promo ended',
  'Menu price updated',
  'Kitchen capacity full',
  'Seasonal offer closed',
];

function buildSuggestedTitle(itemName: string, providerName?: string): string {
  const cleanItem = itemName || 'Menu Item';
  return providerName
    ? `Offer Ended: ${cleanItem} at ${providerName}`
    : `Offer Ended: ${cleanItem}`;
}

function buildSuggestedMessage(
  item: OfferCancellationTarget | null,
  reason: string,
  providerName?: string
): string {
  const itemName = item?.name || 'this dish';
  const offerLabel = item?.offerType ? `${item.offerType} ` : '';
  const where = providerName ? ` at ${providerName}` : '';
  const trimmedReason = reason.trim();

  if (trimmedReason) {
    return `Heads up! Our ${offerLabel}offer on ${itemName}${where} has been cancelled (${trimmedReason}). Stay tuned for upcoming deals!`;
  }
  return `Heads up! Our ${offerLabel}offer on ${itemName}${where} has ended. Stay tuned for upcoming deals!`;
}

export function OfferCancellationDialog({
  isOpen,
  onClose,
  onConfirm,
  item,
  providerName,
}: OfferCancellationDialogProps) {
  const [reason, setReason] = React.useState('');
  const [notifyUsers, setNotifyUsers] = React.useState(true);
  const [audience, setAudience] = React.useState<'ALL_CUSTOMERS' | 'TARGETED'>('ALL_CUSTOMERS');
  const [announcementTitle, setAnnouncementTitle] = React.useState('');
  const [announcementMessage, setAnnouncementMessage] = React.useState('');
  const [hasCustomMessage, setHasCustomMessage] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (isOpen && item) {
      setReason('');
      setNotifyUsers(true);
      setAudience('ALL_CUSTOMERS');
      setAnnouncementTitle(buildSuggestedTitle(item.name, providerName));
      setAnnouncementMessage(buildSuggestedMessage(item, '', providerName));
      setHasCustomMessage(false);
      setIsSubmitting(false);
    }
  }, [isOpen, item, providerName]);

  const handleReasonChange = (nextReason: string) => {
    setReason(nextReason);
    if (!hasCustomMessage) {
      setAnnouncementMessage(buildSuggestedMessage(item, nextReason, providerName));
    }
  };

  const handleResetMessage = () => {
    setHasCustomMessage(false);
    setAnnouncementMessage(buildSuggestedMessage(item, reason, providerName));
  };

  const isSubmitDisabled =
    isSubmitting ||
    !reason.trim() ||
    (notifyUsers && (!announcementTitle.trim() || !announcementMessage.trim()));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitDisabled) return;

    setIsSubmitting(true);
    try {
      await onConfirm({
        reason: reason.trim(),
        announcementTitle: announcementTitle.trim(),
        announcementMessage: announcementMessage.trim(),
        notifyUsers,
        audience,
      });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isSubmitting && onClose()}>
      <DialogContent className="sm:max-w-[540px] p-0 overflow-hidden border-none shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-gradient-to-br from-red-600 via-orange-600 to-amber-600 p-6 text-white text-center shrink-0">
          <div className="inline-flex p-3 bg-white/20 rounded-full mb-3">
            <Megaphone size={28} />
          </div>
          <DialogTitle className="text-2xl font-black uppercase tracking-tight text-white mb-1">
            Cancel Offer &amp; Announce
          </DialogTitle>
          <DialogDescription className="text-orange-100 font-medium text-sm flex flex-wrap items-center justify-center gap-2">
            <span>Stopping deal for &ldquo;{item?.name || 'Item'}&rdquo;</span>
            {item?.offerType && (
              <Badge className="bg-white/20 hover:bg-white/25 text-white border-none text-[10px] font-black uppercase">
                {item.offerType}
              </Badge>
            )}
          </DialogDescription>
        </div>

        <ScrollArea className="flex-1 overflow-y-auto">
          <form id="offer-cancel-form" onSubmit={handleSubmit} className="p-6 space-y-5 bg-white">
            {/* Cancellation Reason */}
            <div className="space-y-2.5">
              <Label htmlFor="offer-cancel-reason" className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 text-red-500" />
                Reason for Cancellation <span className="text-red-500">*</span>
              </Label>

              <div className="flex flex-wrap gap-1.5">
                {PRESET_REASONS.map((preset) => {
                  const active = reason === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleReasonChange(preset)}
                      className={`px-3 py-1 rounded-full text-xs font-bold border transition-all ${
                        active
                          ? 'bg-red-600 text-white border-red-600 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-orange-300 hover:bg-orange-50'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>

              <Textarea
                id="offer-cancel-reason"
                placeholder="e.g. Limited promotional stock has sold out for today..."
                value={reason}
                onChange={(e) => handleReasonChange(e.target.value)}
                className="min-h-[76px] rounded-xl border-slate-200 focus-visible:ring-orange-500/20"
              />
            </div>

            {/* Notify Users Toggle */}
            <div className="flex items-center justify-between rounded-xl border-2 border-orange-100 bg-orange-50/30 p-4">
              <div className="space-y-0.5 pr-4">
                <Label htmlFor="notify-users-switch" className="text-sm font-bold text-orange-950 cursor-pointer">
                  Send Announcement to Users
                </Label>
                <p className="text-xs text-orange-800/75 font-medium">
                  Notifies users in their Notifications bell and push alerts that this offer has ended.
                </p>
              </div>
              <Switch
                id="notify-users-switch"
                checked={notifyUsers}
                onCheckedChange={setNotifyUsers}
                className="data-[state=checked]:bg-orange-600"
              />
            </div>

            {/* Announcement Composer */}
            {notifyUsers && (
              <div className="space-y-4 rounded-2xl border border-orange-100 bg-orange-50/15 p-4 animate-in fade-in slide-in-from-top-2 duration-300">
                {/* Audience Selection */}
                <div className="space-y-2">
                  <Label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                    Announcement Audience
                  </Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setAudience('ALL_CUSTOMERS')}
                      className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-all ${
                        audience === 'ALL_CUSTOMERS'
                          ? 'border-orange-500 bg-white shadow-sm ring-2 ring-orange-500/15'
                          : 'border-slate-200 bg-white/60 hover:bg-white'
                      }`}
                    >
                      <Users className={`h-4 w-4 mt-0.5 shrink-0 ${audience === 'ALL_CUSTOMERS' ? 'text-orange-600' : 'text-slate-400'}`} />
                      <div>
                        <p className="text-xs font-bold text-slate-900">All Customers</p>
                        <p className="text-[10px] text-muted-foreground">Broadcast to all EatHub users</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAudience('TARGETED')}
                      className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-all ${
                        audience === 'TARGETED'
                          ? 'border-orange-500 bg-white shadow-sm ring-2 ring-orange-500/15'
                          : 'border-slate-200 bg-white/60 hover:bg-white'
                      }`}
                    >
                      <UserCheck className={`h-4 w-4 mt-0.5 shrink-0 ${audience === 'TARGETED' ? 'text-orange-600' : 'text-slate-400'}`} />
                      <div>
                        <p className="text-xs font-bold text-slate-900">Past Customers &amp; Followers</p>
                        <p className="text-[10px] text-muted-foreground">Ordered or favorited your store</p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Announcement Title */}
                <div className="space-y-1.5">
                  <Label htmlFor="announcement-title" className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                    Announcement Headline
                  </Label>
                  <Input
                    id="announcement-title"
                    value={announcementTitle}
                    onChange={(e) => setAnnouncementTitle(e.target.value)}
                    placeholder="Offer Ended: ..."
                    className="h-10 rounded-xl border-orange-100 bg-white font-semibold"
                  />
                </div>

                {/* Announcement Body */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="announcement-message" className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <Sparkles className="h-3 w-3 text-orange-500" />
                      Message to Users
                    </Label>
                    {hasCustomMessage && (
                      <button
                        type="button"
                        onClick={handleResetMessage}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-orange-600 hover:underline"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Use suggested
                      </button>
                    )}
                  </div>
                  <Textarea
                    id="announcement-message"
                    value={announcementMessage}
                    onChange={(e) => {
                      setHasCustomMessage(true);
                      setAnnouncementMessage(e.target.value);
                    }}
                    placeholder="Write the announcement customers will see..."
                    maxLength={280}
                    className="min-h-[84px] rounded-xl border-orange-100 bg-white text-sm"
                  />
                  <div className="flex justify-end text-[10px] font-medium text-muted-foreground">
                    {announcementMessage.length}/280
                  </div>
                </div>

                {/* Live Customer Notification Preview */}
                <div className="space-y-1.5">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                    Customer Notification Preview
                  </p>
                  <div className="flex items-start gap-3 p-3.5 rounded-xl border border-orange-200/80 bg-white shadow-sm">
                    <div className="h-9 w-9 rounded-full bg-orange-50 border border-orange-200 flex items-center justify-center shrink-0">
                      <Flame className="h-4 w-4 text-orange-600" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-black text-slate-900 truncate">
                          {announcementTitle || 'Offer Ended'}
                        </p>
                        <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                        {announcementMessage || 'Your announcement message will appear here.'}
                      </p>
                      <div className="flex items-center justify-between pt-0.5">
                        <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/70">
                          Just now
                        </span>
                        <span className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded-full border border-orange-200 bg-orange-50 text-orange-700">
                          OFFER
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </form>
        </ScrollArea>

        <DialogFooter className="gap-2 sm:gap-2 p-4 px-6 border-t bg-white shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
            className="flex-1 rounded-xl font-black uppercase text-[10px] tracking-widest h-11"
          >
            Keep Offer
          </Button>
          <Button
            type="submit"
            form="offer-cancel-form"
            disabled={isSubmitDisabled}
            className="flex-1 bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700 text-white font-black uppercase text-[10px] tracking-widest shadow-lg shadow-red-500/20 h-11 rounded-xl"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : notifyUsers ? (
              'Cancel Offer & Announce'
            ) : (
              'Cancel Offer'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
