import { useState } from "react";
import { Check, Loader2, MapPinCheck, Star, UserX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { UserAvatar } from "@/components/common/UserAvatar";
import { getCurrentPosition } from "@/hooks/useUserLocation";
import { cn } from "@/lib/utils";
import { useCancelMission, useCheckIn, useRateCrew } from "../hooks/useMissions";

// Mirrors backend CHECK_IN_WINDOW_MINUTES.
const CHECK_IN = { beforeMin: 30, afterMin: 120 };

/** Where a mission is in its life, from the viewer's point of view. */
export function missionPhase(mission, now = Date.now()) {
  if (mission.status === "cancelled") return "cancelled";
  const start = new Date(mission.startsAt).getTime();
  const end = start + mission.durationHours * 3600 * 1000;
  if (mission.status === "completed" || now > end) return "ended";
  if (now >= start - CHECK_IN.beforeMin * 60_000 && now <= start + CHECK_IN.afterMin * 60_000) return "check-in";
  return "upcoming";
}

// Small local cache of "I rated this mission", used where the API doesn't send
// `hasRated` (mission lists). The details endpoint is the source of truth.
const ratedKey = (id) => `volunteer.rated.${id}`;
export const hasRated = (id) => {
  try {
    return localStorage.getItem(ratedKey(id)) === "1";
  } catch {
    return false;
  }
};

/* ───────────── Check in ───────────── */

export function CheckInButton({ mission, className, size = "lg" }) {
  const checkIn = useCheckIn(mission.id);
  const [locating, setLocating] = useState(false);

  if (mission.isCheckedIn) {
    return (
      <Button size={size} variant="soft" disabled className={cn("disabled:opacity-100", className)}>
        <Check className="size-5" /> You're checked in
      </Button>
    );
  }

  const run = async () => {
    setLocating(true);
    try {
      const pos = await getCurrentPosition();
      checkIn.mutate({ lat: pos.lat, lng: pos.lng });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLocating(false);
    }
  };

  const busy = locating || checkIn.isPending;
  return (
    <Button size={size} onClick={run} disabled={busy} className={className}>
      {busy ? <Loader2 className="size-5 animate-spin" /> : <MapPinCheck className="size-5" />}
      {locating ? "Finding you…" : checkIn.isPending ? "Checking in…" : "Check in"}
    </Button>
  );
}

/* ───────────── Rate your crew ───────────── */

function StarInput({ value, onChange, name }) {
  return (
    <div role="radiogroup" aria-label={`Rating for ${name}`} className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          onClick={() => onChange(n)}
          className="rounded-md p-0.5 transition-transform hover:scale-110"
        >
          <Star className={cn("size-7", n <= value ? "fill-warning text-warning" : "text-border")} />
        </button>
      ))}
    </div>
  );
}

export function RateCrewDialog({ open, onOpenChange, mission, meId }) {
  const crew = (mission.members ?? []).filter((m) => m.id !== meId);
  const [ratings, setRatings] = useState({}); // userId → { score, showedUp, comment }
  const rate = useRateCrew(mission.id);

  const setFor = (id, patch) => setRatings((r) => ({ ...r, [id]: { score: 0, showedUp: true, comment: "", ...r[id], ...patch } }));
  const ready = crew.filter((u) => ratings[u.id]?.score > 0 || ratings[u.id]?.showedUp === false);

  const submit = () => {
    const payload = ready.map((u) => {
      const r = ratings[u.id];
      // A no-show still needs a score: treat it as 1 if none was picked.
      return { rateeId: u.id, score: r.score || 1, showedUp: r.showedUp !== false, comment: r.comment?.trim() ?? "" };
    });
    rate.mutate(payload, {
      onSuccess: () => {
        try {
          localStorage.setItem(ratedKey(mission.id), "1");
        } catch {
          /* ignore */
        }
        onOpenChange(false);
      },
      onError: (error) => {
        if (error?.status === 409) {
          localStorage.setItem(ratedKey(mission.id), "1");
          onOpenChange(false);
        }
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Rate your crew</DialogTitle>
          <DialogDescription>
            Ratings are anonymous and build everyone's reliability score. Rate the people you met — you can skip anyone.
          </DialogDescription>
        </DialogHeader>

        {crew.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Nobody else joined this mission.</p>
        ) : (
          <ul className="space-y-3">
            {crew.map((u) => {
              const r = ratings[u.id] ?? { score: 0, showedUp: true, comment: "" };
              const noShow = r.showedUp === false;
              return (
                <li key={u.id} className="rounded-2xl border p-4">
                  <div className="flex items-center gap-3">
                    <UserAvatar user={u} className="size-10" />
                    <p className="min-w-0 flex-1 truncate font-semibold">{u.name}</p>
                    <button
                      type="button"
                      aria-pressed={noShow}
                      onClick={() => setFor(u.id, { showedUp: noShow })}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
                        noShow ? "border-destructive bg-destructive/10 text-destructive" : "text-muted-foreground hover:bg-muted"
                      )}
                    >
                      <UserX className="size-3.5" /> Didn't show up
                    </button>
                  </div>
                  {!noShow && (
                    <div className="mt-3 space-y-3">
                      <StarInput value={r.score} onChange={(score) => setFor(u.id, { score })} name={u.name} />
                      {r.score > 0 && (
                        <>
                          <Label htmlFor={`comment-${u.id}`} className="sr-only">
                            Comment for {u.name}
                          </Label>
                          <Textarea
                            id={`comment-${u.id}`}
                            rows={2}
                            maxLength={300}
                            placeholder="Anything to add? (optional, shown anonymously)"
                            value={r.comment}
                            onChange={(e) => setFor(u.id, { comment: e.target.value })}
                          />
                        </>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Later
          </Button>
          <Button onClick={submit} disabled={ready.length === 0 || rate.isPending}>
            {rate.isPending ? "Sending…" : ready.length ? `Submit ${ready.length} rating${ready.length > 1 ? "s" : ""}` : "Submit"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ───────────── Cancel (host) ───────────── */

export function CancelMissionDialog({ open, onOpenChange, mission }) {
  const [reason, setReason] = useState("");
  const cancel = useCancelMission(mission.id);
  const others = mission.membersCount - 1;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel this mission?</DialogTitle>
          <DialogDescription>
            {others > 0
              ? `${others} ${others === 1 ? "person has" : "people have"} joined. We'll notify them right away. This can't be undone.`
              : "Nobody else has joined yet. This can't be undone."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="cancel-reason">Reason (shared with members)</Label>
          <Textarea
            id="cancel-reason"
            rows={3}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Heavy rain forecast — we'll reschedule next week."
          />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Keep mission
          </Button>
          <Button
            variant="destructive"
            disabled={cancel.isPending}
            onClick={() => cancel.mutate(reason.trim() || undefined, { onSuccess: () => onOpenChange(false) })}
          >
            {cancel.isPending ? "Cancelling…" : "Cancel mission"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
