'use client';

import { useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation'; 
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { toast } from 'sonner';
import { Upload, X, Loader2, Building2 } from 'lucide-react';

interface BrandingCardProps {
  initialCompanyName?: string | null;
  initialCompanyLogo?: string | null;
}

export function BrandingCard({
  initialCompanyName,
  initialCompanyLogo,
}: BrandingCardProps) {
  const router = useRouter(); 
  const [companyName, setCompanyName] = useState(initialCompanyName || '');
  const [companyLogo, setCompanyLogo] = useState(initialCompanyLogo || '');
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveName = useCallback(async () => {
    setIsSaving(true);
    try {
      const res = await fetch('/api/settings/branding', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyName: companyName.trim() || null }),
      });

      if (!res.ok) throw new Error('Ошибка сохранения');

      toast.success('Название компании сохранено');
      router.refresh(); 
    } catch (error) {
      toast.error('Не удалось сохранить название');
    } finally {
      setIsSaving(false);
    }
  }, [companyName, router]); 

  const handleUploadLogo = useCallback(
    async (file: File) => {
      setIsUploading(true);
      try {
        const formData = new FormData();
        formData.append('logo', file);

        const res = await fetch('/api/settings/logo', {
          method: 'POST',
          body: formData,
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Ошибка загрузки');
        }

        const data = await res.json();
        setCompanyLogo(data.logoUrl);
        toast.success('Логотип загружен');
        router.refresh();
      } catch (error) {
        const msg =
          error instanceof Error ? error.message : 'Не удалось загрузить логотип';
        toast.error(msg);
      } finally {
        setIsUploading(false);
      }
    },
    [router], 
  );

  const handleDeleteLogo = useCallback(async () => {
    try {
      const res = await fetch('/api/settings/logo', {
        method: 'DELETE',
      });

      if (!res.ok) throw new Error('Ошибка удаления');

      setCompanyLogo('');
      toast.success('Логотип удалён');
      router.refresh(); 
    } catch (error) {
      toast.error('Не удалось удалить логотип');
    }
  }, [router]); 

  const onFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        handleUploadLogo(file);
        e.target.value = '';
      }
    },
    [handleUploadLogo],
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm">
          <Building2 className="h-4 w-4" />
          Брендирование
        </CardTitle>
        <CardDescription className="text-xs">
          Настройте название и логотип компании для публичных страниц
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="companyName" className="text-xs">
            Название компании
          </Label>
          <div className="flex gap-2">
            <Input
              id="companyName"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="ООО «Ромашка»"
              className="h-9"
              maxLength={100}
            />
            <Button
              onClick={handleSaveName}
              disabled={isSaving}
              size="sm"
              className="h-9"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                'Сохранить'
              )}
            </Button>
          </div>
          <p className="text-[10px] text-muted-foreground">
            Будет отображаться в форме заявок и шапке чата
          </p>
        </div>

        <div className="space-y-2">
          <Label className="text-xs">Логотип компании</Label>
          <div className="flex items-center gap-3">
            {companyLogo ? (
              <div className="relative group">
                <img
                  src={companyLogo}
                  alt="Логотип"
                  className="h-16 w-16 object-contain rounded-lg border bg-background"
                />
                <button
                  onClick={handleDeleteLogo}
                  className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-destructive text-destructive-foreground opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                  title="Удалить логотип"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <div className="h-16 w-16 rounded-lg border-2 border-dashed border-muted-foreground/25 flex items-center justify-center">
                <Upload className="h-6 w-6 text-muted-foreground/40" />
              </div>
            )}

            <div className="flex-1">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={onFileChange}
                className="hidden"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="h-8 text-xs"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin mr-1" />
                    Загрузка...
                  </>
                ) : (
                  <>
                    <Upload className="h-3 w-3 mr-1" />
                    Загрузить логотип
                  </>
                )}
              </Button>
              <p className="text-[10px] text-muted-foreground mt-1">
                PNG, JPG или SVG. Максимум 2MB.
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}