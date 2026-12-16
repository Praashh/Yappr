import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-stone-950">
      <header className="flex items-center justify-between px-6 py-4">
        <Link href="/" className="text-xl font-bold text-orange-500">
          Yappr
        </Link>
        <Link
          href="/"
          className="text-sm text-stone-400 transition hover:text-stone-200"
        >
          Back to Home
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center px-4">
        {children}
      </main>
    </div>
  );
}
