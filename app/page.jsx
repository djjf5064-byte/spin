"use client";
import { useState, useRef, useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Ticket,
  CircleHelp,
  ArrowDown,
  Gift,
  RotateCcw,
  X,
} from "lucide-react";
import confetti from "canvas-confetti";
import countries, { prizes } from "./countries";
import { Flags, Delivery, Status, ticket } from "./Claim";
function Product({ i, image }) {
  const fallback = i === 1 ? "/foldable.webp" : "/" + i + ".webp";
  return i === 3 ? (
    <span className="voucher">
      <Gift />
      $500
    </span>
  ) : (
    <img
      className="product"
      src={image || fallback}
      referrerPolicy="no-referrer"
      onError={(e) => {
        if (e.currentTarget.getAttribute("src") !== fallback)
          e.currentTarget.src = fallback;
      }}
      alt={i === 1 ? "Foldable phone illustration" : ""}
    />
  );
}
export default function Home() {
  const [angle, rotate] = useState(0),
    [busy, spin] = useState(false),
    [winner, win] = useState(null),
    [step, show] = useState(""),
    [country, pick] = useState(null),
    [claim, setClaim] = useState(null),
    [config, setConfig] = useState(null);
  useEffect(() => {
    fetch("/api/claims")
      .then((r) => r.json())
      .then(setConfig)
      .catch(() => setConfig({ unavailable: true }));
  }, []);
  const retry = useRef(null);
  const token = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const giveaway = config?.giveaway;
  const displayPrize = (i) =>
    i === 1 && giveaway ? giveaway.model : prizes[i];

  useEffect(() => {
    if (!config || config.unavailable || retry.current) return;
    const saved = JSON.parse(sessionStorage.getItem("spinlyRetry") || "null");
    if (!saved) return;
    const origin = countries.find((c) => c.id === saved.country);
    const index = prizes.indexOf(saved.prize);
    if (
      !origin ||
      index < 0 ||
      (config.allowed && !config.allowed.includes(origin.id))
    )
      return;
    retry.current = saved;
    token.current = saved.token;
    sessionStorage.removeItem("spinlyRetry");
    win(index);
    pick(origin);
    rotate(-index * 72);
    open("Claim your prize");
  }, [config]);
  async function submit(payload) {
    const next = ticket(payload);
    setClaim(next);
    open("Review");
    function update(status, game) {
      setClaim((current) =>
        current?.ticket === next.ticket
          ? { ...current, status, game }
          : current,
      );
    }
    if (!config.live) {
      setTimeout(() => update("accepted"), 6000);
      return;
    }
    try {
      const post = async (body) => {
        const response = await fetch("/api/claims", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(9000),
        });
        if (!response.ok) throw Error(String(response.status));
        return response.json();
      };
      const retryGame =
        retry.current?.country === payload.country &&
        retry.current?.prize === payload.prize
          ? retry.current.game
          : undefined;
      const { key } = await post({
        ...payload,
        ticket: next.ticket,
        retryGame,
        token: token.current,
      });
      while (Date.now() - next.start < 45000) {
        await new Promise((resolve) => setTimeout(resolve, 1300));
        const { status } = await post({ key });
        if (Date.now() - next.start >= 45000) return;
        if (status !== "pending") {
          update(status, key);
          return;
        }
      }
    } catch (err) {
      if (Date.now() - next.start < 45000)
        update(
          err.message === "429"
            ? "limited"
            : err.message === "409" && giveaway
              ? "unavailable"
              : "error",
        );
    }
  }
  useEffect(() => {
    if (["declined", "limited"].includes(claim?.status)) {
      const timer = setTimeout(
        () => {
          setClaim(null);
          open("Claim your prize");
        },
        Math.max(0, claim.start + 5000 - Date.now()) + 2600,
      );
      return () => clearTimeout(timer);
    }
    if (claim?.status !== "accepted") return;
    const timer = setTimeout(
      () => {
        sessionStorage.setItem(
          "spinlyPlay",
          JSON.stringify({
            ticket: claim.ticket,
            giveaway,
            token: token.current,
            game: claim.game,
            prize: claim.prize,
            country: claim.country,
          }),
        );
        location.assign("/play");
      },
      Math.max(0, claim.start + 5000 - Date.now()) + 1000,
    );
    return () => clearTimeout(timer);
  }, [claim]);
  const wheel = useRef(),
    dialog = useRef(),
    reduce = useReducedMotion();
  function open(s) {
    show(s);
    dialog.current.showModal();
    dialog.current.scrollTop = 0;
  }
  async function start() {
    retry.current = null;
    if (busy || drawing || !config) return;
    wheel.current.scrollIntoView({
      block: "center",
      behavior: reduce ? "instant" : "smooth",
    });
    let n;
    if (giveaway) {
      setDrawing(true);
      try {
        const r = await fetch("/api/claims", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "spin" }),
          signal: AbortSignal.timeout(9000),
        });
        if (r.status === 403) {
          open("Not eligible");
          return;
        }
        if (!r.ok) throw Error();
        const draw = await r.json();
        if (draw.error) {
          open(
            draw.error === "soldOut" ? "All prizes reserved" : "Spin on hold",
          );
          return;
        }
        token.current = draw.token;
        n = draw.index;
      } catch {
        open("Giveaway unavailable");
        return;
      } finally {
        setDrawing(false);
      }
    } else
      do {
        n = crypto.getRandomValues(new Uint8Array(1))[0];
      } while (n === 255);
    win(n % 5);
    spin(true);
    rotate((Math.ceil(angle / 360) + 5) * 360 - (n % 5) * 72);
  }
  function finish() {
    if (!busy) return;
    spin(false);
    if (!reduce)
      confetti({ particleCount: 100, spread: 100, origin: { y: 0.65 } });
  }

  const result = winner !== null && !busy;
  return (
    <main>
      <div
        aria-hidden
        className="absolute inset-0 overflow-hidden pointer-events-none"
      >
        {Array.from({ length: 54 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 37.73) % 100) + "%",
              top: ((i * i * 3.71) % 100) + "%",
              background: ["#ffc52b", "#e462ff", "#ad83ff"][i % 3],
              transform:
                "rotate(" + i * 67 + "deg) scale(" + (i % 5 ? 0.25 : 1) + ")",
            }}
          />
        ))}
      </div>
      <header className="flex justify-between items-center">
        <div className="flex gap-2 items-center text-3xl font-black tracking-tight">
          <Ticket className="-rotate-12 text-purple-300" size={38} />
          Spinly
        </div>
        <button
          onClick={() => open("How it works")}
          className="flex items-center gap-2 font-semibold hover:text-yellow-300"
        >
          <CircleHelp size={19} />
          How it works
        </button>
      </header>
      <section className="hero">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 font-semibold text-sm">
            <Gift size={17} className="text-yellow-300" />
            {giveaway ? "Prize giveaway" : "Prize wheel demo"}
          </div>
          <h1>
            Spin to
            <br />
            <em>win.</em>
          </h1>
          <p className="text-purple-100 text-2xl mb-8">
            {giveaway ? "Five prizes. 50 of each." : "Five prizes. One spin."}
          </p>
          <button
            className="gold"
            disabled={busy || drawing || !config || config.unavailable}
            onClick={() => {
              if (result) open("Choose your country");
              else {
                wheel.current.scrollIntoView({
                  behavior: reduce ? "instant" : "smooth",
                  block: "center",
                });
                wheel.current.focus({ preventScroll: true });
              }
            }}
          >
            {result ? "Claim your prize" : busy ? "Spinning…" : "Go to wheel"}{" "}
            <ArrowDown />
          </button>
        </div>
        <div className="wheel">
          <div className="pointer" />
          <motion.div
            className="disk"
            animate={{ rotate: angle }}
            transition={{
              duration: reduce ? 0.1 : 4.6,
              ease: [0.15, 0.65, 0.13, 1],
            }}
            onAnimationComplete={finish}
          >
            {Array.from({ length: 36 }, (_, i) => (
              <b
                key={i}
                style={{
                  transform: "rotate(" + i * 10 + "deg) translateY(-23.6em)",
                }}
              />
            ))}
            {prizes.map((p, i) => {
              const a = (i * 72 * Math.PI) / 180;
              return (
                <div
                  className="item"
                  key={p}
                  style={{
                    left: 50 + 30 * Math.sin(a) + "%",
                    top: 50 - 30 * Math.cos(a) + "%",
                  }}
                >
                  <motion.div
                    animate={{ rotate: -angle }}
                    transition={{
                      duration: reduce ? 0.1 : 4.6,
                      ease: [0.15, 0.65, 0.13, 1],
                    }}
                  >
                    <Product i={i} image={config?.images?.[i]} />
                    {displayPrize(i)}
                  </motion.div>
                </div>
              );
            })}
          </motion.div>
          <button
            className="hub"
            ref={wheel}
            disabled={busy || drawing || !config || config.unavailable}
            onClick={() => (result ? open("Choose your country") : start())}
          >
            {result ? "Claim" : "SPIN"}
          </button>
        </div>
      </section>
      <footer aria-live="polite">
        {result ? (
          <div className="flex gap-4 justify-center items-center flex-wrap">
            <button onClick={() => open("Choose your country")}>
              Your result ·{" "}
              <strong className="text-yellow-300">
                {displayPrize(winner)} →
              </strong>
            </button>
            {!giveaway && (
              <button
                className="flex gap-1 items-center"
                onClick={() => {
                  setClaim(null);
                  start();
                }}
              >
                <RotateCcw size={16} /> Spin again
              </button>
            )}
          </div>
        ) : config?.unavailable ? (
          "Temporarily unavailable"
        ) : giveaway ? null : (
          "Demo only · No real prizes or payments"
        )}
        {giveaway && (
          <div className="text-sm mt-2">
            Free entry · {giveaway.organizer} delivers after verification and
            100% completion.{" "}
            <a
              className="underline"
              href={giveaway.rules}
              target="_blank"
              rel="noopener noreferrer"
            >
              Rules & privacy
            </a>
            <br />
            Claim within 10 minutes. Product images are illustrative. Contact{" "}
            {giveaway.support}
          </div>
        )}
      </footer>
      <dialog
        className={step === "Choose your country" ? "wide" : ""}
        ref={dialog}
        onCancel={(e) => {
          if (step === "Review") e.preventDefault();
        }}
        onClose={() => show("")}
      >
        <motion.div
          key={step}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          {step !== "Review" && (
            <>
              <button
                className="float-right p-1"
                aria-label="Close"
                onClick={() => dialog.current.close()}
              >
                <X />
              </button>
              <h2>{step}</h2>
            </>
          )}
          {step === "All prizes reserved" && (
            <p>
              No units are currently available. Unclaimed prizes may become
              available again.
            </p>
          )}
          {step === "Spin on hold" && (
            <p>
              A spin was recently issued on this connection. Try again in 10
              minutes.
            </p>
          )}
          {step === "Giveaway unavailable" && (
            <p>We can’t start a spin right now. Try again later.</p>
          )}
          {step === "How it works" && giveaway && (
            <div className="space-y-3">
              <p>
                Spin for one of the available prizes. Each prize starts with 50
                units. Submit your delivery request within 10 minutes.
              </p>
              <p>
                After approval, follow the organizer’s social page, complete the
                three tasks and submit your public username for review. Approval
                earns 10%.
              </p>
              <p>
                Complete the free word challenge within two hours. Each verified
                word adds 2–5 points. At 100%, {giveaway.organizer} arranges
                delivery. No fees or SMS required.
              </p>
              <a
                href={giveaway.rules}
                className="underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                Read the giveaway rules and privacy information
              </a>
            </div>
          )}
          {step === "How it works" && !giveaway && (
            <div className="space-y-4">
              <p>
                1. Spin the wheel. When it stops, select Claim and choose your
                country or region. Only listed locations are eligible.
              </p>
              <p>
                2. Enter fictional delivery details and any game preferences.
              </p>
              <p>
                3. Wait up to 45 seconds for a decision. This is a demo with no
                real prizes.
              </p>
            </div>
          )}
          {step === "Choose your country" &&
            (!config ? (
              <p>Checking availability…</p>
            ) : config.unavailable ? (
              <p>Location check unavailable. Try again later.</p>
            ) : (
              <Flags
                choose={(c) => {
                  if (
                    !c ||
                    (config.allowed && !config.allowed.includes(c.id))
                  ) {
                    pick(null);
                    open("Not eligible");
                    return;
                  }
                  pick(c);
                  open("Claim your prize");
                }}
              />
            ))}
          {step === "Not eligible" && (
            <>
              <p>
                Participation is limited to residents of the listed locations.
                We can’t accept a request from your location.
              </p>
              <button
                className="primary"
                onClick={() =>
                  result ? open("Choose your country") : dialog.current.close()
                }
              >
                {result ? "Back to locations" : "Close"}
              </button>
            </>
          )}
          {step === "Claim your prize" && country && (
            <Delivery
              country={country}
              prize={prizes[winner]}
              live={config.live}
              giveaway={giveaway}
              displayPrize={displayPrize(winner)}
              change={() => open("Choose your country")}
              submit={submit}
            />
          )}
          {step === "Review" && claim && (
            <Status
              claim={claim}
              giveaway={giveaway}
              continuing
              finish={() => {
                dialog.current.close();
                win(null);
                rotate(0);
                pick(null);
                setClaim(null);
              }}
            />
          )}
        </motion.div>
      </dialog>
    </main>
  );
}
