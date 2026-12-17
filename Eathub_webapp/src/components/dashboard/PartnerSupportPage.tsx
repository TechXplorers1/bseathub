'use client';

import { useEffect, useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PhoneNumberInput } from '@/components/ui/phone-number-input';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  LifeBuoy,
  Loader2,
  Mail,
  Send,
} from 'lucide-react';
import {
  fetchChefProfile,
  fetchHomeFoodProfile,
  fetchPartnerSupportIssues,
  fetchRestaurantProfile,
  submitSupportIssue,
  type SupportTicketResponse,
} from '@/services/api';
import {
  buildFullPhoneNumber,
  DEFAULT_COUNTRY_CODE,
  isValidMobileForCountry,
  splitPhoneNumber,
} from '@/lib/phone-utils';
import { useToast } from '@/hooks/use-toast';

type PartnerType = 'Restaurant' | 'HomeFood' | 'Chef';

interface PartnerSupportPageProps {
  partnerType: PartnerType;
}

const CATEGORIES = [
  'Order Issue',
  'Menu & Pricing',
  'Payout & Billing',
  'Account & Profile',
  'Technical Bug',
  'Other',
];

const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

const STORAGE_ID_KEY: Record<PartnerType, string> = {
  Restaurant: 'restaurantId',
  HomeFood: 'homeFoodId',
  Chef: 'chefId',
};

