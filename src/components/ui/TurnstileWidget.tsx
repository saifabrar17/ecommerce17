"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Script from "next/script";
import { useTheme } from "@/components/theme/ThemeProvider";

const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

interface TurnstileRenderOptions {
  sitekey: string;
  theme?: "light" | "dark" | "auto";
  size?: "normal" | "compact" | "flexible";
  callback?: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: () => void;
  "timeout-callback"?: () => void;
}

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: TurnstileRenderOptions
  ) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export interface TurnstileWidgetProps {
  siteKey?: string;
  onVerify: (token: string) => void;
  onExpire?: () => void;
  onError?: () => void;
  resetKey?: number | string;
  className?: string;
  size?: "normal" | "compact" | "flexible";
}

export function TurnstileWidget({
  siteKey: siteKeyProp,
  onVerify,
  onExpire,
  onError,
  resetKey = 0,
  className = "",
  size = "flexible",
}: TurnstileWidgetProps) {
  const siteKey = (
    siteKeyProp ?? process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ""
  ).trim();

  const { resolvedTheme, hydrated } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const prevResetKeyRef = useRef<number | string>(resetKey);

  const onVerifyRef = useRef(onVerify);
  const onExpireRef = useRef(onExpire);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onVerifyRef.current = onVerify;
  }, [onVerify]);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  const [scriptReady, setScriptReady] = useState<boolean>(
    () => typeof window !== "undefined" && Boolean(window.turnstile)
  );

  const handleScriptReady = useCallback(() => {
    if (typeof window !== "undefined" && window.turnstile) {
      setScriptReady(true);
    }
  }, []);

  // Explicitly render the Turnstile widget whenever script, siteKey, or theme changes.
  useEffect(() => {
    if (!siteKey || !hydrated || !scriptReady) return;
    const container = containerRef.current;
    const api = window.turnstile;
    if (!container || !api) return;

    if (widgetIdRef.current) {
      try {
        api.remove(widgetIdRef.current);
      } catch {
        // Ignore cleanup errors if DOM node already detached
      }
      widgetIdRef.current = null;
      onExpireRef.current?.();
    }

    container.innerHTML = "";
    const widgetId = api.render(container, {
      sitekey: siteKey,
      theme: resolvedTheme,
      size,
      callback: (token: string) => {
        onVerifyRef.current(token);
      },
      "expired-callback": () => {
        onExpireRef.current?.();
      },
      "timeout-callback": () => {
        onExpireRef.current?.();
      },
      "error-callback": () => {
        onErrorRef.current?.();
      },
    });
    widgetIdRef.current = widgetId;

    return () => {
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore cleanup errors if DOM node already detached
        }
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, hydrated, scriptReady, resolvedTheme, size]);

  // Reset the single-use Turnstile widget whenever resetKey changes.
  useEffect(() => {
    if (prevResetKeyRef.current === resetKey) return;
    prevResetKeyRef.current = resetKey;

    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // Ignore reset errors if widget is mid-unmount
      }
    }
  }, [resetKey]);

  if (!siteKey) {
    return null;
  }

  return (
    <div className={`min-h-[65px] w-full ${className}`.trim()}>
      <Script
        src={TURNSTILE_SCRIPT_SRC}
        strategy="afterInteractive"
        onReady={handleScriptReady}
        onLoad={handleScriptReady}
        onError={() => onErrorRef.current?.()}
      />
      <div ref={containerRef} className="w-full" />
    </div>
  );
}
