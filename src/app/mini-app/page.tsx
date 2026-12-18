'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import Script from 'next/script';
import { PublicChat } from '@/components/chat/public/PublicChat';
import { Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

declare global {
  interface Window {
    Telegram?: {
      WebApp: {
        initData: string;
        initDataUnsafe: {
          user?: {
            id: number;
            first_name: string;
            last_name?: string;
            username?: string;
          };
          query_id?: string;
        };
        ready: () => void;
        expand: () => void;
        setHeaderColor: (color: string) => void;
        setBackgroundColor: (color: string) => void;
        MainButton?: {
          setText: (text: string) => void;
          show: () => void;
          hide: () => void;
          onClick: (cb: () => void) => void;
        };
      };
    };
  }
}

const TOKEN_CACHE_KEY = 'mini_app_token';
const TOKEN_CACHE_TTL = 5 * 60 * 1000;
const AUTH_TIMEOUT_MS = 20_000;
const TELEGRAM_WAIT_TIMEOUT_MS = 15_000;

interface CachedToken {
  token: string;
  expiresAt: number;
}

function getCachedToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(TOKEN_CACHE_KEY);
    if (!raw) return null;
    const cached: CachedToken = JSON.parse(raw);
    if (Date.now() > cached.expiresAt) {
      sessionStorage.removeItem(TOKEN_CACHE_KEY);
      return null;
    }
    return cached.token;
  } catch {
    return null;
  }
}

function setCachedToken(token: string): void {
  if (typeof window === 'undefined') return;
  try {
    const cached: CachedToken = {
      token,
      expiresAt: Date.now() + TOKEN_CACHE_TTL,
    };
    sessionStorage.setItem(TOKEN_CACHE_KEY, JSON.stringify(cached));
  } catch {
  }
}

export default function MiniAppPage() {
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [retryCount, setRetryCount] = useState(0);
  
  const waitForTelegramTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const authTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (waitForTelegramTimeoutRef.current) {
        clearTimeout(waitForTelegramTimeoutRef.current);
      }
      if (authTimeoutRef.current) {
        clearTimeout(authTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const cached = getCachedToken();
    if (cached) {
      setToken(cached);
      setIsLoading(false);
    }
  }, []);

  const authenticate = useCallback(async () => {
    if (typeof window === 'undefined' || !window.Telegram?.WebApp) {
      setError('Пожалуйста, откройте это приложение через Telegram-бота.');
      setIsLoading(false);
      return;
    }

    const tg = window.Telegram.WebApp;

    tg.ready();
    tg.expand();

    try {
      tg.setHeaderColor('secondary_bg_color');
      tg.setBackgroundColor('secondary_bg_color');
    } catch {
    }

    const user = tg.initDataUnsafe?.user;

    if (!user) {
      setError('Не удалось получить данные пользователя Telegram.');
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), AUTH_TIMEOUT_MS);
    authTimeoutRef.current = timeoutId; 

    try {
      const res = await fetch('/api/public/telegram-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          initData: tg.initData,
          userData: {
            telegramId: String(user.id),
            firstName: user.first_name,
            lastName: user.last_name,
            username: user.username,
          },
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      authTimeoutRef.current = null;

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Ошибка авторизации');
      }

      const data = await res.json();

      setCachedToken(data.token);
      setToken(data.token);
      setIsLoading(false);
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      authTimeoutRef.current = null;

      const message =
        err instanceof Error
          ? err.name === 'AbortError'
            ? 'Превышено время ожидания. Проверьте подключение.'
            : err.message
          : 'Произошла ошибка при подключении к чату.';

      console.error('[MINI_APP_AUTH_ERROR]', err);
      setError(message);
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) return; 

    let cancelled = false;

    const waitForTelegram = () => {
      if (cancelled) return;

      if (window.Telegram?.WebApp) {
        authenticate();
      } else {
        waitForTelegramTimeoutRef.current = setTimeout(waitForTelegram, 100);
      }
    };

    const telegramTimeout = setTimeout(() => {
      if (!window.Telegram?.WebApp) {
        cancelled = true;
        setError('Не удалось загрузить Telegram WebApp. Проверьте подключение к интернету.');
        setIsLoading(false);
      }
    }, TELEGRAM_WAIT_TIMEOUT_MS);

    waitForTelegram();

    return () => {
      cancelled = true;
      clearTimeout(telegramTimeout);
      if (waitForTelegramTimeoutRef.current) {
        clearTimeout(waitForTelegramTimeoutRef.current);
      }
    };
  }, [authenticate, token, retryCount]);

  const handleRetry = () => {
    setError(null);
    setIsLoading(true);
    setToken(null); 
    setRetryCount((prev) => prev + 1);
  };

  return (
    <div className="h-[100dvh] w-full bg-background overflow-hidden flex flex-col">
      <Script
        src="https://telegram.org/js/telegram-web-app.js"
        strategy="afterInteractive"
      />

      {isLoading ? (
        <div className="flex h-full flex-1 items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-xs text-muted-foreground">Загрузка...</p>
          </div>
        </div>
      ) : error ? (
        <div className="flex h-full flex-1 flex-col items-center justify-center p-6 text-center">
          <AlertCircle className="h-10 w-10 mb-4 text-destructive/70" />
          <p className="font-medium text-foreground mb-1">Что-то пошло не так</p>
          <p className="text-sm text-muted-foreground mb-4 max-w-xs">
            {error}
          </p>
          <Button onClick={handleRetry} variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Повторить
          </Button>
        </div>
      ) : token ? (
        <PublicChat token={token} />
      ) : null}
    </div>
  );
}