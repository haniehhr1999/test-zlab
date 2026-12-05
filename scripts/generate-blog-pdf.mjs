import { launch } from "puppeteer";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const htmlPath = path.join(__dirname, "blog-pdf.html");
const outDir = path.join(root, "public", "blogs");
const outPath = path.join(outDir, "tarahi-seh-bodi-mahsoolat.pdf");

async function main() {
  await mkdir(outDir, { recursive: true });
  await readFile(htmlPath, "utf8");

  const browser = await launch({
    headless: true,
    executablePath:
      process.env.PUPPETEER_EXECUTABLE_PATH ||
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(htmlPath).href, {
      waitUntil: "networkidle0",
    });
    await page.pdf({
      path: outPath,
      format: "A4",
      printBackground: true,
      margin: {
        top: "14mm",
        right: "12mm",
        bottom: "14mm",
        left: "12mm",
      },
    });
  } finally {
    await browser.close();
  }

  console.log(`PDF ready: ${outPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
