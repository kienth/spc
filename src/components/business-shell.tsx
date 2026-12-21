"use client";

import { useEffect, useState } from "react";
import { Loader2, LogOut, Menu, TrendingUp } from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
import { PinLoginScreen } from "@/components/pin-login-screen";
import { InstallAppButton } from "@/components/pwa-provider";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { WaterVendoDashboard } from "@/components/water-vendo/water-vendo-dashboard";
import type { BusinessId } from "@/config/businesses";
import {
  getSavedApiPin,
  getSavedAppsScriptUrl,
  saveApiPin,
  testAppsScriptHealth,
} from "@/lib/apps-script-api";

export function BusinessShell() {
  const [authState, setAuthState] = useState<
    "checking" | "locked" | "authenticated"
  >("checking");
  const [savedUrl, setSavedUrl] = useState("");
  const [savedPin, setSavedPin] = useState("");

  const [activeBusiness, setActiveBusiness] =
    useState<BusinessId>("water-vendo");
  const [waterVendoTab, setWaterVendoTab] = useState("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLiveConnected, setIsLiveConnected] = useState(false);

  useEffect(() => {
    const url = getSavedAppsScriptUrl();
    const pin = getSavedApiPin();
    setSavedUrl(url);
    setSavedPin(pin);

    if (!url || !pin) {
      setAuthState("locked");
      return;
    }

    let cancelled = false;
    testAppsScriptHealth(url, pin)
      .then((res) => {
        if (cancelled) return;
        setAuthState(res.ok ? "authenticated" : "locked");
      })
      .catch(() => {
        if (!cancelled) setAuthState("locked");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function handleOpenSettings() {
    setActiveBusiness("water-vendo");
    setWaterVendoTab("settings");
    setMobileMenuOpen(false);
  }

  function handleLockApp() {
    saveApiPin("");
    setSavedPin("");
    setIsLiveConnected(false);
    setMobileMenuOpen(false);
    setAuthState("locked");
  }

  if (authState === "checking") {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-background">
        <div className="flex items-center gap-2 text-xs text-muted-foreground animate-fade-in">
          <Loader2 className="size-4 animate-spin text-sky-600" />
          <span>Loading...</span>
        </div>
      </div>
    );
  }

  if (authState === "locked") {
    return (
      <PinLoginScreen
        initialUrl={savedUrl}
        initialPin={savedPin}
        onAuthenticated={(url, pin) => {
          setSavedUrl(url);
          setSavedPin(pin);
          setAuthState("authenticated");
        }}
      />
    );
  }

  return (
    <div className="flex min-h-screen w-full bg-background">
      {/* Desktop Sidebar (lg+) */}
      <div className="hidden lg:sticky lg:top-0 lg:block lg:h-screen lg:shrink-0">
        <AppSidebar
          activeBusiness={activeBusiness}
          onSelectBusiness={setActiveBusiness}
          onOpenSettings={handleOpenSettings}
          onLockApp={handleLockApp}
          isLiveConnected={isLiveConnected}
        />
      </div>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile & Tablet Top Header (< lg) */}
        <header className="sticky top-0 z-30 flex h-13 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2">
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Open menu"
                  />
                }
              >
                <Menu className="size-4" />
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0">
                <SheetTitle className="sr-only">Navigation</SheetTitle>
                <AppSidebar
                  activeBusiness={activeBusiness}
                  onSelectBusiness={(id) => {
                    setActiveBusiness(id);
                    setMobileMenuOpen(false);
                  }}
                  onOpenSettings={handleOpenSettings}
                  onLockApp={handleLockApp}
                  isLiveConnected={isLiveConnected}
                  className="w-full border-r-0"
                />
              </SheetContent>
            </Sheet>

            <div className="flex size-7 items-center justify-center rounded-lg bg-sky-600 text-white">
              <TrendingUp className="size-3.5" />
            </div>
            <span className="text-sm font-semibold">SPC Business</span>
          </div>

          <div className="flex items-center gap-1">
            <InstallAppButton variant="icon" />
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Lock"
              onClick={handleLockApp}
              className="text-muted-foreground hover:text-destructive"
            >
              <LogOut className="size-4" />
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-7">
          {activeBusiness === "water-vendo" && (
            <WaterVendoDashboard
              activeTab={waterVendoTab}
              onActiveTabChange={setWaterVendoTab}
              onConnectionStatusChange={setIsLiveConnected}
            />
          )}
        </main>
      </div>
    </div>
  );
}
