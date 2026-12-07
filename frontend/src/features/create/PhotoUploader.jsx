import { useEffect, useRef, useState } from "react";
import { ImagePlus, ImageUp, Loader2, Star, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { getErrorMessage, uploadsApi } from "@/services/api";

/** Keep in sync with MAX_MISSION_IMAGES in backend/src/config/constants.js. */
export const MAX_PHOTOS = 6;
const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Pick or drop several photos at once. They upload in parallel, then get added
 * in the order they were chosen. The first photo is the cover.
 * `value` is [{ url, publicId }].
 */
export function PhotoUploader({ value, onChange, max = MAX_PHOTOS }) {
  const inputRef = useRef(null);
  const [pending, setPending] = useState([]); // [{ key, preview }] while uploading
  const [dragging, setDragging] = useState(false);
  // Uploads finish after re-renders, so read the latest list from a ref.
  const latest = useRef(value);
  latest.current = value;

  const slotsLeft = max - value.length - pending.length;
  const uploading = pending.length > 0;

  const addFiles = async (fileList) => {
    const files = Array.from(fileList ?? []);
    if (inputRef.current) inputRef.current.value = "";
    if (!files.length) return;

    const valid = files.filter((f) => TYPES.includes(f.type) && f.size <= MAX_BYTES);
    if (valid.length < files.length) {
      toast.error(`${files.length - valid.length} file${files.length - valid.length > 1 ? "s were" : " was"} skipped`, {
        description: "Use JPG, PNG or WebP images up to 5 MB.",
      });
    }
    if (slotsLeft <= 0) return toast.error(`You can add up to ${max} photos.`);
    const batch = valid.slice(0, slotsLeft);
    if (valid.length > batch.length) toast.info(`Only ${batch.length} more fit. Up to ${max} photos per mission.`);
    if (!batch.length) return;

    const entries = batch.map((file, i) => ({ key: `${Date.now()}-${i}`, preview: URL.createObjectURL(file), file }));
    setPending((p) => [...p, ...entries]);

    const results = await Promise.allSettled(entries.map((e) => uploadsApi.image(e.file)));
    const uploaded = results.filter((r) => r.status === "fulfilled").map((r) => ({ url: r.value.url, publicId: r.value.publicId }));
    const failed = results.find((r) => r.status === "rejected");
    if (failed) toast.error(getErrorMessage(failed.reason));

    entries.forEach((e) => URL.revokeObjectURL(e.preview));
    setPending((p) => p.filter((x) => !entries.includes(x)));
    if (uploaded.length) onChange([...latest.current, ...uploaded].slice(0, max));
  };

  // Free any previews still open if the user leaves mid-upload.
  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  useEffect(() => () => pendingRef.current.forEach((e) => URL.revokeObjectURL(e.preview)), []);

  const remove = (publicId) => onChange(value.filter((img) => img.publicId !== publicId));
  const makeCover = (publicId) => {
    const img = value.find((i) => i.publicId === publicId);
    onChange([img, ...value.filter((i) => i.publicId !== publicId)]);
  };

  const dropHandlers = {
    onDragOver: (e) => {
      e.preventDefault();
      setDragging(true);
    },
    onDragLeave: (e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false);
    },
    onDrop: (e) => {
      e.preventDefault();
      setDragging(false);
      addFiles(e.dataTransfer.files);
    },
  };

  const pick = () => inputRef.current?.click();
  const empty = value.length === 0 && !uploading;

  return (
    <div className="space-y-3">
      {empty ? (
        <button
          type="button"
          onClick={pick}
          {...dropHandlers}
          className={cn(
            "flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-9 text-center transition-colors",
            dragging ? "border-primary bg-primary-soft/60" : "border-input hover:border-primary/50 hover:bg-muted/40"
          )}
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-primary-soft text-primary">
            <ImageUp className="size-5" />
          </span>
          <span className="font-semibold">
            <span className="text-primary">Upload photos</span> or drag them here
          </span>
          <span className="text-xs text-muted-foreground">Up to {max} · JPG, PNG or WebP, 5 MB each · select several at once</span>
        </button>
      ) : (
        <div
          {...dropHandlers}
          className={cn(
            "grid grid-cols-3 gap-2 rounded-2xl transition-shadow sm:gap-3",
            dragging && "ring-2 ring-primary ring-offset-2 ring-offset-card"
          )}
        >
          {value.map((img, i) => (
            <PhotoTile key={img.publicId} url={img.url} cover={i === 0} index={i}>
              {i > 0 && (
                <TileButton label={`Make photo ${i + 1} the cover`} onClick={() => makeCover(img.publicId)} className="left-1.5">
                  <Star />
                </TileButton>
              )}
              <TileButton label={`Remove photo ${i + 1}`} onClick={() => remove(img.publicId)} className="right-1.5">
                <X />
              </TileButton>
            </PhotoTile>
          ))}
          {pending.map((p, i) => (
            <PhotoTile key={p.key} url={p.preview} cover={value.length === 0 && i === 0} index={value.length + i}>
              <div className="absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-[2px]" role="status" aria-label="Uploading">
                <Loader2 className="size-6 animate-spin text-primary" />
              </div>
            </PhotoTile>
          ))}
          {slotsLeft > 0 && (
            <button
              type="button"
              onClick={pick}
              className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-input text-sm font-semibold text-muted-foreground transition-colors hover:border-primary/50 hover:bg-muted/40 hover:text-primary"
            >
              <ImagePlus className="size-5" />
              Add more
            </button>
          )}
        </div>
      )}

      {!empty && (
        <p className="flex items-center justify-between gap-3 text-[13px] text-muted-foreground">
          <span>
            {uploading ? `Uploading ${pending.length} photo${pending.length > 1 ? "s" : ""}…` : "The first photo is the cover. Tap the star to change it."}
          </span>
          <span className="shrink-0 tabular-nums">
            {value.length}/{max}
          </span>
        </p>
      )}

      <input
        ref={inputRef}
        type="file"
        multiple
        accept={TYPES.join(",")}
        className="sr-only"
        onChange={(e) => addFiles(e.target.files)}
        aria-label="Mission photos"
      />
    </div>
  );
}

function PhotoTile({ url, cover, index, children }) {
  return (
    <div
      className={cn(
        "group relative aspect-square overflow-hidden rounded-xl border bg-muted duration-200 animate-in fade-in-0 zoom-in-95",
        cover && "col-span-2 row-span-2"
      )}
    >
      <img src={url} alt={`Photo ${index + 1}`} className="absolute inset-0 size-full object-cover" />
      {cover && (
        <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">
          Cover
        </span>
      )}
      {children}
    </div>
  );
}

function TileButton({ label, onClick, className, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "absolute top-1.5 flex size-7 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition-colors hover:bg-black/75 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none [&_svg]:size-3.5",
        className
      )}
    >
      {children}
    </button>
  );
}
