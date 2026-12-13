import "@fortawesome/fontawesome-svg-core/styles.css";
import "./globals.css";
import Link from "next/link";
import { config } from "@fortawesome/fontawesome-svg-core";
import { Icon, faBriefcase, faFileLines, faHouse } from "./fa-icons";

// Styles are imported above; prevent Font Awesome from injecting them again at runtime.
config.autoAddCss = false;

export const metadata = {
  title: "JobPilot",
  description: "Suivez vos candidatures et préparez vos prochaines étapes.",
};

const navigation = [
  { href: "/", label: "Tableau de bord", shortLabel: "Accueil", icon: faHouse },
  { href: "/offres", label: "Offres et candidatures", shortLabel: "Offres", icon: faBriefcase },
  { href: "/cv", label: "Mes CV", shortLabel: "Mes CV", icon: faFileLines },
];

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-lg font-bold text-white shadow-sm">
        J
      </span>
      <span>
        <span className="block text-lg font-bold tracking-tight text-slate-900">JobPilot</span>
        <span className="block text-xs text-slate-500">Votre recherche, en clair</span>
      </span>
    </Link>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <div className="min-h-screen lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
          <aside className="hidden border-r border-slate-300 bg-white px-5 py-7 lg:flex lg:flex-col">
            <Brand />
            <p className="mt-10 px-3 text-xs font-bold uppercase tracking-wider text-slate-600">
              Espace de travail
            </p>
            <nav aria-label="Navigation principale" className="mt-3 space-y-1">
              {navigation.map(({ href, label, icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-indigo-100 hover:text-indigo-900 motion-reduce:transition-none"
                >
                  <span
                    aria-hidden="true"
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-sm text-slate-500 group-hover:bg-white group-hover:text-indigo-600"
                  >
                    <Icon icon={icon} />
                  </span>
                  {label}
                </Link>
              ))}
            </nav>
            <div className="mt-auto rounded-xl border border-indigo-100 bg-indigo-50 p-4">
              <p className="text-sm font-semibold text-slate-800">Gardez le cap</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Un suivi simple pour avancer vers le bon poste.
              </p>
            </div>
          </aside>
          <div className="min-w-0">
            <header className="border-b border-slate-300 bg-white px-4 py-4 sm:px-6 lg:hidden">
              <div className="flex flex-col gap-3">
                <Brand />
                <nav
                  aria-label="Navigation principale"
                  className="flex flex-wrap items-center gap-1 border-t border-slate-200 pt-2"
                >
                  {navigation.map(({ href, shortLabel, icon }) => (
                    <Link
                      key={href}
                      href={href}
                      className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-indigo-100 hover:text-indigo-900 sm:text-sm"
                    >
                      <Icon icon={icon} className="text-slate-500" />
                      {shortLabel}
                    </Link>
                  ))}
                </nav>
              </div>
            </header>
            <main className="mx-auto w-full max-w-screen-2xl space-y-7 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
              {children}
            </main>
          </div>
        </div>
      </body>
    </html>
  );
}
