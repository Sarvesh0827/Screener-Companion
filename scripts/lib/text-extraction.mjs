import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

export function decodeHtmlEntities(value) {
  return value
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number.parseInt(code, 10)));
}

export function stripHtmlToText(html) {
  return decodeHtmlEntities(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function looksLikePdf({ url = '', contentType = '', buffer }) {
  const header = buffer?.subarray(0, 5).toString('utf8') || '';
  return header === '%PDF-' ||
    contentType.toLowerCase().includes('application/pdf') ||
    url.toLowerCase().split('?')[0].endsWith('.pdf');
}

export function normalizeExtractedText(text) {
  return text
    .replace(/\r/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();
}

export function inferQuarterFromText(value) {
  const normalized = value.replace(/[_-]+/g, ' ');
  const spaced = normalized.match(/\bQ\s*([1-4])\s*(?:FY|F\.?Y\.?)\s*'?(\d{2,4})\b/i);
  if (spaced) return `Q${spaced[1]} FY${spaced[2].slice(-2)}`;

  const compact = normalized.match(/\bQ([1-4])FY\s*'?(\d{2,4})\b/i);
  if (compact) return `Q${compact[1]} FY${compact[2].slice(-2)}`;

  const quarterOnly = normalized.match(/\bQuarter\s*([1-4])\b/i);
  const year = normalized.match(/\b20(\d{2})\b/);
  if (quarterOnly && year) return `Q${quarterOnly[1]} FY${year[1]}`;

  return '';
}

export async function runCommand(command, args, input = '') {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });

    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
        return;
      }
      reject(new Error(`${command} exited ${code}: ${stderr || stdout}`));
    });

    if (input) child.stdin.write(input);
    child.stdin.end();
  });
}

export async function commandExists(command) {
  try {
    await runCommand(command, ['-v']);
    return true;
  } catch {
    return false;
  }
}

export async function extractPdfTextWithPdftotext(buffer, filename = 'transcript.pdf') {
  const safeFilename = filename.replace(/[^a-z0-9.-]+/gi, '-').slice(0, 120) || 'transcript.pdf';
  const pdfPath = join(tmpdir(), `screener-companion-${Date.now()}-${safeFilename}`);
  await writeFile(pdfPath, buffer);

  const { stdout } = await runCommand('pdftotext', ['-layout', pdfPath, '-']);
  return normalizeExtractedText(stdout);
}

export async function extractPdfTextWithPython(buffer, filename = 'transcript.pdf', pythonCommand = process.env.PDF_TEXT_PYTHON || 'python3') {
  const safeFilename = filename.replace(/[^a-z0-9.-]+/gi, '-').slice(0, 120) || 'transcript.pdf';
  const pdfPath = join(tmpdir(), `screener-companion-${Date.now()}-${safeFilename}`);
  await writeFile(pdfPath, buffer);

  const script = `
import sys
path = sys.argv[1]
text = ""
try:
    import pdfplumber
    with pdfplumber.open(path) as pdf:
        text = "\\n\\n".join((page.extract_text() or "") for page in pdf.pages)
except Exception:
    try:
        from pypdf import PdfReader
        reader = PdfReader(path)
        text = "\\n\\n".join((page.extract_text() or "") for page in reader.pages)
    except Exception as exc:
        raise SystemExit(str(exc))
sys.stdout.write(text)
`;

  const { stdout } = await runCommand(pythonCommand, ['-c', script, pdfPath]);
  return normalizeExtractedText(stdout);
}

export async function extractPdfText(buffer, filename = 'transcript.pdf') {
  if (await commandExists('pdftotext')) {
    return extractPdfTextWithPdftotext(buffer, filename);
  }

  return extractPdfTextWithPython(buffer, filename);
}