export function PartnerSupportPage({ partnerType }: PartnerSupportPageProps) {
  const { toast } = useToast();

  const [partnerId, setPartnerId] = useState<string>('');
  const [partnerName, setPartnerName] = useState('');
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [countryCode, setCountryCode] = useState(DEFAULT_COUNTRY_CODE);
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState('Order Issue');
  const [priority, setPriority] = useState('Medium');
  const [orderReference, setOrderReference] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [tickets, setTickets] = useState<SupportTicketResponse[]>([]);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'warning' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    const loadContext = async () => {
      const id = localStorage.getItem(STORAGE_ID_KEY[partnerType]) || '';
      const storedEmail = localStorage.getItem('userEmail') || '';
      const storedName = localStorage.getItem('userName') || '';

      setPartnerId(id);
      setSenderEmail(storedEmail);
      setSenderName(storedName);
      setPartnerName(storedName);

      if (id) {
        try {
          if (partnerType === 'Restaurant') {
            const data = await fetchRestaurantProfile(id);
            if (data?.name) setPartnerName(data.name);
            if (data?.ownerName) setSenderName(data.ownerName);
            const parsed = splitPhoneNumber(data?.mobileNumber);
            setCountryCode(parsed.countryCode);
            setPhone(parsed.mobileNumber);
          } else if (partnerType === 'HomeFood') {
            const data = await fetchHomeFoodProfile(id);
            if (data?.name) setPartnerName(data.name);
            if (data?.fullName) setSenderName(data.fullName);
            const parsed = splitPhoneNumber(data?.contactNumber, data?.countryCode);
            setCountryCode(parsed.countryCode);
            setPhone(parsed.mobileNumber);
          } else {
            const data = await fetchChefProfile(id);
            if (data?.name) setPartnerName(data.name);
            if (data?.fullName) setSenderName(data.fullName);
            const parsed = splitPhoneNumber(data?.contactNumber, data?.countryCode);
            setCountryCode(parsed.countryCode);
            setPhone(parsed.mobileNumber);
          }
        } catch {
          // Non-fatal; partner can still enter details manually
        }
      }

      try {
        const history = await fetchPartnerSupportIssues(id, storedEmail);
        setTickets(Array.isArray(history) ? history : []);
      } catch {
        setTickets([]);
      } finally {
        setLoadingTickets(false);
      }
    };

    loadContext();
  }, [partnerType]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackBanner(null);

    if (!senderEmail.trim()) {
      setFeedbackBanner({ type: 'error', message: 'Please enter your contact email address.' });
      return;
    }
    if (!subject.trim()) {
      setFeedbackBanner({ type: 'error', message: 'Please enter an issue subject.' });
      return;
    }
    if (!description.trim()) {
      setFeedbackBanner({ type: 'error', message: 'Please describe the issue in detail.' });
      return;
    }
    if (phone.trim() && !isValidMobileForCountry(countryCode, phone)) {
      setFeedbackBanner({
        type: 'error',
        message: 'Please enter a valid phone number for the selected country code.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitSupportIssue({
        partnerType,
        partnerId: partnerId || undefined,
        partnerName: partnerName.trim() || undefined,
        senderName: senderName.trim() || undefined,
        senderEmail: senderEmail.trim(),
        senderPhone: phone.trim() ? buildFullPhoneNumber(countryCode, phone) : undefined,
        category,
        priority,
        subject: subject.trim(),
        description: description.trim(),
        orderReference: orderReference.trim() || undefined,
      });

      setTickets((prev) => [result, ...prev]);
      setSubject('');
      setDescription('');
      setOrderReference('');

      if (result.emailSent) {
        const msg = `Issue #${result.id.slice(0, 8)} emailed to admin (${result.adminEmail || 'support'}).`;
        setFeedbackBanner({ type: 'success', message: msg });
        toast({ title: 'Issue Sent to Admin', description: msg });
      } else {
        const msg = `Issue #${result.id.slice(0, 8)} was saved, but email delivery failed: ${result.emailError || 'SMTP error'}`;
        setFeedbackBanner({ type: 'warning', message: msg });
        toast({
          variant: 'destructive',
          title: 'Email Delivery Issue',
          description: msg,
        });
      }
    } catch (err: any) {
      const msg = err?.message || 'Failed to send support issue to admin.';
      setFeedbackBanner({ type: 'error', message: msg });
      toast({
        variant: 'destructive',
        title: 'Submission Failed',
        description: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 w-full min-w-0">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2">
          <LifeBuoy className="h-7 w-7 text-primary shrink-0" />
          Support &amp; Help
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Report operational, menu, payout, or technical issues directly to the EatHub Admin team by email.
        </p>
      </div>

      {feedbackBanner && (
        <div
          className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm ${
            feedbackBanner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : feedbackBanner.type === 'warning'
              ? 'border-amber-200 bg-amber-50 text-amber-800'
              : 'border-destructive/30 bg-destructive/10 text-destructive'
          }`}
        >
          {feedbackBanner.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          )}
          <span>{feedbackBanner.message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 min-w-0">
          <form onSubmit={handleSubmit}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-primary" />
                Mail an Issue to Admin
              </CardTitle>
              <CardDescription>
                Fill in the details below and an email will be sent directly to Admin with your partner details attached.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="support-partner-name">Partner / Business Name</Label>
                  <Input
                    id="support-partner-name"
                    value={partnerName}
                    onChange={(e) => setPartnerName(e.target.value)}
                    placeholder="Your business name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="support-sender-name">Your Name</Label>
                  <Input
                    id="support-sender-name"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Full name"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="support-sender-email">
                    Reply-To Email <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="support-sender-email"
                    type="email"
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    placeholder="partner@example.com"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="support-phone">Contact Phone (Optional)</Label>
                  <PhoneNumberInput
                    id="support-phone"
                    countryCode={countryCode}
                    onCountryCodeChange={(code) => setCountryCode(code)}
                    value={phone}
                    onValueChange={(digits) => setPhone(digits)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Issue Category</Label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((item) => (
                        <SelectItem key={item} value={item}>
                          {item}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Priority</Label>
                  <Select value={priority} onValueChange={setPriority}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PRIORITIES.map((item) => (
                        <SelectItem key={item} value={item}>
                          {item}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="support-order-ref">Order / Booking ID</Label>
                  <Input
                    id="support-order-ref"
                    value={orderReference}
                    onChange={(e) => setOrderReference(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="support-subject">
                  Subject <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="support-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Brief summary of the issue"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="support-description">
                  Issue Details <span className="text-red-500">*</span>
                </Label>
                <Textarea
                  id="support-description"
                  rows={5}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what happened, steps to reproduce, or what help you need from admin..."
                  required
                />
              </div>
            </CardContent>

            <CardFooter className="flex justify-end">
              <Button type="submit" disabled={submitting} className="gap-2">
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending Mail...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Send Issue to Admin
                  </>
                )}
              </Button>
            </CardFooter>
          </form>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Clock className="h-5 w-5 text-muted-foreground" />
              Submitted Issues
            </CardTitle>
            <CardDescription>
              Recent support emails and tickets sent from your account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loadingTickets ? (
              <div className="flex items-center justify-center py-8 text-sm text-muted-foreground gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading history...
              </div>
            ) : tickets.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No issues submitted yet.
              </div>
            ) : (
              <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                {tickets.map((ticket) => (
                  <div
                    key={ticket.id}
                    className="rounded-lg border p-3 space-y-1.5 text-sm bg-muted/20"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold leading-snug line-clamp-2">
                        {ticket.subject}
                      </p>
                      <Badge
                        variant={ticket.emailSent ? 'default' : 'outline'}
                        className="shrink-0 whitespace-nowrap text-[10px]"
                      >
                        {ticket.emailSent ? 'Emailed' : 'Logged'}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <Badge variant="secondary" className="text-[10px]">
                        {ticket.category}
                      </Badge>
                      <Badge variant="outline" className="text-[10px]">
                        {ticket.priority}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {ticket.description}
                    </p>
                    <p className="text-[11px] text-muted-foreground pt-1">
                      {new Date(ticket.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
