import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Details } from "@/features/events/details";
import { coordinatorOptions, Identity } from "@/features/events/coordinator";
import type { EventData } from "@/lib/contracts/events";

test("only namesakes show their email in the picker and selected identity", () => {
  const options = coordinatorOptions(
    ["Meera Shah", "meera  shah", "Rohan Shah"].map((name, i) => ({
      id: String(i),
      name,
      role: "MANAGER",
      isCreator: false,
      email: i + "@example.com",
    })),
  );
  const labels = options.map((person) =>
    renderToStaticMarkup(<Identity person={person} current="0" />),
  );
  expect(labels[0]).toContain("0@example.com");
  expect(labels[1]).toContain("1@example.com");
  expect(labels[2]).not.toContain("@example.com");
});

function details(status: EventData["status"], coordinatorId?: string) {
  return renderToStaticMarkup(
    <Details
      current="manager"
      coordinators={[
        {
          id: "manager",
          name: "Meera Shah",
          role: "MANAGER",
          isCreator: false,
        },
      ]}
      backHref="/events?q=Music"
      revision={0}
      timezone="Asia/Kolkata"
      event={{
        id: "music",
        revision: 0,
        status,
        coordinatorId,
        name: "Music",
        startsAt: "2029-04-01T10:00:00Z",
        description: undefined,
        dressCode: undefined,
        location: {
          city: "Pune",
          venueName: "Hall",
          addressLine1: undefined,
          mapsUrl: undefined,
        },
        published: false,
        canReactivate: false,
      }}
    />,
  );
}

test("coordinator links keep the event list context and target the picker", () => {
  expect(details("UPCOMING")).toContain("Assign Coordinator");
  const assigned = details("UPCOMING", "manager");
  expect(assigned).toContain("Meera Shah (You)");
  expect(assigned).toContain("Change Coordinator");
  expect(assigned).toContain("/events/music/edit?q=Music#coordinator");
  expect(details("UPCOMING", "missing")).toContain("Coordinator unavailable");
});

test.each(["CANCELLED", "COMPLETED"] as const)(
  "%s shows the coordinator without assignment actions",
  (status) => {
    const html = details(status, "manager");
    expect(html).toContain("Meera Shah (You)");
    expect(html).not.toContain("#coordinator");
  },
);
