import { useCallback, useEffect, useRef, useState } from "react";
import { venueToday } from "@/lib/booking";
import { addDays, format, startOfDay } from "date-fns";
import { toast } from "sonner";
import { CheckCircle, Lock, Clock, Hourglass, Loader2, Phone, ShieldCheck, ShieldX } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import BookingModal from "./BookingModal";
import { useClientAuth } from "@/contexts/ClientAuthContext";
import { api, ApiError, isApiConfigured, type SystemStatus } from "@/lib/api";

type DateStatus = "available" | "pending" | "booked";

const BookingCalendar = ({ visitDate }: { visitDate?: Date }) => {
  const [month, setMonth] = useState(venueToday);
  const [availabilityReady, setAvailabilityReady] = useState(false);
  const { customer, loading, openSignIn, requestAccess } = useClientAuth();
  const [date, setDate] = useState<Date>(venueToday);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const accessDialog = useRef<HTMLDialogElement>(null);
  const [showAccessPrompt, setShowAccessPrompt] = useState(false);
  const [wantsToBook, setWantsToBook] = useState(false);
  const [bookedDates, setBookedDates] = useState<Record<string, DateStatus>>({});
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [statusLoaded, setStatusLoaded] = useState(!isApiConfigured);
  const [accessForm, setAccessForm] = useState({ name: "", mobile: "" });
  const [requesting, setRequesting] = useState(false);

  useEffect(() => { if (visitDate) { setDate(visitDate); setMonth(visitDate); } }, [visitDate]);

  useEffect(() => {
    const dialog = accessDialog.current;
    if (showAccessPrompt && customer && dialog && !dialog.open) dialog.showModal();
  }, [showAccessPrompt, customer]);

  const latest = useRef(0);
  const [checking, setChecking] = useState(isApiConfigured);
  const refresh = useCallback(async () => {
    const id = ++latest.current;
    setChecking(true);
    try {
      const [system, availability] = await Promise.all([
        api<SystemStatus>("status"),
        api<{ dates: Record<string, DateStatus> }>("availability"),
      ]);
      if (id !== latest.current) return;
      setStatus(system);
      setBookedDates(availability.dates);
      setAvailabilityReady(true);
    } catch {
      if (id === latest.current) setAvailabilityReady(false);
    } finally {
      if (id === latest.current) {
        setStatusLoaded(true);
        setChecking(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!isApiConfigured) return;
    void refresh();
    const id = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(id);
  }, [refresh]);

  const first = startOfDay(venueToday());
  const last = addDays(first, 730);
  const bookingOpen = !!status?.configured && status.bookingEnabled && availabilityReady;

  const getDateStatus = (d: Date): DateStatus => bookedDates[format(d, "yyyy-MM-dd")] ?? "available";

  const handleDateClick = (d: Date | undefined) => {
    if (!d || loading || !statusLoaded) return;
    if (getDateStatus(d) === "booked") {
      toast.error("This date is already booked at Dhanlakshmi Park Inn. Please choose another date 💛", { duration: 4000 });
      return;
    }
    if (!bookingOpen) {
      toast("Please call us on 098414 14699 to book this date.", { duration: 5000 });
      return;
    }
    setSelectedDate(d);
    if (!customer) {
      openSignIn(() => setWantsToBook(true));
      return;
    }
    setWantsToBook(true);
  };

  // Decide once the profile (and its approval status) is known after sign-in.
  useEffect(() => {
    if (!wantsToBook || !customer) return;
    setWantsToBook(false);
    if (customer.access === "approved") setShowBookingModal(true);
    else {
      setAccessForm({ name: customer.name, mobile: customer.mobile });
      setShowAccessPrompt(true);
    }
  }, [wantsToBook, customer]);

  const handleRequestAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = accessForm.name.trim();
    const mobile = accessForm.mobile.replace(/[\s-]/g, "");
    if (!name) return toast.error("Please enter your name.");
    if (!/^\+?\d{10,13}$/.test(mobile)) return toast.error("Please enter a valid mobile number.");
    setRequesting(true);
    try {
      await requestAccess(name, mobile);
      toast.success("Request sent. We'll email you once it's approved.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not send your request. Please try again.");
    } finally {
      setRequesting(false);
    }
  };

  const modifiers = {
    booked: (d: Date) => getDateStatus(d) === "booked",
    pending: (d: Date) => getDateStatus(d) === "pending",
    available: (d: Date) => getDateStatus(d) === "available",
  };

  const modifiersStyles = {
    booked: { backgroundColor: "hsl(var(--destructive))", color: "hsl(var(--destructive-foreground))", fontWeight: "bold" },
    pending: { backgroundColor: "hsl(var(--warning))", color: "hsl(var(--warning-foreground))", fontWeight: "bold" },
    available: { backgroundColor: "hsl(var(--success) / 0.12)", color: "hsl(var(--success))", fontWeight: "500" },
  };

  const access = customer?.access;
  const state = getDateStatus(date);
  const failed = isApiConfigured && statusLoaded && !availabilityReady;
  const canRequest = bookingOpen && state !== "booked" && date >= first && date < addDays(last, 1);

  return (
    <section id="calendar" tabIndex={-1} className="venue-calendar reveal">
      <div className="venue-calendar-grid">
        <div className="min-w-0">
          <h2 className="text-fluid-h2 font-semibold mb-4">Booking Calendar</h2>
          <p className="text-fluid-body text-muted-foreground max-w-[60ch]">
            Choose a date to request your event. The venue will confirm your booking by email.
          </p>
          <div className="mt-5 rounded-2xl border bg-card p-5 text-left shadow-sm">
            <div aria-live="polite">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Selected date</p>
              <p className="mt-1 font-serif text-2xl">{format(date, "EEEE, d MMMM yyyy")}</p>
              <p className="mt-2 text-sm">
                {!statusLoaded ? "Checking availability…" : failed ? "We couldn’t check this date."
                  : !bookingOpen ? "Online requests are closed."
                  : state === "booked" ? "Already booked. Please choose another date."
                  : state === "pending" ? "Another request is pending. You can still send yours."
                  : "Available for a booking request."}
              </p>
            </div>
            {canRequest && (
              <Button className="mt-4 w-full rounded-full" disabled={loading} onClick={() => handleDateClick(date)}>
                {!customer ? "Sign in to request this date" : access === "approved" ? "Request this date"
                  : access === "none" ? "Request booking access" : "View access status"}
              </Button>
            )}
            {failed && <Button className="mt-4" variant="outline" disabled={checking} onClick={refresh}>
              {checking ? "Checking…" : "Try again"}
            </Button>}
          </div>
          {statusLoaded && !bookingOpen && (
            <p className="mt-5 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-primary/25 bg-accent/50 px-5 py-2 text-sm">
              <Phone className="h-3.5 w-3.5 text-primary" />
              Confirm availability by phone at
              <a href="tel:+919841414699" className="font-semibold text-primary hover:underline">098414 14699</a>

            </p>
          )}
          {bookingOpen && !customer && !loading && (
            <p className="mt-3 text-sm text-muted-foreground">Sign in with your email to request a booking</p>
          )}
          {bookingOpen && customer && access !== "approved" && (
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-sm text-muted-foreground">
              {access === "pending" ? <Hourglass className="h-3.5 w-3.5 text-primary" /> : <ShieldCheck className="h-3.5 w-3.5 text-primary" />}
              {access === "pending" ? "Your booking access is awaiting admin approval"
                : access === "rejected" || access === "blocked" ? "Online booking isn't available for your account"
                : "Pick a date to request booking access"}
            </p>
          )}
        </div>

        <div className="min-w-0">
          <Card className="relative overflow-hidden rounded-xl border-border p-2 sm:p-6">
            {bookingOpen && <div className="flex flex-wrap gap-2 justify-center mb-4">
              <Badge variant="outline" className="flex items-center gap-1 rounded-full px-2 py-1.5 font-medium bg-success/10 border-success/30">
                <CheckCircle className="w-4 h-4 text-success" />Available
              </Badge>
              <Badge variant="outline" className="flex items-center gap-1 rounded-full px-2 py-1.5 font-medium bg-warning/10 border-warning/30">
                <Clock className="w-4 h-4 text-warning" />Requested
              </Badge>
              <Badge variant="outline" className="flex items-center gap-1 rounded-full px-2 py-1.5 font-medium bg-destructive/10 border-destructive/30">
                <Lock className="w-4 h-4 text-destructive" />Booked
              </Badge>
            </div>}
            <div className="flex justify-center">
              <Calendar
                mode="single"
                month={month} onMonthChange={setMonth}
                selected={date}
                onDayClick={(d, modifiers) => {
                  if (modifiers.disabled) return;
                  setDate(d);
                  handleDateClick(d);
                }}
                modifiers={bookingOpen ? modifiers : {}}
                modifiersStyles={modifiersStyles}
                className="rounded-lg bg-background p-1 sm:p-3"
                fromDate={first}
                toDate={last}
                disabled={(d) => d < first || d > last}
                labels={{ labelDay: d => format(d, "EEEE, d MMMM yyyy") + (bookingOpen ? ", " + getDateStatus(d) : "") }}
                classNames={{ day_selected: "ring-2 ring-primary ring-offset-2" }}
              />
            </div>
          </Card>
        </div>
      </div>

      {/* Approval gate */}
      {customer && (
        <dialog
          ref={accessDialog}
          aria-labelledby="access-title"
          aria-describedby="access-description"
          className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-3xl border bg-card p-7 text-center text-card-foreground shadow-elegant backdrop:bg-secondary/40 backdrop:backdrop-blur-sm"
          onClose={() => setShowAccessPrompt(false)}
        >
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent">
              {access === "pending" ? <Hourglass className="h-6 w-6 text-primary" />
                : access === "rejected" || access === "blocked" ? <ShieldX className="h-6 w-6 text-destructive" />
                : <ShieldCheck className="h-6 w-6 text-primary" />}
            </div>
            <h3 id="access-title" className="text-xl font-semibold">
              {access === "pending" ? "Approval pending"
                : access === "rejected" || access === "blocked" ? "Request not approved"
                : "Request booking access"}
            </h3>
            <p id="access-description" className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {access === "pending"
                ? "Thanks! An admin is reviewing your account. We'll email you as soon as you can book."
                : access === "rejected" || access === "blocked"
                ? "Your account wasn't approved for online booking. Please call us and we'll help you directly."
                : "To keep our calendar genuine, an admin approves each customer once before their first booking."}
            </p>
            <p className="mt-3 truncate rounded-lg bg-muted px-3 py-1.5 text-xs text-muted-foreground">{customer.email}</p>

            {access === "none" ? (
              <form onSubmit={handleRequestAccess} className="mt-5 space-y-3 text-left">
                <div className="space-y-1.5">
                  <Label htmlFor="access-name">Your name</Label>
                  <Input
                    id="access-name"
                    autoComplete="name"
                    maxLength={100}
                    value={accessForm.name}
                    onChange={(e) => setAccessForm({ ...accessForm, name: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="access-mobile">Mobile number</Label>
                  <Input
                    id="access-mobile"
                    type="tel"
                    autoComplete="tel"
                    maxLength={16}
                    placeholder="+91 XXXXX XXXXX"
                    value={accessForm.mobile}
                    onChange={(e) => setAccessForm({ ...accessForm, mobile: e.target.value })}
                  />
                </div>
                <Button type="submit" className="h-11 w-full gap-2 rounded-full" disabled={requesting}>
                  {requesting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {requesting ? "Sending…" : "Request access"}
                </Button>
              </form>
            ) : access === "rejected" || access === "blocked" ? (
              <Button asChild className="mt-6 h-11 w-full rounded-full">
                <a href="tel:+919841414699">Call 098414 14699</a>
              </Button>
            ) : null}
            <Button variant="ghost" className="mt-2 w-full rounded-full" onClick={() => accessDialog.current?.close()}>
              Close
            </Button>
        </dialog>
      )}

      <BookingModal
        open={showBookingModal}
        onOpenChange={setShowBookingModal}
        selectedDate={selectedDate}
        onBookingSuccess={refresh}
      />
    </section>
  );
};

export default BookingCalendar;
