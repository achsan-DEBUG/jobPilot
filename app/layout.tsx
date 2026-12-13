import "@fortawesome/fontawesome-svg-core/styles.css";
import "./globals.css";
import Link from "next/link";
import { config } from "@fortawesome/fontawesome-svg-core";
import { Icon, faBriefcase, faFileLines, faHouse } from "./fa-icons";
import { ThemeSelector } from "./theme-selector";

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
    <Link href="/" className="flex min-w-0 items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-lg font-bold text-white shadow-sm">
        J
      </span>
      <span>
        <span className="block text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50">
          JobPilot
        </span>
        <span className="hidden text-xs text-slate-600 sm:block dark:text-slate-300">
          Votre recherche, en clair
        </span>
      </span>
    </Link>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var root=document.documentElement;var choice="auto";try{var saved=localStorage.getItem("jobpilot-theme");if(saved==="light"||saved==="dark"||saved==="auto")choice=saved}catch(e){root.dataset.themeStorageError="true"}root.dataset.themeChoice=choice;if(choice!=="auto")root.dataset.theme=choice})()`,
          }}
        />
      </head>
      <body>
        <div className="min-h-screen lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
          <aside className="hidden border-r border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-7 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:overflow-y-auto">
            <Brand />
            <div className="mt-5">
              <ThemeSelector />
            </div>
            <p className="mt-8 px-3 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Espace de travail
            </p>
            <nav aria-label="Navigation principale" className="mt-3 space-y-1">
              {navigation.map(({ href, label, icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors hover:bg-indigo-100 dark:hover:bg-indigo-950 hover:text-indigo-900 dark:hover:text-indigo-200 motion-reduce:transition-none"
                >
                  <span
                    aria-hidden="true"
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-sm text-slate-600 dark:text-slate-300 group-hover:bg-white dark:group-hover:bg-slate-700 group-hover:text-indigo-700 dark:group-hover:text-indigo-300"
                  >
                    <Icon icon={icon} />
                  </span>
                  {label}
                </Link>
              ))}
            </nav>
            <div className="mt-auto pt-8">
              <div className="rounded-xl border border-indigo-100 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950 p-4">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Gardez le cap
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
                  Un suivi simple pour avancer vers le bon poste.
                </p>
              </div>
            </div>
          </aside>
          <div className="min-w-0">
            <header className="border-b border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-4 sm:px-6 lg:hidden">
              <div className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <Brand />
                  <ThemeSelector />
                </div>
                <nav
                  aria-label="Navigation principale"
                  className="flex flex-wrap items-center gap-1 border-t border-slate-200 dark:border-slate-700 pt-2"
                >
                  {navigation.map(({ href, shortLabel, icon }) => (
                    <Link
                      key={href}
                      href={href}
                      className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-100 dark:hover:bg-indigo-950 hover:text-indigo-900 dark:hover:text-indigo-200 sm:text-sm"
                    >
                      <Icon icon={icon} className="text-slate-600 dark:text-slate-300" />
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
