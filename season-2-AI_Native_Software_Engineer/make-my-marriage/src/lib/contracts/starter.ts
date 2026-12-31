// Stable IDs survive edits to the suggested wording.
export const starterGroups = [
  {
    name: "Wedding Planning",
    category: "Planning",
    items: [
      { id: "date", title: "Finalize wedding date", priority: "HIGH" },
      { id: "budget", title: "Prepare wedding budget", priority: "HIGH" },
      { id: "guests", title: "Create wedding guest list", priority: "MEDIUM" },
      { id: "venue", title: "Finalize wedding venue", priority: "HIGH" },
    ],
  },
  {
    name: "Invitations",
    category: "Invitations",
    items: [
      { id: "design", title: "Finalize invitation design", priority: "MEDIUM" },
      {
        id: "contacts",
        title: "Verify guest contact details",
        priority: "MEDIUM",
      },
      { id: "send", title: "Send wedding invitations", priority: "HIGH" },
      { id: "rsvp", title: "Follow up on RSVPs", priority: "MEDIUM" },
    ],
  },
  {
    name: "Photography & Videography",
    category: "Photography",
    items: [
      { id: "shortlist", title: "Shortlist photographers", priority: "MEDIUM" },
      {
        id: "photographer",
        title: "Book wedding photographer",
        priority: "HIGH",
      },
      {
        id: "requirements",
        title: "Finalize photography requirements",
        priority: "MEDIUM",
      },
      {
        id: "schedule",
        title: "Confirm photography schedule",
        priority: "MEDIUM",
      },
    ],
  },
  {
    name: "Catering",
    category: "Catering",
    items: [
      {
        id: "caterers",
        title: "Shortlist catering vendors",
        priority: "MEDIUM",
      },
      { id: "tasting", title: "Schedule food tasting", priority: "MEDIUM" },
      { id: "menu", title: "Finalize wedding menu", priority: "HIGH" },
      {
        id: "headcount",
        title: "Confirm final guest count with caterer",
        priority: "MEDIUM",
      },
    ],
  },
  {
    name: "Outfits & Makeup",
    category: "Shopping",
    items: [
      {
        id: "outfits",
        title: "Finalize bridal and groom outfits",
        priority: "MEDIUM",
      },
      {
        id: "makeup",
        title: "Book makeup and hair artist",
        priority: "MEDIUM",
      },
      { id: "fittings", title: "Schedule outfit fittings", priority: "MEDIUM" },
      {
        id: "jewelry",
        title: "Coordinate jewelry and accessories",
        priority: "MEDIUM",
      },
    ],
  },
  {
    name: "Decoration & Entertainment",
    category: "Decorations",
    items: [
      {
        id: "decor",
        title: "Finalize floral and stage decor theme",
        priority: "MEDIUM",
      },
      { id: "music", title: "Book DJ or live band", priority: "MEDIUM" },
      { id: "sangeet", title: "Plan Sangeet performances", priority: "MEDIUM" },
      {
        id: "lights",
        title: "Confirm lighting and sound setup",
        priority: "MEDIUM",
      },
    ],
  },
  {
    name: "Wedding Ceremonies",
    category: "Ceremonies",
    items: [
      {
        id: "officiant",
        title: "Book priest or officiant",
        priority: "MEDIUM",
      },
      {
        id: "essentials",
        title: "Arrange ceremony essentials and samagri",
        priority: "MEDIUM",
      },
      {
        id: "timings",
        title: "Finalize Baraat and Varmala timings",
        priority: "HIGH",
      },
      {
        id: "roles",
        title: "Assign family ceremony roles",
        priority: "MEDIUM",
      },
    ],
  },
  {
    name: "Final Preparations",
    category: "Planning",
    items: [
      {
        id: "vendors",
        title: "Confirm vendor arrival schedules",
        priority: "HIGH",
      },
      {
        id: "payments",
        title: "Prepare vendor balance payments",
        priority: "MEDIUM",
      },
      {
        id: "kit",
        title: "Pack wedding day emergency kit",
        priority: "MEDIUM",
      },
      {
        id: "itinerary",
        title: "Share final itinerary with coordinators",
        priority: "MEDIUM",
      },
    ],
  },
] as const;
export const suggestions = starterGroups.flatMap((group) =>
  group.items.map((item) => ({ ...item, category: group.category })),
);
export const starterIds: string[] = suggestions.map((item) => item.id);
