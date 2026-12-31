import fs from "node:fs";
import { randomInt, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
const test = process.argv.includes("--test");
const name = test ? "test" : "demo";
if (!fs.existsSync(".local.json"))
  fs.writeFileSync(
    ".local.json",
    JSON.stringify(
      {
        secret: randomBytes(32).toString("hex"),
        pins: Object.fromEntries(
          ["Rider", "Rider2", "Owner", "Owner2", "Admin"].map((a) => [
            a,
            String(randomInt(100000, 1000000)),
          ]),
        ),
      },
      null,
      2,
    ),
    { flag: "wx" },
  );
const db = new DatabaseSync(name + ".sqlite");
db.exec("CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY, data TEXT)");
if (
  process.argv.includes("--reset") &&
  (test || process.argv.includes("--demo"))
)
  db.exec("DELETE FROM state");
const lots = [
  "Garden Courtyard",
  "Koshi Villa",
  "The Mango Yard",
  "East Gate House",
  "Lotus Residence",
].map((title, i) => ({
  id: i + 1,
  title,
  x: [39, 68, 24, 78, 48][i],
  y: [40, 26, 72, 64, 84][i],
  open: 7,
  close: 20,
  Car: [1, 2, 3, 1, 2][i],
  Motorcycle: [4, 2, 3, 5, 2][i],
  owner: i === 4 ? "Owner2" : "Owner",
  approved: true,
}));
db.prepare("INSERT OR IGNORE INTO state VALUES(1,?)").run(
  JSON.stringify({ lots, bookings: [], passes: {} }),
);
db.close();
