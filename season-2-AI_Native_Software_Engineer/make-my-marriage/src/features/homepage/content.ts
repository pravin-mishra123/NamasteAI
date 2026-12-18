export const links = [
  ["Features", "#features"],
  ["How it works", "#how-it-works"],
  ["Themes", "#themes"],
  ["FAQ", "#faq"],
] as const;

export const events = [
  ["Mehendi", "12 Feb", "11 AM", "Courtyard Lawn"],
  ["Sangeet", "13 Feb", "7 PM", "Grand Pavilion"],
  ["Wedding ceremony", "14 Feb", "4:30 PM", "Heritage Mandap"],
  ["Reception", "14 Feb", "8 PM", "Darbar Hall"],
] as const;

export const tasks = [
  ["Finalize the venue", "Aarav", true],
  ["Confirm the tasting menu", "Ananya", true],
  ["Send guest invitations", "Meera", false],
  ["Review wedding expenses", "Rohan", false],
] as const;
export const expenses = [
  ["Venue", "₹4,50,000"],
  ["Catering", "₹2,10,000"],
  ["Photography", "₹1,80,000"],
] as const;

export const faq = [
  [
    "What is Make My Marriage?",
    "A shared workspace for one wedding. You and your family can plan ceremonies, coordinate guests, divide tasks and keep track of spending.",
  ],
  [
    "Can my partner and family help plan?",
    "Yes. Admins can invite family members as managers. Managers can edit the shared plans, including expenses. Only admins can manage organizers.",
  ],
  [
    "Do guests need an account?",
    "No. Each household gets a personal invitation link. One person responds for the group and selects the celebrations they’ll attend together.",
  ],
  [
    "Can I invite different people to different events?",
    "Yes. Choose the events for each household. Their personal invitation shows only those events, with the relevant times and venues.",
  ],
  [
    "What appears on our wedding website?",
    "Choose a theme, welcome message, published events and directions. Household invitations and private galleries have separate access links.",
  ],
  [
    "Who can see our wedding photos?",
    "Organizers control which albums a link opens and whether it allows viewing, uploads or downloads. Anyone with the link or QR code can use those permissions until access expires or is revoked.",
  ],
  [
    "Can I book or pay vendors here?",
    "You can discover vendors, save contact details and track booking status. Arrange bookings and payments directly with vendors, then record your expenses in rupees.",
  ],
] as const;
