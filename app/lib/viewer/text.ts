export const formatText = (text: string) => text.replace(/\n/g, '<br/>');

export const stripHtml = (html: string): string =>
  html.replace(/<[^>]*>/g, '').trim();
