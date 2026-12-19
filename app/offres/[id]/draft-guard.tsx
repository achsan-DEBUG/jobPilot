"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { handleDraftNavigation } from "@/lib/draft-navigation";

interface Drafts {
  description: boolean;
  suggestions: boolean;
}
const DraftContext = createContext<((name: keyof Drafts, active: boolean) => void) | null>(null);

export function useOfferDraft(name: keyof Drafts, active: boolean) {
  const setDraft = useContext(DraftContext);
  useEffect(() => {
    if (!setDraft) throw new Error("Offer draft guard is missing.");
    setDraft(name, active);
    return () => setDraft(name, false);
  }, [setDraft, name, active]);
}

export function DraftGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Drafts>({ description: false, suggestions: false });
  const guardActive = useRef(false);
  const guardNeeded = useRef(false);
  const dirty = drafts.description || drafts.suggestions;
  const setDraft = useRef((name: keyof Drafts, active: boolean) => {
    setDrafts((current) => (current[name] === active ? current : { ...current, [name]: active }));
  }).current;

  useEffect(() => {
    if (!dirty) return;
    guardNeeded.current = true;
    let leaving = false;
    const warning = "Des modifications ne sont pas enregistrées. Voulez-vous quitter cette page ?";
    const unload = (event: BeforeUnloadEvent) => {
      if (!leaving) event.preventDefault();
    };
    const click = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest("a");
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, location.href);
      if (
        url.href === location.href ||
        (url.pathname === location.pathname && url.search === location.search && url.hash)
      )
        return;
      if (!confirm(warning)) {
        event.preventDefault();
        event.stopPropagation();
      } else {
        leaving = true;
        if (history.state?.jobpilotDraftGuard) {
          event.preventDefault();
          event.stopPropagation();
          addEventListener(
            "popstate",
            (popEvent) => {
              popEvent.stopImmediatePropagation();
              if (url.origin === location.origin)
                router.push(`${url.pathname}${url.search}${url.hash}`);
              else location.assign(url.href);
            },
            { capture: true, once: true },
          );
          history.back();
        }
      }
    };
    const submit = (event: SubmitEvent) => {
      if (!confirm(warning)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const guard = { ...history.state, jobpilotDraftGuard: true };
    if (!guardActive.current) {
      history.pushState(guard, "", location.href);
      guardActive.current = true;
    }
    const pop = (event: PopStateEvent) => {
      if (leaving) return;
      handleDraftNavigation(
        () => confirm(warning),
        () => {
          leaving = true;
          history.back();
        },
        () => {
          event.stopImmediatePropagation();
          history.pushState(guard, "", location.href);
        },
      );
    };
    addEventListener("beforeunload", unload);
    addEventListener("popstate", pop, true);
    document.addEventListener("click", click, true);
    document.addEventListener("submit", submit, true);
    return () => {
      guardNeeded.current = false;
      removeEventListener("beforeunload", unload);
      removeEventListener("popstate", pop, true);
      document.removeEventListener("click", click, true);
      document.removeEventListener("submit", submit, true);
      setTimeout(() => {
        if (!guardNeeded.current && !leaving && history.state?.jobpilotDraftGuard) {
          guardActive.current = false;
          addEventListener("popstate", (event) => event.stopImmediatePropagation(), {
            capture: true,
            once: true,
          });
          history.back();
        }
      }, 0);
    };
  }, [dirty, router]);

  return <DraftContext.Provider value={setDraft}>{children}</DraftContext.Provider>;
}
