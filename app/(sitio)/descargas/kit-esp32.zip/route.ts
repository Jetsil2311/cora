import { zipKitEnCache } from "@/lib/kit";

/** El kit completo en un ZIP, generado al compilar desde public/kit-esp32/. */
export async function GET() {
  const zip = await zipKitEnCache();
  return new Response(new Uint8Array(zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="wi-jean-kit-esp32.zip"',
    },
  });
}
