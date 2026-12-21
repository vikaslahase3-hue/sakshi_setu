import { chromium } from "playwright";
import { mkdirSync } from "fs";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const OUT = "screenshots";
mkdirSync(OUT, { recursive: true });

const shot = async (page, name, full = false) => {
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
  console.log("saved", `${OUT}/${name}.png`);
};

async function login(page, roleText, code) {
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: new RegExp(roleText) }).first().click();
  await page.locator("select").first().selectOption(code);
  await page.locator('input[type="password"]').fill("1234");
  await page.getByRole("button", { name: "डॅशबोर्ड उघडा" }).click();
}

const browser = await chromium.launch();

try {
  // 1 — login page (both logins side by side)
  const ctxA = await browser.newContext({ viewport: { width: 1440, height: 940 } });
  const a = await ctxA.newPage();
  await a.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await shot(a, "01-login");
  await ctxA.close();

  // 2 — court officer console
  const ctxB = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const b = await ctxB.newPage();
  await login(b, "न्यायालय अधिकारी", "CO-KHG-01");
  await b.waitForURL("**/court");
  await b.waitForSelector("textarea");
  await shot(b, "02-court-console");
  await shot(b, "02b-court-console-full", true);
  await ctxB.close();

  // 3 — SDPO dashboard: urgent popup first, then the dashboard
  const ctxC = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const c = await ctxC.newPage();
  await login(c, "पोलीस अधिकारी", "SDPO-KHG");
  await c.waitForURL("**/police");
  await c.waitForSelector("text=लक्षात घ्या", { timeout: 15000 });
  await shot(c, "03-police-urgent-popup");
  await c.getByRole("button", { name: "ठीक आहे, लक्षात घेतले" }).click();
  await c.waitForTimeout(600);
  await shot(c, "04-police-dashboard");
  await c.getByText("पोलीस प्रणालीतील तपशील").first().scrollIntoViewIfNeeded();
  await shot(c, "06-police-entry-panel");
  await shot(c, "04b-police-dashboard-full", true);
  await ctxC.close();

  // 5 — mobile view of the court form
  const ctxD = await browser.newContext({ viewport: { width: 430, height: 932 } });
  const d = await ctxD.newPage();
  await login(d, "न्यायालय अधिकारी", "CO-KHG-02");
  await d.waitForURL("**/court");
  await d.waitForSelector("textarea");
  await shot(d, "05-court-mobile");
  await ctxD.close();
} catch (err) {
  console.error("SCREENSHOT ERROR:", err.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
