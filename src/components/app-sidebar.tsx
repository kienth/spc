"use client";

import {
  Droplets,
  ExternalLink,
  Layers,
  PlusCircle,
  Settings,
  TrendingUp,
} from "lucide-react";
import {
  BUSINESSES,
  type BusinessId,
  UPCOMING_BUSINESS_SLOTS,
} from "@/config/businesses";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

interface AppSidebarProps {
  activeBusiness: BusinessId;
  onSelectBusiness: (id: BusinessId) => void;
  onOpenSettings: () => void;
  isLiveConnected: boolean;
  className?: string;
}

export function AppSidebar({
  activeBusiness,
  onSelectBusiness,
  onOpenSettings,
  isLiveConnected,
  className,
}: AppSidebarProps) {
  const currentBiz = BUSINESSES.find((b) => b.id === activeBusiness);

  return (
    <aside
      className={cn(
        "flex h-full w-64 flex-col border-r border-border bg-sidebar text-sidebar-foreground",
        className
      )}
    >
      {/* Brand */}
      <div className="flex items-center gap-3 px-4 py-4">
        <div className="flex size-9 items-center justify-center rounded-lg bg-sky-600 text-white shadow-xs">
          <TrendingUp className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight">
            SPC Business
          </p>
          <p className="truncate text-xs text-muted-foreground">
            Income &amp; Profit Hub
          </p>
        </div>
      </div>

      <Separator />

      {/* Business Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="mb-2 flex items-center justify-between px-2">
          <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            Businesses v1
          </span>
          <Badge variant="secondary" className="text-[10px]">
            {BUSINESSES.length}
          </Badge>
        </div>

        <nav className="space-y-1">
          {BUSINESSES.map((biz) => {
            const isActive = biz.id === activeBusiness;
            return (
              <button
                key={biz.id}
                type="button"
                onClick={() => onSelectBusiness(biz.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors",
                  isActive
                    ? "bg-sky-600/10 font-medium text-sky-700 ring-1 ring-sky-600/20 dark:bg-sky-500/15 dark:text-sky-300"
                    : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                )}
              >
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-md",
                    isActive
                      ? "bg-sky-600 text-white"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  <Droplets className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate">{biz.name}</span>
                    <span
                      className={cn(
                        "size-2 shrink-0 rounded-full",
                        isLiveConnected ? "bg-emerald-500" : "bg-amber-500"
                      )}
                      title={
                        isLiveConnected
                          ? "Connected to Google Sheets"
                          : "Using Sheet Snapshot"
                      }
                    />
                  </div>
                  <p className="truncate text-[11px] text-muted-foreground">
                    40/60 Profit Split
                  </p>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="mt-6">
          <div className="mb-2 flex items-center gap-1.5 px-2">
            <Layers className="size-3.5 text-muted-foreground" />
            <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              Expand Portfolio
            </span>
          </div>
          {UPCOMING_BUSINESS_SLOTS.map((slot) => (
            <div
              key={slot.id}
              className="rounded-lg border border-dashed border-border bg-muted/30 p-3 text-xs text-muted-foreground"
            >
              <div className="flex items-center gap-2 font-medium text-foreground/80">
                <PlusCircle className="size-3.5 text-muted-foreground" />
                <span>{slot.name}</span>
              </div>
              <p className="mt-1 leading-relaxed text-[11px]">
                {slot.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      <Separator />

      {/* Footer Actions */}
      <div className="space-y-2 p-3">
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-start gap-2"
          onClick={onOpenSettings}
        >
          <Settings className="size-4" />
          <span>Sheet Sync Settings</span>
        </Button>

        {currentBiz?.spreadsheetUrl && (
          <a
            href={currentBiz.spreadsheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <span>Open Google Sheet</span>
            <ExternalLink className="size-3.5" />
          </a>
        )}
      </div>
    </aside>
  );
}
