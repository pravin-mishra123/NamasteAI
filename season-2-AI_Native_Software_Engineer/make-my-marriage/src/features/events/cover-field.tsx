"use client";
import { useEffect, useRef, useState, type DragEvent } from "react";
import Image from "next/image";
import { ImagePlus, Trash2, RefreshCw } from "lucide-react";
import { coverLimit, coverTypes } from "@/lib/contracts/events";
import { redirectAfterSessionEnd } from "@/features/auth/session-sync";
import { Cover } from "./cover";
import { Modal } from "./modal";
import ui from "./manage.module.css";

export function CoverField({
  value,
  position,
  setPosition,
  change,
  busy,
  uploading,
  disabled,
}: {
  value?: string;
  position?: number;
  setPosition: (value?: number) => void;
  change: (id?: string) => void;
  busy: boolean;
  uploading: (busy: boolean) => void;
  disabled: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const active = useRef<XMLHttpRequest | null>(null);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState("");
  const [remove, setRemove] = useState(false);
  const [dragging, setDragging] = useState(false);
  useEffect(
    () => () => {
      const request = active.current;
      active.current = null;
      request?.abort();
    },
    [],
  );
  function start(next?: File) {
    if (!next || disabled || active.current) return;
    setError("");
    setFile(undefined);
    if (!coverTypes.includes(next.type))
      return setError("Choose a JPEG, PNG or WebP image.");
    if (next.size > coverLimit)
      return setError("Image exceeds 10 MB. Choose a smaller file.");
    const request = new XMLHttpRequest();
    active.current = request;
    setPreview(URL.createObjectURL(next));
    setFile(next);
    setPercent(0);
    uploading(true);
    request.open("POST", "/api/v1/events/covers");
    request.timeout = 60000;
    request.responseType = "json";
    request.upload.onprogress = (e) => {
      if (e.lengthComputable)
        setPercent(Math.round((100 * e.loaded) / e.total));
    };
    request.onloadend = () => {
      if (active.current !== request) return;
      active.current = null;
      setPreview("");
      uploading(false);
      if (request.status === 401)
        return redirectAfterSessionEnd("/access-check");
      if (request.status === 201 && request.response?.data?.id) {
        change(request.response.data.id);
        setFile(undefined);
      } else {
        setError(
          request.response?.error?.message ??
            "Cover upload failed. Check your connection and try again.",
        );
      }
    };
    request.send(next);
  }
  function cancel() {
    setPreview("");
    const request = active.current;
    active.current = null;
    request?.abort();
    uploading(false);
    setFile(undefined);
    setError("");
  }
  const browse = () => input.current?.click();
  const dropZone = {
    onDragOver(e: DragEvent<HTMLElement>) {
      e.preventDefault();
      if (!disabled && e.dataTransfer.types.includes("Files")) {
        e.dataTransfer.dropEffect = "copy";
        setDragging(true);
      }
    },
    onDragLeave(e: DragEvent<HTMLElement>) {
      if (
        e.relatedTarget instanceof Node &&
        e.currentTarget.contains(e.relatedTarget)
      )
        return;
      setDragging(false);
    },
    onDrop(e: DragEvent<HTMLElement>) {
      e.preventDefault();
      setDragging(false);
      start(e.dataTransfer.files[0]);
    },
  };
  return (
    <section aria-label="Event cover">
      <h2>
        Event Cover Image{" "}
        <span className="text-sm font-normal text-muted-foreground">
          (optional)
        </span>
      </h2>
      <input
        type="file"
        hidden
        ref={input}
        accept={coverTypes.join(",")}
        onChange={(e) => {
          start(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {busy ? (
        <div className="grid gap-3 rounded-xl border p-5" role="status">
          <div className="flex items-center gap-3">
            {preview && (
              <Image
                src={preview}
                unoptimized
                alt=""
                width={96}
                height={60}
                className="h-14 w-20 rounded-lg object-cover"
              />
            )}
            <span className="min-w-0 wrap-anywhere">
              {file?.name} · {((file?.size ?? 0) / 1048576).toFixed(2)} MB
            </span>
          </div>
          <progress
            className="w-full accent-primary"
            max="100"
            value={percent}
          />
          <div className="flex justify-between gap-2">
            {percent === 100
              ? "Processing image…"
              : "Uploading " + percent + "%"}
            <button
              type="button"
              className="text-primary underline"
              onClick={cancel}
            >
              Cancel upload
            </button>
          </div>
        </div>
      ) : value ? (
        <div>
          <div {...dropZone} className="relative">
            <Cover
              id={value}
              position={position}
              className="pointer-events-none aspect-video w-full"
            />
            {dragging && (
              <div className="pointer-events-none absolute inset-0 grid place-items-center rounded-xl border-2 border-dashed border-primary bg-white/85 font-semibold text-primary">
                <span className="flex items-center gap-2">
                  <RefreshCw size={18} />
                  Drop to replace
                </span>
              </div>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="mr-1 font-medium">Cover framing</span>
            {["Fit", "Fill"].map((mode) => {
              const fit = mode === "Fit";
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={fit === (position === undefined)}
                  className="min-h-10 rounded-lg border px-4 font-medium text-primary aria-pressed:bg-primary aria-pressed:text-white"
                  onClick={() =>
                    setPosition(fit ? undefined : (position ?? 50))
                  }
                >
                  {mode}
                </button>
              );
            })}
          </div>
          {position === undefined ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Fit shows the entire photo. Choose Fill to crop and reposition it.
            </p>
          ) : (
            <label className="mt-3 block text-sm">
              <span className="flex justify-between">
                Image position <span>{position}%</span>
              </span>
              <input
                className="block h-8 w-full accent-primary"
                type="range"
                min={0}
                max={100}
                value={position}
                onChange={(e) => setPosition(e.currentTarget.valueAsNumber)}
              />
              <span className="flex justify-between text-xs text-muted-foreground">
                <span>Top / left</span>
                <span>Bottom / right</span>
              </span>
            </label>
          )}
          <div className="mt-2 flex flex-wrap justify-end gap-x-5 text-sm font-medium text-primary">
            <button
              type="button"
              className="flex min-h-11 items-center gap-2"
              onClick={browse}
            >
              <RefreshCw size={15} />
              Replace image
            </button>
            <button
              type="button"
              className="flex min-h-11 items-center gap-2 text-destructive"
              onClick={() => setRemove(true)}
            >
              <Trash2 size={15} />
              Remove image
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className={
            "flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-4 py-7 text-center hover:border-primary " +
            (dragging
              ? "border-primary bg-secondary"
              : "border-[#d9bfc7] bg-[#fdfaf8]")
          }
          {...dropZone}
          onClick={browse}
        >
          <ImagePlus size={30} className="text-primary" strokeWidth={1.5} />
          <span className="hidden sm:block">
            Drag and drop your cover image here
          </span>
          <span className="rounded-lg border bg-white px-5 py-2.5 font-medium text-primary">
            Browse files
          </span>
          <span className="text-xs text-muted-foreground">
            JPEG, PNG or WebP, up to 10 MB · Recommended aspect ratio 16:9
          </span>
        </button>
      )}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap gap-3 text-sm text-destructive"
        >
          {error}
          {file && (
            <button
              type="button"
              className="underline"
              onClick={() => start(file)}
            >
              Retry
            </button>
          )}
          <button type="button" className="underline" onClick={browse}>
            Choose another image
          </button>
          <button type="button" className="underline" onClick={cancel}>
            Dismiss
          </button>
        </div>
      )}
      {remove && (
        <Modal
          title="Remove cover image?"
          description="This image will be removed from the event when you save your changes. Your event details will remain unchanged."
          close={() => setRemove(false)}
        >
          <div className={ui.buttons}>
            <button type="button" data-safe onClick={() => setRemove(false)}>
              Keep Image
            </button>
            <button
              type="button"
              className={ui.danger}
              onClick={() => {
                cancel();
                change();
                setRemove(false);
              }}
            >
              Remove Image
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
