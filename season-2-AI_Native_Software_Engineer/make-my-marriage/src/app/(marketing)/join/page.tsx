import Link from "next/link";

export const metadata = {
  title: "Organizer invitation",
  robots: { index: false, follow: false },
};

export default function Join() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center gap-5 p-6">
      <p className="text-sm font-semibold text-primary">Make My Marriage</p>
      <h1 className="font-serif text-3xl">Organizer invitation</h1>
      <p>
        Invitation acceptance isn’t available yet. Keep your email private and
        check back later. If your link expires, ask the wedding Admin to send a
        new invitation.
      </p>
      <Link className="text-primary underline" href="/">
        Visit Make My Marriage
      </Link>
    </main>
  );
}
