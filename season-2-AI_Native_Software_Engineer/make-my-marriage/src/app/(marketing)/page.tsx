import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 items-center px-6 py-20">
      <div className="max-w-xl space-y-6">
        <h1 className="font-serif text-5xl tracking-tight text-primary sm:text-7xl">
          Make My Marriage
        </h1>
        <p className="max-w-md text-lg leading-relaxed text-muted-foreground">
          One place to plan your wedding and coordinate with the people helping
          you.
        </p>
        <Button asChild className="h-11 px-4">
          <Link href="/login">
            Sign in
            <ArrowRight aria-hidden="true" data-icon="inline-end" />
          </Link>
        </Button>
      </div>
    </main>
  );
}
