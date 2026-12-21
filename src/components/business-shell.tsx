"use client";

import { useState } from "react";
import { Menu, TrendingUp } from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { WaterVendoDashboard } from "@/components/water-vendo/water-vendo-dashboard";
import type { BusinessId } from "@/config/businesses";

export function BusinessShell() {
  const [activeBusiness, setActiveBusiness] =
    useState<BusinessId>("water-vendo");
  const [waterVendoTab, setWaterVendoTab] = useState("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLiveConnected, setIsLiveConnected] = useState(false);

  function handleOpenSettings() {
    setActiveBusiness("water-vendo");
    setWaterVendoTab("settings");
    setMobileMenuOpen(false);
  }

  return (
    <div className="flex min-h-screen w-full bg-background">
      {/* Desktop Sidebar */}
      <div className="hidden md:sticky md:top-0 md:block md:h-screen md:shrink-0">
        <AppSidebar
          activeBusiness={activeBusiness}
          onSelectBusiness={setActiveBusiness}
          onOpenSettings={handleOpenSettings}
          isLiveConnected={isLiveConnected}
        />
      </div>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur md:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-sky-600 text-white">
              <TrendingUp className="size-4" />
            </div>
            <span className="text-sm font-semibold">SPC Business</span>
          </div>

          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger
              render={
                <Button variant="outline" size="icon-sm" aria-label="Open menu" />
              }
            >
              <Menu className="size-4" />
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-0">
              <SheetTitle className="sr-only">Business Navigation</SheetTitle>
              <AppSidebar
                activeBusiness={activeBusiness}
                onSelectBusiness={(id) => {
                  setActiveBusiness(id);
                  setMobileMenuOpen(false);
                }}
                onOpenSettings={handleOpenSettings}
                isLiveConnected={isLiveConnected}
                className="w-full border-r-0"
              />
            </SheetContent>
          </Sheet>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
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
