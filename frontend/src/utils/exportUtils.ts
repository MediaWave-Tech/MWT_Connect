import { api } from '../services/api';

export async function downloadAuthenticatedExport(
  endpoint: string,
  params: Record<string, string | number | undefined>,
  fallbackFilename: string
) {
  const response = await api.get(endpoint, {
    params,
    responseType: 'blob',
  });

  const contentDisposition = response.headers['content-disposition'] as string | undefined;
  let filename = fallbackFilename;
  if (contentDisposition) {
    const match = /filename="?([^";]+)"?/i.exec(contentDisposition);
    if (match?.[1]) {
      filename = match[1];
    }
  }

  const blob = new Blob([response.data]);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
