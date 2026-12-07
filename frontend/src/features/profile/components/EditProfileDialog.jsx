import { useState } from "react";
import { Crosshair, Loader2, MapPin, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getCurrentPosition } from "@/hooks/useUserLocation";
import { useUpdateMe } from "../hooks/useProfile";

/** Bio, city and home location. Name and photo are managed by Clerk ("Manage account"). */
export function EditProfileDialog({ open, onOpenChange, me }) {
  const [bio, setBio] = useState(me.bio ?? "");
  const [city, setCity] = useState(me.city ?? "");
  const [home, setHome] = useState(me.homeLocation ?? null);
  const [locating, setLocating] = useState(false);
  const update = useUpdateMe();

  const locate = async () => {
    setLocating(true);
    try {
      const { lat, lng } = await getCurrentPosition();
      setHome({ lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5 });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLocating(false);
    }
  };

  const save = () => {
    const changes = {};
    if (bio.trim() !== (me.bio ?? "")) changes.bio = bio.trim();
    if (city.trim() !== (me.city ?? "")) changes.city = city.trim();
    if (JSON.stringify(home) !== JSON.stringify(me.homeLocation ?? null)) changes.homeLocation = home;
    if (!Object.keys(changes).length) return onOpenChange(false);
    update.mutate(changes, { onSuccess: () => onOpenChange(false) });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>This is what other members see. Your name and photo come from your account settings.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="bio">Bio</Label>
            <Textarea id="bio" rows={3} maxLength={280} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="What do you care about? What can you help with?" />
            <p className="text-right text-xs text-muted-foreground">{bio.length}/280</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="city">City</Label>
            <Input id="city" maxLength={60} value={city} onChange={(e) => setCity(e.target.value)} placeholder="Bengaluru" />
          </div>

          <div className="space-y-2">
            <p className="text-sm font-semibold">Home area</p>
            <p className="text-sm text-muted-foreground">Used to show missions and study mates near you. Never shown to others.</p>
            {home ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5">
                <span className="flex items-center gap-2 text-sm font-medium">
                  <MapPin className="size-4 text-primary" /> Saved ({home.lat.toFixed(3)}, {home.lng.toFixed(3)})
                </span>
                <span className="flex gap-1">
                  <Button type="button" variant="ghost" size="icon-sm" onClick={locate} disabled={locating} aria-label="Update to my current location">
                    {locating ? <Loader2 className="animate-spin" /> : <Crosshair />}
                  </Button>
                  <Button type="button" variant="ghost" size="icon-sm" onClick={() => setHome(null)} aria-label="Remove home area">
                    <Trash2 />
                  </Button>
                </span>
              </div>
            ) : (
              <Button type="button" variant="outline" onClick={locate} disabled={locating}>
                {locating ? <Loader2 className="animate-spin" /> : <Crosshair />} Use my current location
              </Button>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={update.isPending}>
            {update.isPending ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
