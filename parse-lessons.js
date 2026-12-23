// Turns content/lessons.md into lesson data, so the Markdown file stays the only place to edit content.
const clean = (s) => s.replace(/\*\*/g, '').trim();
const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map(clean);

export function parseLessons(markdown) {
  const sections = [];
  let section = null;
  let group = null;
  let header = null;

  for (const line of markdown.split(/\r?\n/)) {
    const h2 = line.match(/^##\s+(\d+)\.\s+(.+)/);
    if (h2) {
      group = { title: '', phrases: [] };
      section = { id: Number(h2[1]), title: clean(h2[2]), groups: [group], days: [], notes: [] };
      sections.push(section);
      header = null;
      continue;
    }
    if (!section || !line.trim()) { header = null; continue; }

    if (line.startsWith('### ')) {
      group = { title: clean(line.slice(4)), phrases: [] };
      section.groups.push(group);
    } else if (line.startsWith('|')) {
      const row = cells(line);
      if (!header) { header = row; continue; }
      if (row.every((c) => /^:?-+:?$/.test(c))) continue;
      const col = (name) => row[header.indexOf(name)];
      if (header.includes('Ngày')) {
        section.days.push({ day: Number(col('Ngày')), text: col('Nội dung luyện tập') });
      } else if (header.includes('Cách đọc')) {
        group.phrases.push({ en: col('Cách đọc'), vi: col('Giá tiền') });
      } else {
        group.phrases.push({ en: col('Tiếng Anh'), vi: col('Tiếng Việt'), role: col('Vai trò') });
      }
    } else if (line.startsWith('- [')) {
      const item = line.match(/^- \[.\]\s+\*\*(.+?)\*\*\s+—\s+(.+)/);
      if (item) group.phrases.push({ en: clean(item[1]), vi: clean(item[2]) });
    } else {
      section.notes.push(clean(line));
    }
  }
  return sections;
}
