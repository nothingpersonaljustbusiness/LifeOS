export interface Article {
  id: string;
  title: string;
  url: string;
  date: string;
  source: string;
}
export function parseFeed(xml: string, source: string): Article[] {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (
    doc.querySelector('parsererror') ||
    !['rss', 'feed', 'RDF'].includes(doc.documentElement.localName)
  )
    throw new Error('Источник вернул некорректный RSS/Atom.');
  return [...doc.querySelectorAll('item, entry')]
    .flatMap((item) => {
      const link =
        item.querySelector('link[rel="alternate"]') ||
        item.querySelector('link:not([rel])');
      const url = link?.getAttribute('href') || link?.textContent || '';
      try {
        if (!['https:', 'http:'].includes(new URL(url).protocol)) return [];
      } catch {
        return [];
      }
      return [
        {
          id: url,
          title: item.querySelector('title')?.textContent || 'Без заголовка',
          url,
          date:
            item.querySelector('pubDate, published, updated')?.textContent ||
            '',
          source,
        },
      ];
    })
    .slice(0, 50);
}
