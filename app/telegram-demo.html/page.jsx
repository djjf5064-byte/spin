"use client";
import { useState, useEffect } from "react";
import { Flags, Delivery, Status, ticket } from "../Claim";
import countries, { prizes } from "../countries";

export default function Preview() {
  const [options, edit] = useState(countries);
  const [index, select] = useState(0);
  const [prize, setPrize] = useState(prizes[0]);
  const [country, pick] = useState("");
  const [tickets, setTickets] = useState([]);
  const [active, setActive] = useState(null);
  const current = options[index];
  const claim = tickets.find((t) => t.ticket === active);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(
      () =>
        setTickets((all) =>
          all.map((t) =>
            t.ticket === active && t.status === "pending"
              ? { ...t, status: "expired" }
              : t,
          ),
        ),
      45000,
    );
    return () => clearTimeout(timer);
  }, [active]);
  useEffect(() => {
    if (claim?.status !== "declined") return;
    const timer = setTimeout(
      () => setActive(null),
      Math.max(0, claim.start + 5000 - Date.now()) + 2600,
    );
    return () => clearTimeout(timer);
  }, [claim]);
  function decide(id, status) {
    setTickets((all) =>
      all.map((t) =>
        t.ticket === id && t.status === "pending"
          ? { ...t, status: Date.now() - t.start < 45000 ? status : "expired" }
          : t,
      ),
    );
  }
  return (
    <main className="preview">
      <div>
        <div className="mb-6">
          <b className="text-purple-700 text-3xl">✦ Spinly</b> · Interactive
          prototype
          <p className="mt-2">
            Try a claim with fictional details, then decide it in the admin
            panel. Everything resets on refresh.
          </p>
        </div>
        <div className="grid lg:grid-cols-[1.7fr_1fr] items-start gap-5">
          <section>
            {claim ? (
              <Status
                claim={claim}
                continuing={claim.status === "declined"}
                finish={() => {
                  setActive(null);
                  pick("");
                }}
              />
            ) : country === "outside" ? (
              <>
                <h2>Not eligible</h2>
                <p>Only residents of the listed locations can participate.</p>
                <button className="primary" onClick={() => pick("")}>
                  Back to locations
                </button>
              </>
            ) : country ? (
              <Delivery
                showSample
                country={options.find((o) => o.id === country)}
                prize={prize}
                change={() => pick("")}
                submit={(payload) => {
                  const t = ticket(payload);
                  setTickets([t, ...tickets]);
                  setActive(t.ticket);
                  window.scrollTo(0, 0);
                }}
              />
            ) : (
              <>
                <h2>Choose your country</h2>
                <Flags
                  options={options}
                  choose={(c) => {
                    pick(c?.id || "outside");
                    if (c) select(options.indexOf(c));
                  }}
                />
              </>
            )}
          </section>
          <section>
            <h2>Admin settings</h2>
            <label>
              Demo prize
              <select
                className="mb-3"
                value={prize}
                disabled={!!country}
                onChange={(e) => setPrize(e.target.value)}
              >
                {prizes.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <label>
              Location
              <select value={index} onChange={(e) => select(+e.target.value)}>
                {options.map((o, i) => (
                  <option key={o.id} value={i}>
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex gap-3 mt-3">
              {["word", "number"].map((k) => (
                <label key={k}>
                  {k === "word" ? "Keyword" : "Number"}
                  <input
                    value={current[k]}
                    maxLength={16}
                    onChange={(e) =>
                      edit(
                        options.map((o, i) =>
                          i === index
                            ? {
                                ...o,
                                [k]:
                                  k === "number"
                                    ? e.target.value.replace(/\D/g, "")
                                    : e.target.value,
                              }
                            : o,
                        ),
                      )
                    }
                  />
                </label>
              ))}
            </div>
            <div className="rounded-2xl bg-sky-100 p-3 mt-3">
              <b className="text-sky-900">➤ Spinly Bot · Telegram preview</b>
              {!tickets.length && (
                <p className="mt-2 text-sm">Waiting for a request</p>
              )}
              {tickets.map((t) => (
                <article
                  key={t.ticket}
                  className="bg-white rounded-xl mt-3 p-3 text-sm break-words"
                >
                  <b className="text-sky-800">
                    #{t.ticket} · {t.status}
                  </b>
                  <p>
                    {t.prize} · {options.find((o) => o.id === t.country).name}
                  </p>
                  {Object.entries(t.data).map(
                    ([k, v]) =>
                      v && (
                        <p key={k} className="whitespace-pre-wrap">
                          <b>{k}</b> · {v}
                        </p>
                      ),
                  )}
                  {!!t.games.length && (
                    <p>
                      <b>Games</b> · {t.games.join(", ")}
                    </p>
                  )}
                  {t.status === "pending" && (
                    <div className="flex gap-2 mt-3">
                      <button
                        className="flex-1 rounded-lg p-2 text-green-900 bg-green-100"
                        onClick={() => decide(t.ticket, "accepted")}
                      >
                        ✓ Accept
                      </button>
                      <button
                        className="flex-1 rounded-lg p-2 text-red-900 bg-red-100"
                        onClick={() => decide(t.ticket, "declined")}
                      >
                        ✕ Decline
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
