'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';
import { PublicChat } from '@/components/chat/public/PublicChat';
import { Loader2, AlertCircle } from 'lucide-react';

declare global {
  interface Window {
    Telegram?: {
      WebApp: {
        initData: string; 
        initDataUnsafe: {
          user?: { id: number; first_name: string; last_name?: string; username?: string };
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

export default function MiniAppPage() {
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.Telegram?.WebApp) {
      setError('Пожалуйста, откройте это приложение через Telegram-бота.');
      setIsLoading(false);
      return;
    }

    const tg = window.Telegram.WebApp;
    
    tg.ready();
    tg.expand();

    tg.setHeaderColor('secondary_bg_color');
    tg.setBackgroundColor('secondary_bg_color');

    const user = tg.initDataUnsafe?.user;

    if (!user) {
      setError('Не удалось получить данные пользователя Telegram.');
      setIsLoading(false);
      return;
    }

    fetch('/api/public/telegram-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        initData: tg.initData, 
        userData: {
          telegramId: String(user.id),
          firstName: user.first_name,
          lastName: user.last_name,
          username: user.username,
        }
      }),
    })
      .then(async (res) => {
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || 'Ошибка авторизации');
        }
        return res.json();
      })
      .then((data) => {
        setToken(data.token);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error('[MINI_APP_AUTH_ERROR]', err);
        setError(err.message || 'Произошла ошибка при подключении к чату.');
        setIsLoading(false);
      });
  }, []);

  return (
    <div className="h-[100dvh] w-full bg-background overflow-hidden flex flex-col">
      <Script 
        src="https://telegram.org/js/telegram-web-app.js" 
        strategy="beforeInteractive" 
      />
      
      {isLoading ? (
        <div className="flex h-full flex-1 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : error ? (
        <div className="flex h-full flex-1 flex-col items-center justify-center p-6 text-center text-muted-foreground">
          <AlertCircle className="h-10 w-10 mb-4 text-destructive/70" />
          <p className="font-medium text-foreground mb-1">Что-то пошло не так</p>
          <p className="text-sm">{error}</p>
        </div>
      ) : token ? (
        <PublicChat token={token} />
      ) : null}
    </div>
  );
}