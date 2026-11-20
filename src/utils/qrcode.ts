import QRCode from 'qrcode';

export interface QrSvgData {
  pathData: string;
  size: number;
  margin: number;
}

/**
 * Format Indian UPI payment deep-link URI
 * Follows NPCI UPI standard: upi://pay?pa=<vpa>&pn=<name>&cu=INR[&am=<amount>]
 */
export function buildUpiUri(vpa: string, payeeName?: string, amount?: string): string {
  const cleanVpa = (vpa || '').trim();
  if (!cleanVpa) return 'upi://pay?pa=bharatdesign@upi&pn=Bharat%20Design&cu=INR';

  const params = new URLSearchParams();
  params.set('pa', cleanVpa);
  if (payeeName && payeeName.trim()) {
    params.set('pn', payeeName.trim());
  }
  params.set('cu', 'INR');
  if (amount && Number(amount) > 0) {
    params.set('am', Number(amount).toFixed(2));
  }
  return `upi://pay?${params.toString()}`;
}

/**
 * Format WhatsApp Chat direct link
 */
export function buildWhatsAppUri(phone: string, message?: string): string {
  let clean = (phone || '').replace(/[^0-9]/g, '');
  if (clean.length === 10) {
    clean = `91${clean}`;
  }
  if (!clean) return 'https://wa.me/919876543210';
  const encodedMsg = message ? encodeURIComponent(message) : '';
  return `https://wa.me/${clean}${encodedMsg ? `?text=${encodedMsg}` : ''}`;
}

/**
 * Generate native SVG path data for a QR Code
 * Using error correction level 'Q' ensures high fault tolerance (25%) so
 * center icons (UPI, Rupee, WhatsApp) scan seamlessly on Google Pay, PhonePe, Paytm & camera.
 */
export function generateQrSvgPath(
  content: string,
  errorCorrectionLevel: 'M' | 'Q' | 'H' = 'Q'
): QrSvgData {
  try {
    const textToEncode = content && content.trim().length > 0 ? content.trim() : 'https://bharatdesign.in';
    const qr = QRCode.create(textToEncode, {
      errorCorrectionLevel,
    });

    const size = qr.modules.size;
    let path = '';

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (qr.modules.get(r, c)) {
          path += `M${c},${r}h1v1h-1z `;
        }
      }
    }

    return {
      pathData: path.trim(),
      size,
      margin: 1,
    };
  } catch (err) {
    console.error('Failed to generate QR code SVG path:', err);
    // Safe fallback minimal matrix
    return {
      pathData: 'M0,0h5v5h-5z M10,0h5v5h-5z M0,10h5v5h-5z',
      size: 21,
      margin: 1,
    };
  }
}
