import { chromium } from "playwright";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import assert from "node:assert/strict";
const url = "http://127.0.0.1:32781";
const { pins } = JSON.parse(fs.readFileSync(".local.json"));
execFileSync(process.execPath, ["setup.mjs", "--reset", "--test"]);
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "32781",
  ],
  { env: { ...process.env, PARK_TEST: "1" }, stdio: "inherit" },
);
let browser;
try {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(url)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  browser = await chromium.launch({ channel: "msedge", headless: true });
  const errors = [];
  async function login(user) {
    const page = await browser.newPage();
    page.setDefaultTimeout(6000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(url);
    await page.getByText("Garden Courtyard", { exact: true }).first().waitFor();
    await click(page, "Sign in");
    await page.locator("[name=user]").selectOption(user);
    await page.locator("[name=pin]").fill(pins[user]);
    await click(page, "Continue");
    await page.getByText(user + " · Sign out").waitFor();
    return page;
  }
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).click();
  const api = (p, action, data = {}) =>
    p.evaluate(
      async (body) => {
        const r = await fetch("/api/data", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        return [r.status, await r.json()];
      },
      { action, ...data },
    );
  const [r, o, a, q] = await Promise.all(
    ["Rider", "Owner", "Admin", "Rider2"].map(login),
  );
  for (const [width, height] of [
    [360, 800],
    [390, 844],
    [768, 1024],
    [1366, 768],
    [1920, 1080],
  ]) {
    await r.setViewportSize({ width, height });
    assert(
      await r.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow " + width,
    );
  }
  console.log("Login and widths passed");
  await click(r, "Reserve space");
  const code = await r.locator("code").innerText();
  await click(o, "Bookings");
  await click(o, "Refresh");
  assert.equal((await api(o, "sync"))[1].bookings[0].entry, undefined);
  assert.equal((await api(q, "sync"))[1].bookings.length, 0);
  assert.equal(
    (await api(q, "verify", { id: 1, status: "Reserved", code }))[0],
    403,
  );
  assert.equal(
    (await api(o, "verify", { id: 1, status: "Reserved", code: "000000" }))[0],
    400,
  );
  await o.locator("[name=code]").fill(code);
  await click(o, "Verify entry");
  const exit = await o.locator("code").innerText();
  await r.reload();
  await r.getByText("Rider · Sign out").waitFor();
  await click(r, "Bookings");
  await r.locator("[name=code]").fill(exit);
  await click(r, "Verify exit");
  await r.getByText("#1 · Completed").waitFor();
  await click(o, "Refresh");
  await o.getByText("Demo rewards · Rs 32").waitFor();
  console.log("OTP, privacy, session, reward passed");
  const reserve = { id: 1, start: 12, end: 13, vehicle: "Car" };
  assert.deepEqual(
    (await Promise.all([r, q].map((p) => api(p, "reserve", reserve))))
      .map((t) => t[0])
      .sort(),
    [200, 409],
  );
  assert.equal(
    (await api(r, "reserve", { ...reserve, start: 1, end: 2 }))[0],
    400,
  );
  assert.equal(
    (
      await api(o, "list", {
        title: "Extra",
        x: 27,
        y: 66,
        open: 7,
        close: 15,
        Car: 1,
        Motorcycle: 0,
      })
    )[0],
    200,
  );
  assert.equal((await api(r, "sync"))[1].lots.length, 5);
  assert.equal((await api(o, "approve", { id: 6 }))[0], 403);
  assert.equal((await api(a, "approve", { id: 6 }))[0], 200);
  assert.equal((await api(r, "sync"))[1].lots.length, 6);
  await api(r, "pass");
  const hold = (
    await api(r, "reserve", {
      ...reserve,
      id: 6,
      start: 13,
      end: 15,
      pass: true,
    })
  )[1];
  assert.equal(hold.pass.left, 8);
  assert.equal(
    (await api(r, "cancel", { id: hold.bookings[0].id }))[1].pass.left,
    10,
  );
  await api(r, "logout");
  assert.equal((await api(r, "sync"))[1].user, "Guest");
  assert.deepEqual(errors, []);
  console.log("Race, hours, moderation, pass refund, logout passed");
} finally {
  await browser?.close();
  server.kill();
}
