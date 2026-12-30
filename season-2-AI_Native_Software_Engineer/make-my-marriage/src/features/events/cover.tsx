"use client";
import Image from "next/image";
import { Flower2, EyeOff, Globe } from "lucide-react";
import { useState } from "react";

export function Publication({ published }: { published: boolean }) {
  const Icon = published ? Globe : EyeOff;
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 text-xs font-medium " +
        (published ? "text-emerald-800" : "text-muted-foreground")
      }
    >
      <Icon size={14} />
      {published ? "Published" : "Unpublished"}
    </span>
  );
}

export function Cover({
  id,
  position,
  className = "",
}: {
  id?: string;
  position?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState<string>();
  return (
    <div
      className={
        "relative grid place-items-center overflow-hidden rounded-xl bg-linear-to-br from-[#fcf5ec] via-[#f7e9e8] to-[#f4dde3] text-primary " +
        className
      }
    >
      {id && failed !== id ? (
        <Image
          unoptimized
          fill
          alt=""
          draggable={false}
          className={position === undefined ? "object-contain" : "object-cover"}
          style={
            position === undefined
              ? undefined
              : { objectPosition: position + "% " + position + "%" }
          }
          src={"/api/v1/events/covers?id=" + id}
          onError={() => setFailed(id)}
        />
      ) : (
        <div className="flex items-center gap-3 text-[#a87849]" aria-hidden>
          <span className="h-px w-7 bg-current opacity-50" />
          <Flower2 size={30} strokeWidth={1.2} />
          <span className="h-px w-7 bg-current opacity-50" />
        </div>
      )}
    </div>
  );
}
