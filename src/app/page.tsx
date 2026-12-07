import Link from 'next/link';
import {
  CheckCircle2,
  ArrowRight,
  BookOpen,
  MessageSquare,
  Settings,
  Users,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const metadata = { title: 'RealCRM - Добро пожаловать' };

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" aria-hidden="true" />
            <span className="font-bold text-lg tracking-tight">RealCRM</span>
          </div>
          <Button asChild size="sm">
            <Link href="/login">Войти</Link>
          </Button>
        </div>
      </header>

      <main className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12 flex-1">
        
        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs px-3 py-1.5 rounded-full font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            Система установлена и готова к работе
          </div>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight bg-gradient-to-br from-foreground to-foreground/70 bg-clip-text text-transparent">
            Добро пожаловать в RealCRM
          </h1>
          <p className="text-lg text-muted-foreground max-w-xl mx-auto leading-relaxed">
            Войдите в систему, чтобы начать управлять клиентами, сделками и коммуникациями.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Button asChild size="lg" className="h-11 px-6">
              <Link href="/login" className="flex items-center gap-2">
                Войти в систему
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-11 px-6">
              <Link href="/install" className="flex items-center gap-2">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Инструкция по установке
              </Link>
            </Button>
          </div>
        </div>

        <Card className="border-muted/60 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Zap className="h-5 w-5 text-amber-500" />
              Быстрый старт
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-5 text-sm">
              {[
                {
                  step: '1',
                  title: 'Войдите как администратор',
                  desc: (
                    <>
                      Используйте <Code>MASTER_ADMIN_EMAIL</Code> и <Code>MASTER_ADMIN_PASSWORD</Code> из файла <Code>.env</Code>. При первом входе аккаунт владельца создастся автоматически.
                    </>
                  ),
                },
                {
                  step: '2',
                  title: 'Настройте Telegram-бота',
                  desc: (
                    <>
                      Перейдите в Настройки → Мессенджеры и вставьте токен, полученный от <Code>@BotFather</Code>.
                    </>
                  ),
                },
                {
                  step: '3',
                  title: 'Настройте SMTP для почты',
                  desc: (
                    <>
                      Настройки → Email. Для Yandex или Mail.ru обязательно создайте «пароль приложения» в настройках аккаунта почты, обычный пароль не подойдет.
                    </>
                  ),
                },
                {
                  step: '4',
                  title: 'Создайте карточки менеджеров',
                  desc: (
                    <>
                      Настройки → Пользователи → добавьте сотрудников вашей компании и назначьте им роль «Менеджер».
                    </>
                  ),
                },
              ].map((item) => (
                <li key={item.step} className="flex gap-4">
                  <span className="shrink-0 w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold shadow-sm">
                    {item.step}
                  </span>
                  <div className="pt-0.5">
                    <p className="font-semibold text-foreground">{item.title}</p>
                    <p className="text-muted-foreground text-xs mt-1 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <div>
          <h2 className="text-xl font-bold tracking-tight mb-6 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-muted-foreground" />
            Частые вопросы
          </h2>
          <div className="grid md:grid-cols-2 gap-4">
            {[
              {
                icon: MessageSquare,
                q: 'Как подключить Telegram?',
                a: 'Настройки → Мессенджеры → вставьте токен от @BotFather. Webhook установится автоматически.',
              },
              {
                icon: Settings,
                q: 'Почему не приходят email?',
                a: 'Проверьте Настройки → Email. Для Yandex/Mail.ru нужен специальный «пароль приложения», а не основной пароль от почты.',
              },
              {
                icon: Users,
                q: 'Как ограничить доступ менеджерам?',
                a: 'Менеджеры по умолчанию видят только сделки, контакты, задачи и чаты. Настройки и экспорт доступны только владельцу.',
              },
              {
                icon: Zap,
                q: 'Клиент не может открыть веб-чат',
                a: 'Проверьте переменную PUBLIC_URL в .env — она должна содержать реальный домен (https://...), а не localhost.',
              },
            ].map((item, i) => {
              const Icon = item.icon;
              return (
                <div
                  key={i}
                  className="group flex gap-4 p-4 rounded-xl border bg-card/50 hover:bg-card hover:border-primary/20 transition-all duration-200"
                >
                  <div className="shrink-0 h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-foreground">{item.q}</p>
                    <p className="text-muted-foreground text-xs mt-1.5 leading-relaxed">
                      {item.a}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="text-center text-xs text-muted-foreground pt-8 border-t border-border/50 mt-8">
          RealCRM v0.1.0 · Если что-то не работает —{' '}
          <Link href="/install" className="underline underline-offset-4 hover:text-foreground transition-colors">
            инструкция по устранению
          </Link>{' '}
          или напишите в поддержку.
        </div>
      </main>
    </div>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return (
    <code className="bg-muted/80 border border-border px-1.5 py-0.5 rounded text-[11px] font-mono break-all text-foreground/80">
      {children}
    </code>
  );
}