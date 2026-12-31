"use client";
import { useState, useEffect, useRef } from "react";
import {
  Car,
  Motorbike,
  MapPin,
  Clock,
  RefreshCw,
  ArrowRight,
  ParkingSquare,
  Ticket,
} from "lucide-react";
const times = Array.from({ length: 24 }, (_, i) => i);
const hour = (n) => String(n).padStart(2, "0") + ":00";
function remaining(l, v, start, end) {
  let n = l[v];
  if (start < l.open || end > l.close) return 0;
  for (let i = start; i < end; i++)
    n = Math.min(
      n,
      l[v] -
        l.busy.filter((t) => t.vehicle === v && t.start <= i && t.end > i)
          .length,
    );
  return n;
}
function City({ lots, selected, choose, draft, place }) {
  return (
    <section
      className="map"
      onClick={(e) => {
        if (place) {
          const r = e.currentTarget.getBoundingClientRect();
          place([
            Math.min(
              90,
              Math.max(10, Math.round(((e.clientX - r.left) * 100) / r.width)),
            ),
            Math.min(
              85,
              Math.max(15, Math.round(((e.clientY - r.top) * 100) / r.height)),
            ),
          ]);
        }
      }}
    >
      <svg
        aria-hidden="true"
        width="100%"
        height="100%"
        viewBox="0 0 600 600"
        preserveAspectRatio="none"
      >
        <defs>
          <pattern
            id="block"
            width="102"
            height="85"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-14)"
          >
            <rect width="102" height="85" fill="#e8eae4" />
            <path stroke="white" strokeWidth="9" d="M0 85V0H102M55 0V85" />
            <path
              stroke="#d9ded9"
              strokeWidth="14"
              strokeDasharray="17 5 23 9"
              d="M16 15v65M38 10v65M74 10v65M91 15v60"
            />
          </pattern>
        </defs>
        <rect width="600" height="600" fill="url(#block)" />
        <path
          fill="#b8dfbf"
          d="M20 110L159 75 183 148 47 184Z M355 438l61 -20 31 88 -70 19Z"
        />
        <path
          fill="none"
          stroke="#a3d9ee"
          strokeWidth="26"
          d="M560 -10Q480 180 552 310T530 620"
        />
        {[
          "M260 -10L300 180 340 620",
          "M-10 379L303 302 610 290",
          "M-10 215L298 142 610 75",
          "M114 610L310 302 507 0",
          "M-10 540L610 385",
        ].map((d, i) => (
          <g key={d}>
            <path d={d} stroke="white" strokeWidth="19" fill="none" />
            <path
              d={d}
              stroke={i < 2 ? "#ffcf80" : "#f8f7f1"}
              strokeWidth="11"
              fill="none"
            />
          </g>
        ))}
      </svg>
      <small style={{ left: "11%", top: "20%" }}>GREEN PARK</small>
      <small style={{ left: "50%", top: "50%" }}>Biratnagar</small>
      <small style={{ left: "65%", top: "77%" }}>Market</small>
      {lots.map((l) => (
        <button
          key={l.id}
          className={
            "pin " +
            (l.id === selected ? "current" : "") +
            (!l.free ? " full" : "")
          }
          style={{ left: l.x + "%", top: l.y + "%" }}
          onClick={() => choose(l.id)}
          aria-label={l.title}
        >
          {l.free ? "Rs " + l.price : "Full"}
        </button>
      ))}
      {draft && (
        <b
          className="pin current"
          style={{ left: draft[0] + "%", top: draft[1] + "%" }}
        >
          P
        </b>
      )}
      <span className="legend">
        {draft ? "Tap to position your space" : "Biratnagar · Illustrative map"}
      </span>
    </section>
  );
}
export default function Page() {
  const [data, set] = useState({ user: "Guest", lots: [], bookings: [] }),
    [msg, say] = useState(""),
    [busy, lock] = useState(false),
    [vehicle, V] = useState("Motorcycle"),
    [start, S] = useState(10),
    [duration, D] = useState(2),
    [selected, pick] = useState(1),
    [tab, T] = useState("Find parking"),
    [point, P] = useState([53, 37]),
    [pass, setPass] = useState(false);
  const modal = useRef(null),
    seq = useRef(0);
  async function send(action, p = {}, success = "") {
    const id = ++seq.current;
    lock(true);
    try {
      const res = await fetch("/api/data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...p }),
      });
      const d = await res.json();
      if (id !== seq.current) return;
      if (!res.ok) {
        say(d.error);
        return;
      }
      set(d);
      say(success);
      if (action === "login") {
        modal.current.close();
        T(
          d.user.startsWith("Owner")
            ? "My spaces"
            : d.user === "Admin"
              ? "Review"
              : "Find parking",
        );
        setPass(false);
      }
      if (action === "reserve") T("Bookings");
      if (action === "logout") location.reload();
    } catch {
      say("Connection lost. Refresh before trying again.");
    } finally {
      if (id === seq.current) lock(false);
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    const id = ++seq.current;
    fetch("/api/data", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "sync" }),
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then((d) => {
        if (id === seq.current) {
          if (d.error) say(d.error);
          else set(d);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted)
          say("Connection lost. Refresh to retry.");
      });
    return () => controller.abort();
  }, []);
  const { user, bookings } = data,
    guest = user === "Guest",
    owner = user.startsWith("Owner"),
    admin = user === "Admin",
    end = start + duration,
    price = vehicle === "Car" ? 60 : 20;
  const lots = data.lots
    .filter((l) => l.approved && l[vehicle])
    .map((l) => ({ ...l, free: remaining(l, vehicle, start, end), price }));
  const chosen = lots.find((l) => l.id === selected) || lots[0];
  const nav = owner
    ? ["My spaces", "Bookings"]
    : admin
      ? ["Review"]
      : guest
        ? ["Find parking"]
        : ["Find parking", "Bookings", "Monthly pass"];
  const submit = (e, action, extra, success) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const p = Object.fromEntries(f);
    for (const k of ["open", "close", "Car", "Motorcycle"])
      if (k in p) p[k] = Number(p[k]);
    send(action, { ...p, ...extra }, success);
  };
  return (
    <>
      <header>
        <strong>
          <ParkingSquare size={32} />
          ParkSathi
        </strong>
        <nav>
          {nav.map((n) => (
            <button
              key={n}
              className={n === tab ? "on" : ""}
              onClick={() => {
                T(n);
                say("");
              }}
            >
              {n}
            </button>
          ))}
        </nav>
        <button
          className="primary"
          onClick={() => (guest ? modal.current.showModal() : send("logout"))}
        >
          {guest ? "Sign in" : user + " · Sign out"}
        </button>
      </header>
      <dialog ref={modal} onClose={() => say("")}>
        <form onSubmit={(e) => submit(e, "login")}>
          <h2>Demo sign in</h2>
          <select name="user" aria-label="Account">
            {["Rider", "Owner", "Admin", "Rider2", "Owner2"].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <input
            required
            type="password"
            name="pin"
            placeholder="Private demo PIN"
          />
          <div role="status">{msg}</div>
          <button disabled={busy} className="primary">
            Continue
          </button>
          <button type="button" onClick={() => modal.current.close()}>
            Close
          </button>
        </form>
      </dialog>
      <main>
        <div className="row">
          <b className="tag">
            <MapPin size={15} /> BIRATNAGAR · SIMULATION
          </b>
          <button disabled={busy} onClick={() => send("sync", {}, "Updated")}>
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
        <div role="status">{msg}</div>
        {tab === "Find parking" && (
          <>
            <h1>Find a parking space</h1>
            <div className="filters">
              {["Motorcycle", "Car"].map((v) => (
                <button
                  key={v}
                  className={v === vehicle ? "on" : ""}
                  onClick={() => V(v)}
                >
                  {v === "Car" ? <Car /> : <Motorbike />}
                  {v}
                </button>
              ))}
              <label>
                Arrival
                <select value={start} onChange={(e) => S(+e.target.value)}>
                  {times.map((n) => (
                    <option value={n} key={n}>
                      {hour(n)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Stay
                <select value={duration} onChange={(e) => D(+e.target.value)}>
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option value={n} key={n}>
                      {n} hr
                    </option>
                  ))}
                </select>
              </label>
              <span>One demo day · Nepal time</span>
            </div>
            <div className="grid">
              <City lots={lots} selected={chosen?.id} choose={pick} />
              <article>
                <div className="row">
                  <h2>Nearby spaces</h2>
                  <b>{lots.filter((l) => l.free).length} available</b>
                </div>
                <div className="list">
                  {lots.map((l) => (
                    <button
                      className={"card " + (chosen.id === l.id ? "picked" : "")}
                      key={l.id}
                      onClick={() => pick(l.id)}
                    >
                      <span>
                        {l.title}
                        <small>
                          <Clock size={14} />
                          {hour(l.open)} – {hour(l.close)} ·{" "}
                          {l.free ? l.free + " free" : "Unavailable"}
                        </small>
                      </span>
                      <b>Rs {price}/hr</b>
                    </button>
                  ))}
                </div>
                {chosen && (
                  <>
                    <h3>{chosen.title}</h3>
                    <div className="row">
                      {hour(start)} – {hour(end)}
                      <b>
                        {pass
                          ? duration + " pass hours"
                          : "Rs " + price * duration}
                      </b>
                    </div>
                    {data.pass && (
                      <label>
                        <input
                          type="checkbox"
                          checked={pass}
                          onChange={(e) => setPass(e.target.checked)}
                        />{" "}
                        Use pass ({data.pass.left} hours left)
                      </label>
                    )}
                    <button
                      className="primary wide"
                      disabled={busy || !chosen.free}
                      onClick={() =>
                        guest
                          ? modal.current.showModal()
                          : send(
                              "reserve",
                              { id: chosen.id, start, end, vehicle, pass },
                              "Space reserved",
                            )
                      }
                    >
                      {!chosen.free
                        ? "Unavailable for this time"
                        : guest
                          ? "Sign in to reserve"
                          : "Reserve space"}{" "}
                      <ArrowRight size={18} />
                    </button>
                  </>
                )}
              </article>
            </div>
          </>
        )}
        {tab === "Monthly pass" && (
          <article>
            <Ticket />
            <h1>Monthly pass</h1>
            <p>10 hours for Rs 180 · Both vehicles · Simulated month</p>
            {data.pass ? (
              <h2>{data.pass.left} hours remaining</h2>
            ) : (
              <button
                className="primary"
                disabled={busy}
                onClick={() => send("pass", {}, "Demo pass activated")}
              >
                Activate demo pass
              </button>
            )}
          </article>
        )}
        {tab === "Bookings" && (
          <>
            <h1>Bookings</h1>
            {owner && (
              <h2>
                Demo rewards · Rs{" "}
                {bookings.reduce(
                  (n, b) => n + (b.status === "Completed" ? b.cost * 0.8 : 0),
                  0,
                )}
              </h2>
            )}
            {!bookings.length && (
              <p>No bookings yet. Refresh after a reservation.</p>
            )}
            {bookings.map((b) => (
              <article key={b.id}>
                <b>
                  #{b.id} · {b.status}
                </b>
                <h2>{b.title}</h2>
                <p>
                  {b.vehicle} · {hour(b.start)} – {hour(b.end)} ·{" "}
                  {b.pass ? "Monthly pass" : "Rs " + b.cost + " simulated"}
                </p>
                {(b.entry || b.exit) && (
                  <h3>
                    {b.entry ? "Entry" : "Exit"} OTP{" "}
                    <code>{b.entry || b.exit}</code>
                  </h3>
                )}
                {((owner && b.status === "Reserved") ||
                  (!owner && b.status === "Parked")) && (
                  <form
                    onSubmit={(e) =>
                      submit(
                        e,
                        "verify",
                        { id: b.id, status: b.status },
                        "Code verified",
                      )
                    }
                  >
                    <input
                      name="code"
                      required
                      pattern="[0-9]{6}"
                      placeholder="Six-digit OTP"
                    />
                    <button className="primary" disabled={busy}>
                      Verify {owner ? "entry" : "exit"}
                    </button>
                  </form>
                )}
                {b.entry && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      send("cancel", { id: b.id }, "Reservation cancelled")
                    }
                  >
                    Cancel reservation
                  </button>
                )}
              </article>
            ))}
          </>
        )}
        {(tab === "Review" || tab === "My spaces") && (
          <>
            <h1>{tab}</h1>
            {owner && (
              <div className="grid">
                <City lots={[]} draft={point} place={P} />
                <article>
                  <h2>List a space</h2>
                  <form
                    onSubmit={(e) =>
                      submit(
                        e,
                        "list",
                        { x: point[0], y: point[1] },
                        "Sent for approval",
                      )
                    }
                  >
                    <input
                      name="title"
                      placeholder="Fictional property name"
                      required
                      maxLength={40}
                    />
                    {["open", "close", "Motorcycle", "Car"].map((k, i) => (
                      <label className="row" key={k}>
                        {
                          [
                            "Opening hour",
                            "Closing hour",
                            "Motorcycle spaces",
                            "Car spaces",
                          ][i]
                        }
                        <input
                          type="number"
                          required
                          min="0"
                          max={i < 2 ? 24 : 10}
                          name={k}
                          defaultValue={[8, 18, 2, 1][i]}
                        />
                      </label>
                    ))}
                    <button disabled={busy} className="primary">
                      Submit space
                    </button>
                  </form>
                </article>
              </div>
            )}
            {data.lots.map((l) => (
              <article key={l.id}>
                <h3>
                  {l.title} · {l.approved ? "Approved" : "Pending"}
                </h3>
                {hour(l.open)} – {hour(l.close)} · {l.Motorcycle} motorcycles ·{" "}
                {l.Car} cars{" "}
                {admin && !l.approved && (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => send("approve", { id: l.id }, "Approved")}
                  >
                    Approve
                  </button>
                )}
              </article>
            ))}
          </>
        )}
        <footer>
          ParkSathi · Team Aragon · Fictional locations and payments
        </footer>
      </main>
    </>
  );
}
