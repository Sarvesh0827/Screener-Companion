import { toPng } from 'html-to-image';

export async function exportChartToPNG(elementId: string, filename: string = 'screener-companion-chart.png') {
  const node = document.getElementById(elementId);
  if (!node) return;

  try {
    const dataUrl = await toPng(node, {
      backgroundColor: '#09090b',
      style: {
        borderRadius: '16px',
        padding: '20px',
      }
    });

    const link = document.createElement('a');
    link.download = filename;
    link.href = dataUrl;
    link.click();
  } catch (err) {
    console.error('Failed to export chart:', err);
  }
}

export function exportComparisonState(state: any): string {
  try {
    const jsonStr = JSON.stringify(state);
    return btoa(unescape(encodeURIComponent(jsonStr)));
  } catch (err) {
    console.error('Failed to encode comparison state:', err);
    return '';
  }
}

export function importComparisonState(encoded: string): any | null {
  try {
    const jsonStr = decodeURIComponent(escape(atob(encoded)));
    return JSON.parse(jsonStr);
  } catch (err) {
    console.error('Failed to decode comparison state:', err);
    return null;
  }
}
