// @ts-nocheck
import type { jsPDF } from "jspdf";

let fontCacheRegular: string | null = null;
let fontCacheBold: string | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer) {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

async function fetchFont(localPath: string, cdnUrl: string) {
  try {
    let res = await fetch(localPath);
    // If Vite fallback returns index.html, it's not a font!
    if (!res.ok || (res.headers.get("content-type") || "").includes("text/html")) {
      console.log(`Falling back to CDN for ${localPath}`);
      res = await fetch(cdnUrl);
    }
    if (!res.ok) throw new Error("Font fetch failed");
    return arrayBufferToBase64(await res.arrayBuffer());
  } catch (e) {
    console.error("Failed to fetch font:", e);
    return null;
  }
}

export async function setupPdfFonts(doc: jsPDF) {
  try {
    if (!fontCacheRegular) {
      fontCacheRegular = await fetchFont(
        "/fonts/Mukta-Regular.ttf",
        "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/mukta/Mukta-Regular.ttf"
      );
    }
    if (!fontCacheBold) {
      fontCacheBold = await fetchFont(
        "/fonts/Mukta-Bold.ttf",
        "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/mukta/Mukta-Bold.ttf"
      );
    }
    
    if (fontCacheRegular) {
      doc.addFileToVFS("Mukta-Regular.ttf", fontCacheRegular);
      doc.addFont("Mukta-Regular.ttf", "Mukta", "normal");
    }
    
    if (fontCacheBold) {
      doc.addFileToVFS("Mukta-Bold.ttf", fontCacheBold);
      doc.addFont("Mukta-Bold.ttf", "Mukta", "bold");
    }
  } catch (err) {
    console.error("Failed to load custom PDF fonts", err);
  }
}
