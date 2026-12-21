"use client";

import * as React from "react";
import { Download, MoreVertical, PlusSquare, Share, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ResponsiveModal,
  ResponsiveModalFooter,
} from "@/components/ui/responsive-modal";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface PwaContextValue {
  isInstalled: boolean;
  isIos: boolean;
  hasNativePrompt: boolean;
  install: () => Promise<void>;
}

const PwaContext = React.createContext<PwaContextValue>({
  isInstalled: false,
  isIos: false,
  hasNativePrompt: false,
  install: async () => {},
});

export function usePwaInstall() {
  return React.useContext(PwaContext);
}

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = React.useState(false);
  const [isIos, setIsIos] = React.useState(false);
  const [guideOpen, setGuideOpen] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    // Detect already-installed standalone mode (Android + iOS)
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIsInstalled(standalone);

    // Detect iOS / iPadOS Safari
    const ua = window.navigator.userAgent;
    const iosDevice =
      /iPad|iPhone|iPod/.test(ua) ||
      (ua.includes("Mac") && "ontouchend" in document);
    setIsIos(iosDevice);

    // Register Service Worker (respects GitHub Pages basePath)
    if ("serviceWorker" in navigator) {
      const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
      navigator.serviceWorker
        .register(`${basePath}/sw.js`, { scope: `${basePath}/` })
        .catch(() => {
          // Ignore SW registration failure on unsupported local origins
        });
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setGuideOpen(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const install = React.useCallback(async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setGuideOpen(true);
  }, [deferredPrompt]);

  return (
    <PwaContext.Provider
      value={{
        isInstalled,
        isIos,
        hasNativePrompt: Boolean(deferredPrompt),
        install,
      }}
    >
      {children}

      <ResponsiveModal
        open={guideOpen}
        onOpenChange={setGuideOpen}
        title="Install SPC Business"
      >
        <div className="space-y-4 text-xs">
          {isIos ? (
            <ol className="space-y-3">
              <li className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-sky-600/10 text-sky-600">
                  <Share className="size-4" />
                </span>
                <div>
                  <p className="font-semibold text-foreground">
                    1. Tap Share in Safari
                  </p>
                  <p className="mt-0.5 text-muted-foreground">
                    Tap the Share icon at the bottom or top toolbar.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-sky-600/10 text-sky-600">
                  <PlusSquare className="size-4" />
                </span>
                <div>
                  <p className="font-semibold text-foreground">
                    2. Add to Home Screen
                  </p>
                  <p className="mt-0.5 text-muted-foreground">
                    Scroll down, tap <strong>Add to Home Screen</strong>, then{" "}
                    <strong>Add</strong>.
                  </p>
                </div>
              </li>
            </ol>
          ) : (
            <ol className="space-y-3">
              <li className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-sky-600/10 text-sky-600">
                  <MoreVertical className="size-4" />
                </span>
                <div>
                  <p className="font-semibold text-foreground">
                    1. Open Browser Menu
                  </p>
                  <p className="mt-0.5 text-muted-foreground">
                    Tap the menu icon (⋮) in Chrome, Edge, or Samsung Internet.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-sky-600/10 text-sky-600">
                  <Smartphone className="size-4" />
                </span>
                <div>
                  <p className="font-semibold text-foreground">
                    2. Install App / Add to Home screen
                  </p>
                  <p className="mt-0.5 text-muted-foreground">
                    Select <strong>Install app</strong> or{" "}
                    <strong>Add to Home screen</strong> to launch fullscreen.
                  </p>
                </div>
              </li>
            </ol>
          )}

          <ResponsiveModalFooter>
            <Button
              type="button"
              size="sm"
              onClick={() => setGuideOpen(false)}
              className="bg-sky-600 text-white hover:bg-sky-700"
            >
              Got it
            </Button>
          </ResponsiveModalFooter>
        </div>
      </ResponsiveModal>
    </PwaContext.Provider>
  );
}

export function InstallAppButton({
  variant = "sidebar",
}: {
  variant?: "sidebar" | "icon" | "subtle";
}) {
  const { isInstalled, install } = usePwaInstall();

  if (isInstalled) return null;

  if (variant === "icon") {
    return (
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Install App"
        title="Install App"
        onClick={() => void install()}
        className="text-sky-600 hover:bg-sky-600/10 hover:text-sky-700"
      >
        <Download className="size-4" />
      </Button>
    );
  }

  if (variant === "subtle") {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="mx-auto flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        <Smartphone className="size-3.5" />
        <span>Install on Android / iOS</span>
      </button>
    );
  }

  return (
    <Button
      variant="outline"
      size="sm"
      className="h-8 w-full justify-start gap-2 border-sky-600/25 bg-sky-600/5 text-xs text-sky-700 hover:bg-sky-600/10 dark:text-sky-300"
      onClick={() => void install()}
    >
      <Download className="size-3.5" />
      <span>Install App</span>
    </Button>
  );
}
