'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, RefreshCw, Shield, User, Eye } from 'lucide-react'; // ✅ Добавлен Eye
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface CreateUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Role = 'MANAGER' | 'ADMIN' | 'VIEWER';

function generatePassword(): string {
  const alphabet = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  for (const b of bytes) result += alphabet[b % alphabet.length];
  return result + '1';
}

export function CreateUserDialog({ open, onOpenChange }: CreateUserDialogProps) {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(() => generatePassword());
  const [role, setRole] = useState<Role>('MANAGER');

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(
          (err as { error?: string }).error || 'Не удалось создать пользователя',
        );
      }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      
      const successMessages: Record<Role, string> = {
        ADMIN: 'Администратор создан',
        MANAGER: 'Менеджер создан',
        VIEWER: 'Наблюдатель создан',
      };
      
      toast.success(successMessages[role], {
        description: `Пароль: ${password} — передайте сотруднику лично`,
        duration: 15000,
      });
      
      setName('');
      setEmail('');
      setPassword(generatePassword());
      setRole('MANAGER');
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const roleDescriptions: Record<Role, string> = {
    MANAGER: 'Видит сделки, контакты, задачи и чаты. Не имеет доступа к настройкам и пользователям.',
    ADMIN: 'Полный доступ как у вас, кроме управления пользователями и экспорта базы.',
    VIEWER: 'Может просматривать сделки, контакты и чаты, но не может создавать, редактировать или удалять данные. Идеально для стажёров и наблюдателей.',
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Добавить сотрудника</DialogTitle>
          <DialogDescription className="text-xs">
            Создайте аккаунт и выберите уровень доступа.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="user-name">Имя</Label>
            <Input
              id="user-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Иван Петров"
              disabled={mutation.isPending}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="user-email">Email (логин)</Label>
            <Input
              id="user-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ivan@company.ru"
              autoComplete="off"
              disabled={mutation.isPending}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="user-password">Пароль</Label>
            <div className="flex gap-2">
              <Input
                id="user-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                disabled={mutation.isPending}
                className="font-mono text-sm"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setPassword(generatePassword())}
                disabled={mutation.isPending}
                aria-label="Сгенерировать новый пароль"
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="user-role">Роль</Label>
            <Select
              value={role}
              onValueChange={(v) => setRole(v as Role)}
              disabled={mutation.isPending}
            >
              <SelectTrigger id="user-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="MANAGER">
                  <span className="flex items-center gap-2">
                    <User className="h-3.5 w-3.5" />
                    Менеджер
                  </span>
                </SelectItem>
                <SelectItem value="ADMIN">
                  <span className="flex items-center gap-2">
                    <Shield className="h-3.5 w-3.5" />
                    Администратор
                  </span>
                </SelectItem>
                <SelectItem value="VIEWER">
                  <span className="flex items-center gap-2">
                    <Eye className="h-3.5 w-3.5" />
                    Наблюдатель (только просмотр)
                  </span>
                </SelectItem>
              </SelectContent>
            </Select>
            <p className="text-[11px] text-muted-foreground">
              {roleDescriptions[role]}
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={mutation.isPending}
          >
            Отмена
          </Button>
          <Button
            onClick={() => mutation.mutate()}
            disabled={
              mutation.isPending ||
              !name.trim() ||
              !email.trim() ||
              password.length < 8
            }
          >
            {mutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Создание...
              </>
            ) : (
              'Создать'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}