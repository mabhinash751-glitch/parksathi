import { cookies } from "next/headers";
import { getIronSession } from "iron-session";
import { DatabaseSync } from "node:sqlite";
import { randomInt } from "node:crypto";
import { readFileSync } from "node:fs";
const otp = () => String(randomInt(100000, 1000000));
function check(ok, msg = "Access denied", status = 403) {
  if (!ok) throw Object.assign(new Error(msg), { status });
}
const attempts = new Map();
export async function POST(req) {
  try {
    check(
      req.headers.get("origin") === "http://" + req.headers.get("host") &&
        req.headers.get("content-type") === "application/json",
    );
    const { secret, pins } = JSON.parse(readFileSync(".local.json", "utf8"));
    const session = await getIronSession(await cookies(), {
      password: secret,
      cookieName: "park-local",
      cookieOptions: { secure: false, sameSite: "strict" },
    });
    const p = await req.json(),
      a = p.action;
    if (a === "logout") {
      session.destroy();
      return Response.json({});
    }
    if (a === "login" || a === "verify") {
      const key = a + String(session.user || "guest"),
        now = Date.now();
      const times = (attempts.get(key) || []).filter((t) => now - t < 60000);
      check(times.length < 20, "Please retry in a minute", 429);
      attempts.set(key, [...times, now]);
    }
    if (a === "login") {
      check(
        Object.hasOwn(pins, p.user) && pins[p.user] === p.pin,
        "Check your account and PIN",
      );
      session.user = p.user;
      await session.save();
    }
    const u = session.user || "Guest",
      admin = u === "Admin",
      owner = u.startsWith("Owner"),
      rider = u.startsWith("Rider");
    const db = new DatabaseSync(
      process.env.PARK_TEST === "1" ? "test.sqlite" : "demo.sqlite",
    );
    try {
      db.exec("PRAGMA busy_timeout=3000; BEGIN IMMEDIATE");
      const s = JSON.parse(
        db.prepare("SELECT data FROM state WHERE id=1").get().data,
      );
      const l = s.lots.find((t) => t.id === p.id),
        b = s.bookings.find((t) => t.id === p.id);
      const valid = (n, min, max) =>
        Number.isInteger(n) && n >= min && n <= max;
      const hours = (i, j) => valid(i, 0, 23) && valid(j, i + 1, 24);
      if (a === "list") {
        check(owner);
        const { title, x, y, open, close, Car, Motorcycle } = p;
        check(
          typeof title === "string" &&
            title.trim().length >= 3 &&
            title.length <= 40 &&
            hours(open, close) &&
            valid(Car, 0, 10) &&
            valid(Motorcycle, 0, 10) &&
            Car + Motorcycle > 0 &&
            valid(x, 10, 90) &&
            valid(y, 15, 85),
          "Check name, hours, capacities and pin",
          400,
        );
        s.lots.push({
          id: s.lots.length + 1,
          owner: u,
          title: title.trim(),
          x,
          y,
          open,
          close,
          Car,
          Motorcycle,
          approved: false,
        });
      } else if (a === "approve") {
        check(admin && l);
        l.approved = true;
      } else if (a === "pass") {
        check(rider && !s.passes[u]);
        s.passes[u] = { left: 10 };
      } else if (a === "reserve") {
        check(rider && l?.approved);
        const { vehicle, start, end, pass } = p;
        check(
          ["Car", "Motorcycle"].includes(vehicle) &&
            hours(start, end) &&
            start >= l.open &&
            end <= l.close,
          "Choose a time within opening hours",
          400,
        );
        const active = s.bookings.filter(
          (t) =>
            ["Reserved", "Parked"].includes(t.status) &&
            start < t.end &&
            end > t.start,
        );
        check(
          !active.some((t) => t.rider === u),
          "You already have a booking at this time",
          409,
        );
        for (let h = start; h < end; h++)
          check(
            active.filter(
              (t) =>
                t.lot === l.id &&
                t.vehicle === vehicle &&
                t.start <= h &&
                t.end > h,
            ).length < l[vehicle],
            "Space taken. Refresh and choose another time",
            409,
          );
        const cost = (end - start) * (vehicle === "Car" ? 60 : 20);
        if (pass) {
          check(
            s.passes[u]?.left >= end - start,
            "Insufficient pass hours",
            409,
          );
          s.passes[u].left -= end - start;
        }
        s.bookings.unshift({
          id: s.bookings.length + 1,
          lot: l.id,
          title: l.title,
          owner: l.owner,
          rider: u,
          vehicle,
          start,
          end,
          cost,
          pass: !!pass,
          status: "Reserved",
          entry: otp(),
          exit: otp(),
        });
      } else if (a === "verify") {
        check(b && p.status === b.status, "Refresh this booking", 409);
        if (b.status === "Reserved") {
          check(u === b.owner);
          check(p.code === b.entry, "Incorrect entry code", 400);
          b.status = "Parked";
        } else {
          check(b.status === "Parked" && u === b.rider);
          check(p.code === b.exit, "Incorrect exit code", 400);
          b.status = "Completed";
        }
      } else if (a === "cancel") {
        check(b && b.rider === u && b.status === "Reserved");
        if (b.pass) s.passes[u].left += b.end - b.start;
        b.status = "Cancelled";
      } else check(["sync", "login"].includes(a), "Unknown action", 400);
      if (!["sync", "login"].includes(a))
        db.prepare("UPDATE state SET data=? WHERE id=1").run(JSON.stringify(s));
      db.exec("COMMIT");
      const active = s.bookings.filter((t) =>
        ["Reserved", "Parked"].includes(t.status),
      );
      return Response.json(
        {
          user: u,
          pass: s.passes[u],
          lots: s.lots
            .filter((t) => admin || t.owner === u || t.approved)
            .map((t) => ({
              ...t,
              busy: active
                .filter((v) => v.lot === t.id)
                .map(({ vehicle, start, end }) => ({ vehicle, start, end })),
            })),
          bookings: s.bookings
            .filter((t) => t.owner === u || t.rider === u)
            .map((t) => ({
              ...t,
              entry:
                t.rider === u && t.status === "Reserved" ? t.entry : undefined,
              exit: t.owner === u && t.status === "Parked" ? t.exit : undefined,
            })),
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    } finally {
      db.close();
    }
  } catch (e) {
    return Response.json(
      { error: e.status ? e.message : "Could not process request" },
      { status: e.status || 500 },
    );
  }
}
