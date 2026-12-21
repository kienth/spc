"use client";

import {
  Droplets,
  LogOut,
  PlusCircle,
  Settings,
  TrendingUp,
} from "lucide-react";
import { BUSINESSES, type BusinessId } from "@/config/businesses";
import { InstallAppButton } from "@/components/pwa-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

interface AppSidebarProps {
  activeBusiness: BusinessId;
  onSelectBusiness: (id: BusinessId) => void;
  onOpenSettings: () => void;
  onLockApp: () => void;
  isLiveConnected: boolean;
  className?: string;
}

export function AppSidebar({
  activeBusiness,
  onSelectBusiness,
  onOpenSettings,
  onLockApp,
  isLiveConnected,
  className,
}: AppSidebarProps) {
  return (
    <aside
      className={cn(
        "flex h-full w-60 flex-col border-r border-border bg-sidebar text-sidebar-foreground",
        className
      )}
    >
      {/* Brand */}
      <div className="flex items-center gap-2.5 px-4 py-4">
        <div className="flex size-8 items-center justify-center rounded-lg bg-sky-600 text-white shadow-xs">
          <TrendingUp className="size-4" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight">
            SPC Business
          </p>
          <p className="truncate text-[11px] text-muted-foreground">
            Income Hub
          </p>
        </div>
      </div>

      <Separator />

      {/* Business Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="mb-2 flex items-center justify-between px-2">
          <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            Businesses
          </span>
          <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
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
                  "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-all duration-150 active:scale-[0.98]",
                  isActive
                    ? "bg-sky-600/10 font-medium text-sky-700 ring-1 ring-sky-600/20 dark:bg-sky-500/15 dark:text-sky-300"
                    : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                )}
              >
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-md transition-colors",
                    isActive
                      ? "bg-sky-600 text-white"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  <Droplets className="size-3.5" />
                </span>
                <span className="flex-1 truncate">{biz.name}</span>
                <span
                  className={cn(
                    "size-2 shrink-0 rounded-full transition-colors",
                    isLiveConnected ? "bg-emerald-500" : "bg-amber-500"
                  )}
                  title={isLiveConnected ? "Live" : "Offline"}
                />
              </button>
            );
          })}
        </nav>

        <div className="mt-4 flex items-center gap-2 rounded-lg border border-dashed border-border px-2.5 py-2 text-xs text-muted-foreground">
          <PlusCircle className="size-3.5 shrink-0" />
          <span>More businesses soon</span>
        </div>
      </div>

      <Separator />

      {/* Footer Actions */}
      <div className="space-y-1.5 p-3">
        <InstallAppButton variant="sidebar" />

        <Button
          variant="outline"
          size="sm"
          className="h-8 w-full justify-start gap-2 text-xs"
          onClick={onOpenSettings}
        >
          <Settings className="size-3.5" />
          <span>Sync Settings</span>
        </Button>

        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-full justify-start gap-2 text-xs text-muted-foreground hover:text-destructive"
          onClick={onLockApp}
        >
          <LogOut className="size-3.5" />
          <span>Lock</span>
        </Button>
      </div>
    </aside>
  );
}
