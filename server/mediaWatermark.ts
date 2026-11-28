import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import sharp from 'sharp';

const execFileAsync = promisify(execFile);

let cachedFfmpegPath: string | null | undefined;

async function resolveFfmpegBinary(): Promise<string | null> {
  if (cachedFfmpegPath !== undefined) return cachedFfmpegPath;
  const candidates = ['/usr/bin/ffmpeg', '/usr/local/bin/ffmpeg', 'ffmpeg'];
  for (const bin of candidates) {
    try {
      await execFileAsync(bin, ['-version'], { timeout: 3000 });
      cachedFfmpegPath = bin;
      return bin;
    } catch {
      // Try next binary path
    }
  }
  cachedFfmpegPath = null;
  return null;
}

export async function probeMediaWatermarkCapabilities(): Promise<{
  sharpReady: boolean;
  ffmpegReady: boolean;
}> {
  const ffmpegBin = await resolveFfmpegBinary();
  return {
    sharpReady: typeof sharp === 'function',
    ffmpegReady: Boolean(ffmpegBin),
  };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Applies a server-side Sharp composite watermark onto PNG, JPEG, or WebP images.
 * Embeds a clean translucent corner pill badge + subtle diagonal protection text.
 */
export async function applySharpImageWatermark(
  inputBuffer: Buffer,
  options?: {
    watermarkText?: string;
    format?: 'png' | 'jpeg' | 'webp';
    subtleOnly?: boolean;
  }
): Promise<{
  buffer: Buffer;
  mimeType: string;
  width: number;
  height: number;
  engine: 'sharp';
}> {
  const image = sharp(inputBuffer, { failOn: 'error' }).rotate();
  const meta = await image.metadata();
  const width = Math.max(256, Math.min(meta.width || 1024, 4096));
  const height = Math.max(256, Math.min(meta.height || 1024, 4096));

  const label = escapeXml((options?.watermarkText || 'MPR Studio').slice(0, 42));
  const subtleOnly = Boolean(options?.subtleOnly);

  const badgeW = Math.min(Math.round(width * 0.34), 310);
  const badgeH = Math.max(26, Math.min(Math.round(height * 0.055), 42));
  const fontSize = Math.max(11, Math.round(badgeH * 0.46));
  const diagFontSize = Math.max(18, Math.round(Math.min(width, height) * 0.045));

  const svgOverlay = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      ${
        subtleOnly
          ? ''
          : `<g transform="translate(${Math.round(width / 2)}, ${Math.round(
              height / 2
            )}) rotate(-24)" opacity="0.20">
              <text x="0" y="0" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="${diagFontSize}" fill="#FFFFFF" stroke="#000000" stroke-width="1.5" letter-spacing="3">${label}</text>
            </g>`
      }
      <g transform="translate(${Math.max(8, width - badgeW - 14)}, ${Math.max(
        8,
        height - badgeH - 14
      )})">
        <rect x="0" y="0" width="${badgeW}" height="${badgeH}" rx="${Math.round(
          badgeH / 2
        )}" fill="#020617" fill-opacity="${subtleOnly ? '0.52' : '0.78'}" stroke="#F59E0B" stroke-opacity="0.7" stroke-width="1.2" />
        <circle cx="${Math.round(badgeH * 0.5)}" cy="${Math.round(
          badgeH / 2
        )}" r="${Math.max(4, Math.round(badgeH * 0.16))}" fill="#F59E0B" />
        <text x="${Math.round(badgeH * 0.88)}" y="${Math.round(
          badgeH * 0.66
        )}" font-family="sans-serif" font-weight="700" font-size="${fontSize}" fill="#F8FAFC" letter-spacing="0.6">${label}</text>
      </g>
    </svg>
  `.trim();

  const svgBuf = Buffer.from(svgOverlay, 'utf-8');
  const targetFormat =
    options?.format ||
    (meta.format === 'jpeg' ? 'jpeg' : meta.format === 'webp' ? 'webp' : 'png');

  let pipeline = image.composite([{ input: svgBuf, top: 0, left: 0 }]);

  if (targetFormat === 'jpeg') {
    pipeline = pipeline.jpeg({ quality: 92, mozjpeg: true });
  } else if (targetFormat === 'webp') {
    pipeline = pipeline.webp({ quality: 90 });
  } else {
    pipeline = pipeline.png({ compressionLevel: 8 });
  }

  const outBuffer = await pipeline.toBuffer();
  return {
    buffer: outBuffer,
    mimeType:
      targetFormat === 'jpeg'
        ? 'image/jpeg'
        : targetFormat === 'webp'
        ? 'image/webp'
        : 'image/png',
    width,
    height,
    engine: 'sharp',
  };
}

/**
 * Applies a server-side FFmpeg audio watermark + metadata protection onto WAV/MP3 buffers.
 * Uses strict temp-file confinement in os.tmpdir() and execFile without shell invocation.
 */
export async function applyFfmpegAudioWatermark(
  inputBuffer: Buffer,
  options?: {
    inputFormat?: 'wav' | 'mp3';
    audibleChime?: boolean;
    creatorLabel?: string;
  }
): Promise<{
  buffer: Buffer;
  mimeType: string;
  watermarked: boolean;
  engine: 'ffmpeg' | 'passthrough';
}> {
  const ffmpegBin = await resolveFfmpegBinary();
  const inExt = options?.inputFormat === 'mp3' ? 'mp3' : 'wav';
  const defaultMime = inExt === 'mp3' ? 'audio/mpeg' : 'audio/wav';

  if (!ffmpegBin || inputBuffer.length < 128) {
    return {
      buffer: inputBuffer,
      mimeType: defaultMime,
      watermarked: false,
      engine: 'passthrough',
    };
  }

  const tmpDir = path.resolve(os.tmpdir());
  const uidSlug = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const inFile = path.resolve(tmpDir, `mpr_in_${uidSlug}.${inExt}`);
  const outFile = path.resolve(tmpDir, `mpr_wm_${uidSlug}.wav`);

  if (
    !inFile.startsWith(tmpDir + path.sep) ||
    !outFile.startsWith(tmpDir + path.sep)
  ) {
    throw new Error('Invalid temporary media path.');
  }

  const safeCreator = (options?.creatorLabel || 'MPR Studio')
    .replace(/[^a-zA-Z0-9 ._-]/g, '')
    .slice(0, 64) || 'MPR Studio';

  try {
    await fs.writeFile(inFile, inputBuffer);

    const args: string[] = ['-y', '-hide_banner', '-loglevel', 'error', '-i', inFile];

    if (options?.audibleChime !== false) {
      // Mix a very gentle 180ms dual-tone studio watermark chime at -24dB at the start
      args.push(
        '-f',
        'lavfi',
        '-t',
        '0.22',
        '-i',
        'sine=frequency=1180:sample_rate=24000',
        '-filter_complex',
        '[1:a]volume=0.055,afade=t=in:st=0:d=0.03,afade=t=out:st=0.12:d=0.10[wm];[0:a][wm]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[outa]',
        '-map',
        '[outa]'
      );
    }

    args.push(
      '-metadata',
      `title=MPR Studio Protected Audio`,
      '-metadata',
      `artist=${safeCreator}`,
      '-metadata',
      'comment=Protected by MPR Studio FFmpeg Audio Shield',
      '-ar',
      '24000',
      '-ac',
      '1',
      '-c:a',
      'pcm_s16le',
      outFile
    );

    await execFileAsync(ffmpegBin, args, { timeout: 15000 });
    const outBuffer = await fs.readFile(outFile);
    if (!outBuffer || outBuffer.length < 128) {
      return {
        buffer: inputBuffer,
        mimeType: defaultMime,
        watermarked: false,
        engine: 'passthrough',
      };
    }

    return {
      buffer: outBuffer,
      mimeType: 'audio/wav',
      watermarked: true,
      engine: 'ffmpeg',
    };
  } catch {
    return {
      buffer: inputBuffer,
      mimeType: defaultMime,
      watermarked: false,
      engine: 'passthrough',
    };
  } finally {
    await Promise.allSettled([
      fs.unlink(inFile).catch(() => undefined),
      fs.unlink(outFile).catch(() => undefined),
    ]);
  }
}
