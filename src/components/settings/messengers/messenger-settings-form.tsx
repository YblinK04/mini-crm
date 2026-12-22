'use client';

import { useState } from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { ApiError } from './api';
import { apiErrorMessage } from './utils';
import { useMessengerSettings } from './useMessengerSettings';
import { StatusCard } from './StatusCard';
import { CredentialsCard } from './CredentialsCard';
import { WebhookCard } from './WebhookCard';

export function MessengerSettingsForm() {
  const {
    statusQuery,
    status,
    botToken,
    setBotToken,
    webhookSecret,
    setWebhookSecret,
    baseUrl,
    setBaseUrl,
    saveMutation,
    testMutation,
    webhookMutation,
    deleteWebhookMutation,
  } = useMessengerSettings();

  const [miniAppToken, setMiniAppToken] = useState('');
  const [isSettingUp, setIsSettingUp] = useState(false);

  const handleSetupMiniApp = async () => {
    setIsSettingUp(true);
    try {
      const res = await fetch('/api/settings/telegram/setup-mini-app', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: miniAppToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      
      toast.success(`Бот @${data.bot.username} успешно настроен как Mini App!`);
      setMiniAppToken('');
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Неизвестная ошибка при настройке Mini App';
      toast.error(message);
    } finally {
      setIsSettingUp(false);
    }
  };

  if (statusQuery.isLoading) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" />
        Загрузка...
      </div>
    );
  }

  if (statusQuery.isError || !status) {
    const err = statusQuery.error;
    const message =
      err instanceof ApiError && err.status === 401
        ? 'Сессия истекла. Обновите страницу и войдите снова.'
        : err instanceof ApiError && err.status === 403
          ? 'Недостаточно прав для управления настройками Telegram.'
          : apiErrorMessage(err);

    return (
      <Card>
        <CardContent className="pt-6 flex flex-col items-center gap-3 text-center">
          <AlertCircle className="w-8 h-8 text-destructive" />
          <p className="text-sm text-muted-foreground">{message}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => statusQuery.refetch()}
            disabled={statusQuery.isFetching}
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Повторить
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <StatusCard status={status} />

      <Tabs defaultValue="webhook" className="w-full">
        <TabsList className="grid w-full grid-cols-2 mb-6">
          <TabsTrigger value="webhook">Вебхуки (Full)</TabsTrigger>
          <TabsTrigger value="miniapp">Mini App (RF-friendly)</TabsTrigger>
        </TabsList>

        <TabsContent value="webhook" className="space-y-6">
          <CredentialsCard
            hasToken={status.hasTelegramToken}
            hasSecret={status.hasTelegramSecret}
            botToken={botToken}
            onBotTokenChange={setBotToken}
            webhookSecret={webhookSecret}
            onWebhookSecretChange={setWebhookSecret}
            onSave={() =>
              saveMutation.mutate({
                ...(botToken && { telegramBotToken: botToken }),
                ...(webhookSecret && { telegramWebhookSecret: webhookSecret }),
              })
            }
            isSaving={saveMutation.isPending}
            onTest={() => testMutation.mutate()}
            isTesting={testMutation.isPending}
          />

          <WebhookCard
            hasToken={status.hasTelegramToken}
            baseUrl={baseUrl}
            onBaseUrlChange={setBaseUrl}
            onSetWebhook={() => webhookMutation.mutate()}
            isSettingWebhook={webhookMutation.isPending}
            onDeleteWebhook={() => deleteWebhookMutation.mutate()}
            isDeletingWebhook={deleteWebhookMutation.isPending}
          />
        </TabsContent>

        <TabsContent value="miniapp" className="space-y-6">
          <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-sm p-4 rounded-xl">
            <p className="font-semibold mb-1">🚀 Идеально для российских серверов</p>
            <p className="text-xs leading-relaxed">
              Клиенты общаются с вами в Mini App прямо внутри Telegram. 
              Вам не нужны вебхуки, домены и SSL для Telegram. 
              Просто вставьте токен — CRM сама настроит кнопку «Открыть чат» и команды.
            </p>
          </div>

          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="mini-app-token">Токен бота от @BotFather</Label>
                <Input
                  id="mini-app-token"
                  placeholder="7123456789:AAHdqTcv..."
                  value={miniAppToken}
                  onChange={(e) => setMiniAppToken(e.target.value)}
                  disabled={isSettingUp}
                />
              </div>

              <Button 
                onClick={handleSetupMiniApp} 
                disabled={!miniAppToken.trim() || isSettingUp}
                className="w-full"
              >
                {isSettingUp ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Настройка...
                  </>
                ) : (
                  'Подключить Mini App'
                )}
              </Button>

              <p className="text-xs text-muted-foreground text-center">
                После подключения бот автоматически установит кнопку меню и команды /start, /help
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}