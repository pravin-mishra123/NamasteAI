import Link from "next/link";
export default function MissingEvent() {
  return (
    <main className="m-auto p-6 text-center">
      <h1 className="mb-4 font-serif text-3xl">Event unavailable</h1>
      <Link className="text-primary underline" href="/events">
        Back to Events
      </Link>
    </main>
  );
}
