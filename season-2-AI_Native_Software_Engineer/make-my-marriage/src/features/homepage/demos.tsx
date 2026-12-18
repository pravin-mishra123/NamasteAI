"use client";
import { useState } from "react";
import { Flower2, Heart, Crown, Minus, Plus } from "lucide-react";
import { events } from "./content";
import { Button } from "@/components/ui/button";

const themes = [
  ["Royal Indian", "bg-[#551a30] text-[#ffedce]", Crown],
  ["Floral Romance", "bg-[#fce5e5] text-[#782c44]", Flower2],
  ["Modern Minimal", "bg-white text-[#303a33]", Heart],
] as const;

export function Themes() {
  const [selected, setSelected] = useState(0);
  const [name, colors, Icon] = themes[selected];
  return (
    <div>
      <div
        aria-label={name + " sample wedding website"}
        role="group"
        className={`rounded-2xl border p-3 text-center shadow-sm transition-colors duration-500 ${colors}`}
      >
        <div
          className={`p-5 sm:p-8 ${selected === 2 ? "font-sans" : "border-4 border-double border-current/30 font-serif"}`}
        >
          <Icon aria-hidden className="mx-auto mb-5 size-8" strokeWidth={1.3} />
          <p className="text-xs tracking-[.18em] uppercase">
            Together with their families
          </p>
          <p
            className={`my-5 text-[clamp(2rem,3vw,3rem)] ${selected === 2 ? "font-light tracking-tight" : "display"}`}
          >
            Aarav &amp; Meera
          </p>
          <p>14 February 2027 · Jaipur</p>
          <div className="mx-auto mt-7 max-w-xs border-t border-current/25 pt-4">
            {events.map(([title, date, time]) => (
              <div
                key={title}
                className="flex justify-between gap-3 py-1.5 text-sm"
              >
                <span>{title}</span>
                <span>
                  {date} · {time}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div
        className="mt-5 flex flex-wrap justify-center gap-2"
        role="group"
        aria-label="Preview a theme"
      >
        {themes.map(([title], i) => (
          <button
            className="rounded-full border bg-white px-3 py-2.5 text-xs font-medium transition-colors aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-white"
            key={title}
            aria-pressed={selected === i}
            onClick={() => setSelected(i)}
          >
            {title}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Invitation() {
  const [attending, setAttending] = useState(true);
  const [companions, setCompanions] = useState(3);
  const [selected, setSelected] = useState<string[]>(
    events.map(([event]) => event),
  );
  const [saved, setSaved] = useState(false);
  const count = attending ? companions + 1 : 0;
  return (
    <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.15fr_1fr]">
      <div className="rounded-2xl border bg-background p-8 text-center">
        <Heart className="mx-auto mb-6 text-primary" aria-hidden />
        <p className="eyebrow">The Sharma family</p>
        <p className="mt-5 text-sm text-muted-foreground">
          You’re invited to celebrate
        </p>
        <p className="display my-5 text-3xl text-primary">Aarav &amp; Meera</p>
        <p className="text-sm">14 February 2027 · Jaipur</p>
      </div>
      <div className="panel shadow-sm">
        <p className="eyebrow mb-3">Try a sample RSVP</p>
        <h3 className="display mb-5 text-2xl">Will you be joining us?</h3>
        <div className="flex gap-2">
          {[true, false].map((yes) => (
            <button
              key={String(yes)}
              aria-pressed={yes === attending}
              className="flex-1 rounded-lg border px-2 py-3 text-sm aria-pressed:border-primary aria-pressed:bg-secondary aria-pressed:text-primary"
              onClick={() => {
                setAttending(yes);
                setSaved(false);
              }}
            >
              {yes ? "Accept" : "Decline"}
            </button>
          ))}
        </div>
        {attending && (
          <>
            <div className="row">
              <span className="flex-1">Companions</span>
              <Button
                size="icon"
                variant="outline"
                aria-label="Remove companion"
                disabled={!companions}
                onClick={() => {
                  setSaved(false);
                  setCompanions(companions - 1);
                }}
              >
                <Minus />
              </Button>
              {companions}
              <Button
                size="icon"
                variant="outline"
                aria-label="Add companion"
                onClick={() => {
                  setSaved(false);
                  setCompanions(companions + 1);
                }}
              >
                <Plus />
              </Button>
            </div>
            <fieldset className="text-sm">
              <legend className="mb-2 font-medium">Attending together</legend>
              {events.map(([event]) => (
                <label
                  key={event}
                  className="flex cursor-pointer items-center gap-3 py-2"
                >
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={selected.includes(event)}
                    onChange={(e) => {
                      setSaved(false);
                      setSelected(
                        e.target.checked
                          ? [...selected, event]
                          : selected.filter((item) => item !== event),
                      );
                    }}
                  />
                  {event}
                </label>
              ))}
            </fieldset>
          </>
        )}
        <Button
          className="mt-5 h-11 w-full"
          disabled={attending && !selected.length}
          onClick={() => setSaved(true)}
        >
          Preview response
        </Button>
        <p
          role="status"
          className="mt-3 text-center text-xs text-muted-foreground"
        >
          {saved
            ? attending
              ? "Accepted for " + selected.join(", ") + "."
              : "Invitation declined."
            : "Demo only. Nothing is sent."}
        </p>
      </div>
      <div className="rounded-xl border bg-muted p-6">
        <p className="eyebrow">Household preview</p>
        <p className="display my-5 text-3xl">The Sharma family</p>
        <div aria-live="polite">
          <p className="row">
            Guests attending <strong>{count}</strong>
          </p>
          <p className="row">
            Events selected <strong>{attending ? selected.length : 0}</strong>
          </p>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          One invitation and one response for the whole household.
        </p>
      </div>
    </div>
  );
}
