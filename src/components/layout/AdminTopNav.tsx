import Link from "next/link";

export default function AdminTopNav() {
  const publicAppUrl = process.env.NEXT_PUBLIC_PUBLIC_APP_URL || 'https://www.migistus.com';

  return (
    <nav className="w-full bg-[#0a0a0f] border-b border-zinc-800 px-10 py-4 text-[#FFD700] font-[Cinzel] text-sm tracking-wide">
      <div className="flex items-center justify-between w-full">
        {/* Left navigation links */}
        <div className="flex gap-[40px]">
          {[
            { label: "Dashboard", href: "/kingdom" },
            { label: "🔄 Lifecycle Control", href: "/kingdom/lifecycle" },
            { label: "Product Pool", href: "/kingdom/products" },
            { label: "Moderation", href: "/moderation" },
            { label: "User Management", href: "/kingdom/users" },
            { label: "📧 Email Templates", href: "/kingdom/email-templates" },
            { label: "Settings", href: "/kingdom/settings" },
          ].map(({ label, href }) => (
            <Link
              key={href}
              href={href}
              className="no-underline text-[#FFD700] hover:text-white hover:drop-shadow-[0_0_6px_silver] transition duration-200"
            >
              {label}
            </Link>
          ))}
        </div>

        {/* Right-side links */}
        <div className="flex gap-[32px]">
          <a
            href={`${publicAppUrl}/account`}
            className="no-underline text-[#FFD700] hover:text-white hover:drop-shadow-[0_0_6px_silver] transition duration-200"
          >
            Account
          </a>
          <a
            href={`${publicAppUrl}/contact`}
            className="no-underline text-[#FFD700] hover:text-white hover:drop-shadow-[0_0_6px_silver] transition duration-200"
          >
            Support
          </a>
        </div>
      </div>
    </nav>
  );
}
