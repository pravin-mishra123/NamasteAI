import {
  Check,
  Flower2,
  Images,
  LayoutDashboard,
  MapPin,
  Play,
  QrCode,
  Users,
} from "lucide-react";
import { Assignments, Schedule, Spending, metrics } from "./workspace";
import { Invitation, Themes } from "./demos";

function Benefits() {
  return (
    <section className="band bg-muted">
      <div className="wrap">
        <div className="intro">
          <h2>
            All the joy. <em>Less of the chaos.</em>
          </h2>
          <p className="copy">
            Give your family one place to check the plan, from the first venue
            visit to the last dance.
          </p>
        </div>
        <div className="tiles">
          {(
            [
              [
                LayoutDashboard,
                "One organized workspace",
                "Keep ceremony times, guest lists, tasks and expenses together.",
              ],
              [
                Users,
                "Everyone on the same page",
                "Give your partner and family a shared plan and clear responsibilities.",
              ],
              [
                Flower2,
                "More time to celebrate",
                "See which households still need a reminder without searching through messages.",
              ],
            ] as const
          ).map(([Icon, title, body]) => (
            <article className="panel" key={title}>
              <Icon
                className="mb-5 size-10 rounded-xl bg-secondary p-2 text-primary"
                aria-hidden
              />
              <h3 className="display text-2xl">{title}</h3>
              <p className="copy text-sm">{body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Planning() {
  return (
    <>
      <Benefits />
      <section className="band wrap" id="features">
        <p className="eyebrow mb-4">Your wedding workspace</p>
        <h2 className="mb-10">
          Every detail, <em>thoughtfully connected.</em>
        </h2>
        <div className="grid gap-5 md:grid-cols-2">
          {(
            [
              [
                "Know who’s coming.",
                "Track household sizes and responses for each event.",
                <ul key="guests">
                  {[
                    ["Sharma family", "4 guests", "Accepted"],
                    ["Vikram & Priya", "2 guests", "Pending"],
                    ["Arvind Mehta", "1 guest", "Declined"],
                  ].map(([name, size, status]) => (
                    <li key={name} className="row">
                      <span className="flex-1">{name}</span>
                      {size}
                      <span className="chip">{status}</span>
                    </li>
                  ))}
                </ul>,
              ],
              [
                "Give every celebration its moment.",
                "Plan each ceremony with its own time and venue.",
                <Schedule key="events" />,
              ],
              [
                "Share the checklist.",
                "Assign tasks, set due dates and see what’s done.",
                <Assignments key="tasks" />,
              ],
              [
                "Know where every rupee goes.",
                "Record what you spend and see the totals by category.",
                <div key="expenses">
                  <p className="row">
                    Total recorded{" "}
                    <strong className="text-xl text-primary">₹8,40,000</strong>
                  </p>
                  <Spending />
                </div>,
              ],
              [
                "Find your wedding team.",
                "Discover nearby vendors and track who you’ve booked.",
                <div key="vendors">
                  <p className="row">
                    Rambagh Catering <span className="chip">Booked</span>
                  </p>
                  <p className="row">
                    Studio Lumiere <span className="chip">Shortlisted</span>
                  </p>
                  <p className="row text-primary">
                    <MapPin aria-hidden className="size-4" />
                    <span className="flex-1">Jaipur, Rajasthan</span>
                  </p>
                </div>,
              ],
              [
                "See the bigger picture.",
                "Check attendance, expenses and progress at a glance.",
                <dl key="overview" className="grid grid-cols-2 gap-3">
                  {metrics.map(([title, value]) => (
                    <div
                      className="rounded-lg border bg-white p-3 max-[375px]:px-1.5"
                      key={title}
                    >
                      <dt className="text-xs text-muted-foreground">{title}</dt>
                      <dd className="mt-2 text-lg font-semibold max-[375px]:text-sm">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>,
              ],
            ] as const
          ).map(([title, description, preview]) => (
            <article key={title} className="panel flex flex-col">
              <h3 className="display text-2xl">{title}</h3>
              <p className="my-4 text-sm text-muted-foreground">
                {description}
              </p>
              <div className="mt-auto rounded-xl bg-muted px-4 py-3">
                {preview}
              </div>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}

export function GuestExperience() {
  return (
    <>
      <section className="band bg-muted" id="themes">
        <div className="wrap split">
          <div>
            <p className="eyebrow mb-4">Wedding websites</p>
            <h2>
              A beautiful invitation to <em>your beautiful beginning.</em>
            </h2>
            <p className="copy">
              Share your celebrations, venue directions and welcome message on a
              wedding website that feels like you. Try the three themes on this
              sample schedule.
            </p>
            <ul className="mt-7 space-y-4 text-sm">
              {[
                "No guest account required",
                "Choose which events to publish",
                "Keep personal invitations separate",
              ].map((text) => (
                <li className="flex items-center gap-3" key={text}>
                  <Check aria-hidden className="size-4 text-primary" />
                  {text}
                </li>
              ))}
            </ul>
          </div>
          <Themes />
        </div>
      </section>
      <section className="band wrap" id="invitations">
        <div className="intro">
          <p className="eyebrow mb-4">Invitations &amp; RSVP</p>
          <h2>
            Invite beautifully. <em>Know who’s coming.</em>
          </h2>
          <p className="copy">
            Email a personal invitation or share a link yourself on WhatsApp.
            Send a reminder to households that haven’t replied.
          </p>
        </div>
        <Invitation />
      </section>
      <section className="band bg-muted">
        <div className="wrap split">
          <div>
            <p className="eyebrow mb-4">Better together</p>
            <h2>
              Because a wedding is <em>never planned alone.</em>
            </h2>
            <p className="copy">
              Invite family members as managers to help with bookings, guest
              lists and expenses. Admins decide who joins the workspace.
            </p>
          </div>
          <div className="panel">
            <h3 className="display mb-5 text-2xl">Family checklist</h3>
            <div className="mb-4 flex flex-wrap gap-2">
              {["Aarav", "Meera", "Ananya", "Rohan"].map((name) => (
                <span className="chip" key={name}>
                  {name}
                </span>
              ))}
            </div>
            <Assignments />
          </div>
        </div>
      </section>
      <section id="gallery" className="band wrap">
        <div className="intro">
          <p className="eyebrow mb-4">Beyond the planning</p>
          <h2>
            Share the celebration. <em>Keep the memories.</em>
          </h2>
        </div>
        <div className="tiles">
          <article className="panel">
            <Images className="mb-5 text-primary" aria-hidden />
            <h3 className="display text-2xl">Private photo albums</h3>
            <p className="copy mb-6 text-sm">
              Collect photos by ceremony and choose whether guests can download
              them.
            </p>
            {["Mehendi", "Sangeet", "Reception"].map((label, i) => (
              <div key={label} className="row">
                {label}
                <span className="text-muted-foreground">
                  {[124, 210, 186][i]} photos
                </span>
              </div>
            ))}
          </article>
          <article className="panel">
            <QrCode className="mb-5 text-primary" aria-hidden />
            <h3 className="display text-2xl">Scan. Share. Remember.</h3>
            <p className="copy mb-6 text-sm">
              Let guests add their favourite moments to an album with a QR code.
            </p>
            <div className="rounded-xl bg-muted py-5 text-center">
              <QrCode
                aria-hidden
                className="mx-auto mb-3 size-20 text-primary"
                strokeWidth={1.2}
              />
              <span className="text-xs">Sample upload card</span>
            </div>
          </article>
          <article className="panel">
            <Play aria-hidden className="mb-5 text-primary" />
            <h3 className="display text-2xl">Bring loved ones closer</h3>
            <p className="copy mb-6 text-sm">
              Embed a YouTube stream on your wedding website for family joining
              from afar.
            </p>
            <div className="rounded-xl bg-primary py-7 text-center text-white">
              <Play
                aria-hidden
                className="mx-auto mb-3 size-10 rounded-full border p-2"
              />
              <p className="display text-xl">Wedding ceremony</p>
              <p className="mt-2 text-xs">14 Feb 2027 · 4:30 PM IST</p>
            </div>
          </article>
        </div>
      </section>
    </>
  );
}
