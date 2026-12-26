import QRCode from "qrcode";

const qrCache = new Map<string, string>();

export async function generateQrDataUrl(
  text: string,
  size = 320,
  colorDark = "#26382c",
  colorLight = "#FFFFFF"
): Promise<string> {
  const key = `${text}|${size}|${colorDark}|${colorLight}`;
  const cached = qrCache.get(key);
  if (cached) return cached;

  const url = await QRCode.toDataURL(text, {
    width: size,
    margin: 4,
    errorCorrectionLevel: "M",
    color: {
      dark: colorDark,
      light: colorLight,
    },
  });

  if (qrCache.size > 400) {
    qrCache.clear();
  }
  qrCache.set(key, url);
  return url;
}

export async function downloadBoxQrPng(options: {
  qrCode: string;
  payload: string;
  boxName: string;
  locationLabel: string;
  appName: string;
}): Promise<void> {
  const { qrCode, payload, boxName, locationLabel, appName } = options;
  const width = 640;
  const height = 780;

  const qrUrl = await generateQrDataUrl(payload, 440, "#26382c", "#FFFFFF");
  const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to render QR code"));
    img.src = qrUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Card background
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);

  // Subtle warm border
  ctx.strokeStyle = "#E5E0D5";
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, width - 36, height - 36);

  // Header sage bar accent
  ctx.fillStyle = "#2e5c45";
  ctx.fillRect(18, 18, width - 36, 10);

  // Box code
  ctx.fillStyle = "#2e5c45";
  ctx.font = '700 42px "Spline Sans Mono Variable", ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = "center";
  ctx.fillText(qrCode, width / 2, 104, width - 80);

  // QR image
  ctx.drawImage(qrImg, (width - 430) / 2, 134, 430, 430);

  // Box name
  ctx.fillStyle = "#26382c";
  ctx.font = '700 32px "Fraunces Variable", system-ui, sans-serif';
  ctx.fillText(truncateText(boxName, 30), width / 2, 628, width - 88);

  // Location subtitle
  ctx.fillStyle = "#5C564C";
  ctx.font = '500 22px "DM Sans Variable", system-ui, sans-serif';
  ctx.fillText(truncateText(locationLabel, 44), width / 2, 672, width - 88);

  // App mark footer
  ctx.fillStyle = "#857D70";
  ctx.font = '600 18px "Spline Sans Mono Variable", ui-monospace, monospace';
  ctx.fillText(appName.toUpperCase(), width / 2, 728);

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `${qrCode.replace(/[^A-Za-z0-9-_]/g, "_")}.png`;
  link.click();
}

function truncateText(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}
