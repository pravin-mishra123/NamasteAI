"use client";
import { useRef, useState, useEffect } from "react";
import { CloudUpload, Camera, Trash2, Replace, Undo2 } from "lucide-react";
import {
  receiptTypes,
  receiptImageTypes,
  receiptLimit,
  receiptChunkSize,
} from "@/lib/contracts/expenses";
import { ReceiptCard, receiptEndpoint } from "./receipt-viewer";
import { redirectAfterSessionEnd } from "../auth/session-sync";
import { Modal } from "../events/modal";
import s from "./receipts.module.css";

export function ReceiptField({
  original,
  value,
  title,
  current,
  weddingId,
  change,
  block,
  disabled,
  issue,
}: {
  original?: string;
  value: string;
  title: string;
  current: string;
  weddingId: string;
  change: (id: string) => void;
  block: (pending: boolean) => void;
  disabled: boolean;
  issue?: string;
}) {
  const picker = useRef<HTMLInputElement>(null),
    camera = useRef<HTMLInputElement>(null);
  const request = useRef<XMLHttpRequest | null>(null);
  const [progress, setProgress] = useState<number>();
  const [error, fail] = useState("");
  const [file, setFile] = useState<File>();
  const [drag, highlight] = useState(false);
  const [confirm, ask] = useState(false);
  useEffect(() => {
    if (location.hash === "#receipt")
      document.getElementById("receipt")?.focus();
    return () => {
      const xhr = request.current;
      request.current = null;
      xhr?.abort();
    };
  }, []);
  function reset() {
    const xhr = request.current;
    request.current = null;
    xhr?.abort();
    fail("");
    setFile(undefined);
    setProgress(undefined);
    block(false);
  }
  function upload(files: FileList | File) {
    if (disabled || request.current) return;
    const next = files instanceof File ? files : files[0];
    if (!next) return;
    block(true);
    setFile(undefined);
    if (!(files instanceof File) && files.length !== 1)
      return fail("Choose one receipt at a time.");
    if (!receiptTypes.includes(next.type))
      return fail("Please upload a PDF, JPG, PNG or WebP file.");
    if (next.size > receiptLimit)
      return fail("Receipt must be 10 MB or smaller.");
    setFile(next);
    fail("");
    setProgress(0);
    send(next, 0);
  }
  function send(next: File, offset: number, id?: string) {
    const end = Math.min(next.size, offset + receiptChunkSize);
    const xhr = new XMLHttpRequest();
    request.current = xhr;
    xhr.open("POST", receiptEndpoint);
    xhr.timeout = 60000;
    xhr.responseType = "json";
    xhr.setRequestHeader("X-Receipt-Size", String(next.size));
    xhr.setRequestHeader("X-Receipt-Offset", String(offset));
    if (id) xhr.setRequestHeader("X-Receipt-Id", id);
    xhr.setRequestHeader("Content-Type", next.type);
    xhr.setRequestHeader("X-Receipt-Name", encodeURIComponent(next.name));
    xhr.setRequestHeader("X-Expected-Wedding-Id", weddingId);
    xhr.setRequestHeader("X-Expected-Account-Id", current);
    xhr.upload.onprogress = (e) => {
      if (request.current === xhr && e.lengthComputable)
        setProgress(
          Math.min(99, Math.round((100 * (offset + e.loaded)) / next.size)),
        );
    };
    xhr.onloadend = () => {
      if (request.current !== xhr) return;
      request.current = null;
      if (xhr.status === 202 && xhr.response?.data?.id && end < next.size)
        return send(next, end, xhr.response.data.id);
      setProgress(undefined);
      if ([401, 403, 412].includes(xhr.status))
        return redirectAfterSessionEnd("/access-check");
      if (xhr.status === 201 && xhr.response?.data?.id) {
        change(xhr.response.data.id);
        reset();
        return;
      }
      fail(
        xhr.response?.error?.message ??
          "We couldn’t upload your receipt. Please try again.",
      );
    };
    xhr.send(next.slice(offset, end, next.type));
  }
  const choose = (capture = false) => {
    if (progress === undefined) (capture ? camera : picker).current?.click();
  };
  function update(id: string) {
    reset();
    change(id);
    ask(false);
  }
  const replaced = !!original && value !== original;
  return (
    <section
      id="receipt"
      tabIndex={-1}
      className={s.field}
      aria-label="Receipt"
    >
      <p className="font-medium">
        Receipt{" "}
        <span className="font-normal text-muted-foreground">(optional)</span>
      </p>
      {[false, true].map((c) => (
        <input
          type="file"
          hidden
          key={String(c)}
          ref={c ? camera : picker}
          accept={(c ? receiptImageTypes : receiptTypes).join(",")}
          capture={c ? "environment" : undefined}
          aria-label={c ? "Take photo" : "Choose receipt"}
          onChange={(e) => {
            if (e.target.files) upload(e.target.files);
            e.target.value = "";
          }}
        />
      ))}
      <div
        className={s.zone}
        data-drag={drag}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && !request.current) highlight(true);
        }}
        onDragLeave={(e) => {
          if (
            !(e.relatedTarget instanceof Node) ||
            !e.currentTarget.contains(e.relatedTarget)
          )
            highlight(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          highlight(false);
          upload(e.dataTransfer.files);
        }}
      >
        {drag && (
          <div className={s.drop}>
            {value ? "Drop to replace receipt" : "Drop to upload receipt"}
          </div>
        )}
        {progress !== undefined ? (
          <div className={s.feedback} role="status">
            <span>{file?.name}</span>Uploading receipt… {progress}%
            <progress value={progress} max={100} />
            <button type="button" onClick={reset}>
              Cancel upload
            </button>
          </div>
        ) : value ? (
          <ReceiptCard
            key={value}
            id={value}
            title={title}
            saved={value === original}
          >
            <div className={s.actions}>
              <button type="button" onClick={() => choose()}>
                <Replace size={16} />
                Replace
              </button>
              <button
                type="button"
                className="text-red-700"
                onClick={() => (original ? ask(true) : update(""))}
              >
                <Trash2 size={16} />
                Remove
              </button>
            </div>
          </ReceiptCard>
        ) : (
          <button type="button" className={s.browse} onClick={() => choose()}>
            <CloudUpload size={30} />
            <span className="hidden sm:inline">
              Drag &amp; drop your receipt here or
            </span>
            <b>Browse Files</b>
            <span className="text-xs text-muted-foreground">
              PDF, JPG, PNG or WebP · Maximum 10 MB
            </span>
          </button>
        )}
      </div>
      {progress === undefined && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            One receipt per expense.
          </span>
          <button
            type="button"
            className="flex min-h-11 items-center gap-2 font-medium text-primary sm:hidden"
            onClick={() => choose(true)}
          >
            <Camera size={16} />
            Take Photo
          </button>
        </div>
      )}
      {replaced && (
        <div className={s.pending}>
          <span>
            Your existing receipt will be {value ? "replaced" : "removed"} when
            you save changes.
          </span>
          <button type="button" onClick={() => update(original)}>
            <Undo2 size={16} />
            Undo
          </button>
        </div>
      )}
      {(error || issue) && (
        <div
          role="alert"
          id="receiptMediaId"
          tabIndex={-1}
          className={s.problem}
        >
          {error || issue}
          <div className={s.actions}>
            {error && file && (
              <button type="button" onClick={() => upload(file)}>
                Retry
              </button>
            )}
            <button type="button" onClick={() => choose()}>
              Choose Another File
            </button>
            {error && (
              <button type="button" onClick={reset}>
                {value ? "Keep current receipt" : "Continue without receipt"}
              </button>
            )}
          </div>
        </div>
      )}
      {confirm && (
        <Modal
          title="Remove receipt?"
          close={() => ask(false)}
          description="This will remove the attached receipt when you save your changes. The expense and its payment details will be preserved."
        >
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              data-safe
              onClick={() => ask(false)}
              className="min-h-11 rounded-lg border px-4"
            >
              Cancel
            </button>
            <button
              type="button"
              className="min-h-11 rounded-lg bg-red-700 px-4 text-white"
              onClick={() => update("")}
            >
              Remove Receipt
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
