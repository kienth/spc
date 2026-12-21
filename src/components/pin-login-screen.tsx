"use client";

import { useState } from "react";
import {
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Loader2,
  TrendingUp,
} from "lucide-react";
import { InstallAppButton } from "@/components/pwa-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  saveApiPin,
  saveAppsScriptUrl,
  testAppsScriptHealth,
} from "@/lib/apps-script-api";

interface PinLoginScreenProps {
  initialUrl: string;
  initialPin?: string;
  onAuthenticated: (url: string, pin: string) => void;
}

export function PinLoginScreen({
  initialUrl,
  initialPin = "",
  onAuthenticated,
}: PinLoginScreenProps) {
  const [pin, setPin] = useState(initialPin);
  const [url, setUrl] = useState(initialUrl);
  const [showPin, setShowPin] = useState(false);
  const [showUrlField, setShowUrlField] = useState(!initialUrl);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedUrl = url.trim();
    const trimmedPin = pin.trim();

    if (!trimmedUrl) {
      setShowUrlField(true);
      setError("Enter your Apps Script Web App URL.");
      return;
    }

    setLoading(true);
    try {
      const res = await testAppsScriptHealth(trimmedUrl, trimmedPin);
      if (res.ok) {
        saveAppsScriptUrl(trimmedUrl);
        saveApiPin(trimmedPin);
        onAuthenticated(trimmedUrl, trimmedPin);
        return;
      }
      setError(
        res.unauthorized
          ? "Incorrect PIN."
          : res.error || "Verification failed."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-xs space-y-5 animate-fade-in">
        <div className="flex flex-col items-center text-center">
          <div className="flex size-11 items-center justify-center rounded-2xl bg-sky-600 text-white shadow-sm">
            <TrendingUp className="size-5" />
          </div>
          <h1 className="mt-3 text-lg font-bold tracking-tight">
            SPC Business
          </h1>
        </div>

        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Member PIN</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                <Input
                  id="login-pin"
                  type={showPin ? "text" : "password"}
                  inputMode="numeric"
                  autoComplete="current-password"
                  autoFocus
                  required
                  placeholder="Enter PIN"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  className="pr-9 pl-8"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((v) => !v)}
                  aria-label={showPin ? "Hide PIN" : "Show PIN"}
                  className="absolute top-2 right-2 rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground"
                >
                  {showPin ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>

              {showUrlField ? (
                <div className="space-y-1.5 animate-fade-in">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="login-url" className="text-xs">
                      API URL
                    </Label>
                    {initialUrl && (
                      <button
                        type="button"
                        onClick={() => setShowUrlField(false)}
                        className="text-[11px] text-muted-foreground hover:text-foreground"
                      >
                        Hide
                      </button>
                    )}
                  </div>
                  <Input
                    id="login-url"
                    type="url"
                    placeholder="https://script.google.com/macros/s/.../exec"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    required
                  />
                </div>
              ) : (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowUrlField(true)}
                    className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    <Link2 className="size-3" />
                    API URL
                  </button>
                </div>
              )}

              {error && (
                <p className="rounded-md bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive animate-fade-in">
                  {error}
                </p>
              )}

              <Button
                type="submit"
                disabled={loading}
                className="w-full gap-2 bg-sky-600 text-white transition-transform hover:bg-sky-700 active:scale-[0.98]"
              >
                {loading && <Loader2 className="size-4 animate-spin" />}
                {loading ? "Checking..." : "Unlock"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <InstallAppButton variant="subtle" />
      </div>
    </div>
  );
}
