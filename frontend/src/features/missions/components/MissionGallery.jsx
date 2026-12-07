import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { MissionCover } from "./MissionCover";

/** Every photo of a mission. Older missions only have coverImage. */
export const missionImages = (mission) =>
  mission.images?.length ? mission.images : mission.coverImage?.url ? [mission.coverImage] : [];

/**
 * The cover on the mission page. With several photos: arrows, a counter,
 * thumbnails below, and a full-screen viewer that shows each photo uncropped.
 */
export function MissionGallery({ mission, className, children }) {
  const images = missionImages(mission);
  const [index, setIndex] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);
  const count = images.length;
  const current = Math.min(index, Math.max(count - 1, 0));
  const go = (delta) => setIndex((current + delta + count) % count);

  return (
    <div>
      <MissionCover category={mission.category} imageUrl={images[current]?.url} className={cn("group", className)}>
        {count > 0 && (
          <button
            type="button"
            onClick={() => setViewerOpen(true)}
            className="absolute inset-0 cursor-zoom-in focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none focus-visible:ring-inset"
            aria-label={`View photo ${current + 1} of ${count} full size`}
          />
        )}
        {children}
        {count > 1 && (
          <>
            <NavButton side="left" onClick={() => go(-1)} label="Previous photo" />
            <NavButton side="right" onClick={() => go(1)} label="Next photo" />
          </>
        )}
        {count > 0 && (
          <span className="pointer-events-none absolute right-4 bottom-4 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white tabular-nums backdrop-blur">
            {count > 1 ? `${current + 1} / ${count}` : <Expand className="size-3.5" />}
            {count > 1 && <Expand className="size-3.5" />}
          </span>
        )}
      </MissionCover>

      {count > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Mission photos">
          {images.map((img, i) => (
            <button
              key={img.publicId ?? img.url}
              type="button"
              role="tab"
              aria-selected={i === current}
              aria-label={`Photo ${i + 1}`}
              onClick={() => setIndex(i)}
              className={cn(
                "relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition-all sm:h-[72px] sm:w-28",
                i === current ? "border-primary" : "border-transparent opacity-70 hover:opacity-100"
              )}
            >
              <img src={img.url} alt="" loading="lazy" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {count > 0 && (
        <PhotoViewer
          open={viewerOpen}
          onOpenChange={setViewerOpen}
          images={images}
          index={current}
          onIndex={setIndex}
          title={mission.title}
        />
      )}
    </div>
  );
}

function NavButton({ side, onClick, label }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "absolute top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition hover:bg-black/70 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100",
        side === "left" ? "left-3" : "right-3"
      )}
    >
      <Icon className="size-5" />
    </button>
  );
}

function PhotoViewer({ open, onOpenChange, images, index, onIndex, title }) {
  const count = images.length;
  const go = (delta) => onIndex((index + delta + count) % count);

  useEffect(() => {
    if (!open || count < 2) return;
    const onKey = (e) => {
      if (e.key === "ArrowLeft") onIndex((i) => (i - 1 + count) % count);
      if (e.key === "ArrowRight") onIndex((i) => (i + 1) % count);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, count, onIndex]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showClose={false}
        className="flex h-dvh max-h-dvh flex-col gap-0 overflow-hidden rounded-none border-0 bg-black p-0 pb-[env(safe-area-inset-bottom)] text-white sm:h-[min(90vh,900px)] sm:max-w-[min(96vw,1200px)] sm:rounded-3xl sm:pb-0 dark:bg-black"
      >
        <DialogTitle className="sr-only">Photos of {title}</DialogTitle>
        <DialogDescription className="sr-only">
          Photo {index + 1} of {count}. Use the arrow keys to move between photos.
        </DialogDescription>
        <div className="flex items-center justify-between px-4 py-3 text-sm">
          <span className="font-semibold tabular-nums">
            {index + 1} / {count}
          </span>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close"
            className="flex size-9 items-center justify-center rounded-full hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="relative min-h-0 flex-1">
          <img key={images[index].url} src={images[index].url} alt={`Photo ${index + 1} of ${title}`} className="absolute inset-0 size-full object-contain duration-200 animate-in fade-in-0" />
          {count > 1 && (
            <>
              <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className="absolute top-1/2 left-3 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 backdrop-blur hover:bg-white/25">
                <ChevronLeft className="size-6" />
              </button>
              <button type="button" onClick={() => go(1)} aria-label="Next photo" className="absolute top-1/2 right-3 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 backdrop-blur hover:bg-white/25">
                <ChevronRight className="size-6" />
              </button>
            </>
          )}
        </div>
        {count > 1 && (
          <div className="flex justify-center gap-2 overflow-x-auto p-3">
            {images.map((img, i) => (
              <button
                key={img.publicId ?? img.url}
                type="button"
                onClick={() => onIndex(i)}
                aria-label={`Photo ${i + 1}`}
                aria-current={i === index}
                className={cn("h-12 w-16 shrink-0 overflow-hidden rounded-lg border-2", i === index ? "border-white" : "border-transparent opacity-60 hover:opacity-100")}
              >
                <img src={img.url} alt="" className="size-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
