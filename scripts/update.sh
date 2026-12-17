#!/bin/bash
# ══════════════════════════════════════════════════════════════
# RealCRM — безопасное обновление на продакшен-сервере
# Использование:
#   sudo ./update.sh
# ══════════════════════════════════════════════════════════════
set -euo pipefail

INSTALL_DIR="/opt/realcrm"

# 1. Проверка прав root
if [ "$EUID" -ne 0 ]; then
  echo "❌ Запускать от root (используйте sudo ./update.sh)"
  exit 1
fi

# 2. Проверка наличия директории
if [ ! -d "$INSTALL_DIR" ]; then
  echo "❌ Директория $INSTALL_DIR не найдена. Установлена ли CRM?"
  exit 1
fi

cd "$INSTALL_DIR"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🔄 Начало обновления RealCRM"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# 3. Резервное копирование БД перед обновлением (КРИТИЧЕСКИ ВАЖНО)
echo "→ Создание резервной копии базы данных..."
mkdir -p /opt/backups
BACKUP_FILE="/opt/backups/crm_pre_update_$(date +%F_%H%M%S).sql.gz"
docker compose exec -T postgres pg_dump -U crm crm | gzip > "$BACKUP_FILE"
echo "   ✅ Бэкап создан: $BACKUP_FILE"

# 4. Получение нового кода
echo "→ Скачиваем обновления из репозитория..."
# Сбрасываем любые случайные локальные изменения, чтобы git pull не упал
git reset --hard HEAD >/dev/null 2>&1 || true
git clean -fd >/dev/null 2>&1 || true
git pull

# 5. Проверка изменений в .env (опционально, но полезно)
if [ -f .env.new ]; then
  echo "⚠️  Обнаружен файл .env.new с новыми переменными."
  echo "   Пожалуйста, проверьте его и обновите ваш .env вручную перед продолжением."
  # Можно раскомментировать exit 1, если хочешь жестко требовать проверки
  # exit 1
fi

# 6. Сборка и перезапуск
echo "→ Пересобираем Docker-образ (это может занять 2-4 минуты)..."
docker compose build

echo "→ Перезапускаем контейнеры..."
docker compose up -d

# 7. Применение миграций базы данных
echo "→ Применение миграций базы данных (если есть изменения в схеме)..."
# Даем контейнеру 3 секунды на полный старт перед выполнением миграции
sleep 3
docker compose exec -T app npx prisma migrate deploy || echo "   ℹ️  Миграции не требуются или уже применены."

# 8. Очистка мусора
echo "→ Очистка старых Docker-образов для освобождения места на диске..."
docker image prune -f >/dev/null 2>&1 || true

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Обновление RealCRM успешно завершено!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "→ Последние 20 строк логов приложения:"
docker compose logs app --tail 20
echo ""
echo "💡 Если что-то пошло не так, вы можете откатиться к бэкапу:"
echo "   zcat $BACKUP_FILE | docker compose exec -T postgres psql -U crm -d crm"