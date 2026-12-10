import { dateKey } from './model';
import type { Post } from './business';
export interface RemotePost {
  key: string;
  channel: string;
  text: string;
  date: string;
  url: string;
  fileId?: string;
}
export function mergeTelegram(
  existing: Post[],
  incoming: RemotePost[],
): Post[] {
  const result = [...existing];
  for (const p of incoming) {
    const index = result.findIndex((x) => x.telegramKey === p.key);
    const previous = result[index];
    const imported: Post = {
      id: previous?.id || 'tg:' + p.key,
      title: p.text.split('\n')[0].slice(0, 160),
      text: p.text,
      url: p.url,
      platform: 'Telegram · ' + p.channel,
      date: dateKey(new Date(p.date)),
      articleIds: previous?.articleIds || [],
      taskId: previous?.taskId,
      image: previous?.image,
      status: 'Опубликован',
      telegramKey: p.key,
      telegramFileId: p.fileId,
    };
    if (index >= 0) result[index] = imported;
    else result.push(imported);
  }
  return result;
}
