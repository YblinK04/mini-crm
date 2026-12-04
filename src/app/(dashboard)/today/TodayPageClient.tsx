'use client';

import { useCallback, useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TodayView } from '@/components/tasks/TodayView';
import { CalendarView } from '@/components/tasks/CalendarView';
import { EditTaskDialog } from '@/components/tasks/EditTaskDialog';
import { CalendarDays, ListTodo } from 'lucide-react';
import type { TaskJSON } from '@/components/tasks/api';

export function TodayPageClient() {
  const [editingTask, setEditingTask] = useState<TaskJSON | null>(null);

  const handleEditTask = useCallback((task: TaskJSON) => {
    setEditingTask(task);
  }, []);

  const handleOpenChange = useCallback((open: boolean) => {
    if (!open) setEditingTask(null);
  }, []);

  return (
    <div className="container max-w-4xl py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Планер</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Управляйте задачами и планируйте свой график.
        </p>
      </div>

      <Tabs defaultValue="list" className="w-full">
        <TabsList className="grid w-full max-w-[400px] grid-cols-2 mb-6">
          <TabsTrigger value="list" className="gap-2">
            <ListTodo className="h-4 w-4" aria-hidden="true" /> Текущие задачи
          </TabsTrigger>
          <TabsTrigger value="calendar" className="gap-2">
            <CalendarDays className="h-4 w-4" aria-hidden="true" /> Календарь
          </TabsTrigger>
        </TabsList>

        <TabsContent
          value="list"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          <TodayView onEditTask={handleEditTask} />
        </TabsContent>

        <TabsContent
          value="calendar"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          <CalendarView onEditTask={handleEditTask} />
        </TabsContent>
      </Tabs>

      <EditTaskDialog
        task={editingTask}
        open={editingTask !== null}
        onOpenChange={handleOpenChange}
      />
    </div>
  );
}