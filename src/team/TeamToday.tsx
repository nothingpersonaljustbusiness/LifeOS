import { useEffect, useState } from 'react';
import Today from '../today/Today';
import { db, type Task, type Project } from './client';
export default function TeamToday({
  tasks,
  projects,
  userId,
  openTask,
  openProject,
  loading,
}: {
  tasks: Task[];
  projects: Project[];
  userId: string;
  openTask: (id: string) => void;
  openProject: (id: string) => void;
  loading: boolean;
}) {
  const [files, setFiles] = useState<
      { id: string; title: string; task_id: string; object_path: string }[]
    >([]),
    [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    async function fetchFiles() {
      const { data, error } = await db!
        .from('team_files')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);
      if (!alive) return;
      if (error) {
        setError('Не удалось загрузить материалы.');
        return;
      }
      setError('');
      setFiles(data || []);
    }
    void fetchFiles();
    return () => {
      alive = false;
    };
  }, [tasks]);
  return (
    <Today
      loading={loading}
      projects={projects}
      openProject={openProject}
      openTask={openTask}
      fileError={error}
      tasks={tasks.map((t) => ({
        id: t.id,
        projectId: t.project_id,
        title: t.title,
        due: t.due,
        done: t.status === 'done',
        doing: t.status === 'doing',
        mine: t.owner_id === userId || t.collaborators.includes(userId),
      }))}
      files={files
        .filter((f) => tasks.some((t) => t.id === f.task_id))
        .map((f) => ({
          id: f.id,
          title: f.title,
          projectId: tasks.find((t) => t.id === f.task_id)!.project_id,
          open: async () => {
            const { data, error } = await db!.storage
              .from('team-files')
              .download(f.object_path);
            if (error) throw error;
            const url = URL.createObjectURL(data),
              a = document.createElement('a');
            a.href = url;
            a.download = f.title;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          },
        }))}
    />
  );
}
