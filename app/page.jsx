"use client";
import { useState, useRef, useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Ticket,
  CircleHelp,
  ArrowDown,
  Gift,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import confetti from "canvas-confetti";
import countries, { prizes } from "./countries";
import { ClaimSteps, Status, ticket } from "./Claim";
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
  const [featured, feature] = useState(0);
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
  const freePlay = !!config?.freePlay;
  const openForEntry = (!!giveaway || freePlay) && !config.unavailable;
  const displayPrize = (i) =>
    i === 1 && giveaway ? giveaway.model : prizes[i];

  useEffect(() => {
    if (!giveaway || config.unavailable || retry.current) return;
    const saved = JSON.parse(sessionStorage.getItem("spinlyRetry") || "null");
    if (!saved) return;
    const origin = countries.find((c) => c.id === saved.country);
    const index = prizes.indexOf(saved.prize);
    if (!origin || index < 0) return;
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
        token: freePlay ? undefined : token.current,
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
          open(freePlay ? "Choose your country" : "Claim your prize");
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
            freePlay,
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
  const claiming =
    step === "Choose your country" || step === "Claim your prize";
  function open(s) {
    show(s);
    if (
      (s === "Choose your country" || s === "Claim your prize") &&
      config &&
      !config.unavailable
    ) {
      dialog.current.close();
      return;
    }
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
    if (freePlay) {
      const index = Math.floor(Math.random() * prizes.length);
      win(index);
      spin(true);
      rotate((Math.ceil(angle / 360) + 4) * 360 - index * 72);
      return;
    }
    if (!openForEntry) {
      // Browse in wheel order without requesting a draw or issuing a claim.
      spin(true);
      rotate(angle + 288);
      return;
    }
    let n;
    setDrawing(true);
    try {
      const r = await fetch("/api/claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "spin" }),
        signal: AbortSignal.timeout(9000),
      });
      if (!r.ok) throw Error();
      const draw = await r.json();
      if (draw.error) {
        open(draw.error === "soldOut" ? "All prizes reserved" : "Spin on hold");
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
    win(n);
    spin(true);
    rotate((Math.ceil(angle / 360) + 5) * 360 - n * 72);
  }
  function finish() {
    if (!busy) return;
    spin(false);
    if (!openForEntry) {
      feature((angle / 288) % prizes.length);
      return;
    }
    if (!reduce)
      confetti({ particleCount: 100, spread: 100, origin: { y: 0.65 } });
  }

  const result = openForEntry && winner !== null && !busy;
  const duration = reduce ? 0.1 : openForEntry ? 4.6 : 1.4;
  return (
    <main className="overflow-x-clip">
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
            {!config
              ? "Checking availability…"
              : openForEntry
                ? freePlay
                  ? "Word challenge"
                  : "Prize giveaway"
                : "Entries closed"}
          </div>
          <h1>
            Spin to
            <br />
            <em>{freePlay ? "play." : openForEntry ? "win." : "explore."}</em>
          </h1>
          <p className="text-purple-100 text-2xl mb-8">
            {openForEntry
              ? freePlay
                ? "Play for points. No prizes or deliveries."
                : "Five prizes. 50 of each."
              : "Browse prizes. Entries are closed."}
          </p>
          <button
            className="gold"
            disabled={busy || drawing || !config}
            onClick={() => {
              if (!openForEntry || (freePlay && !result)) start();
              else if (result) open("Choose your country");
              else {
                wheel.current.scrollIntoView({
                  behavior: reduce ? "instant" : "smooth",
                  block: "center",
                });
                wheel.current.focus({ preventScroll: true });
              }
            }}
          >
            {!openForEntry
              ? busy
                ? "Spinning…"
                : "Spin the wheel"
              : result
                ? freePlay
                  ? "Join challenge"
                  : "Claim your prize"
                : busy
                  ? "Spinning…"
                  : freePlay
                    ? "Spin the wheel"
                    : "Go to wheel"}{" "}
            <ArrowDown />
          </button>
        </div>
        <div className="wheel">
          <div className="pointer" />
          <motion.div
            className="disk pointer-events-none"
            animate={{ rotate: angle }}
            transition={{
              duration,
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
                      duration,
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
            disabled={busy || drawing || !config}
            onClick={() => (result ? open("Choose your country") : start())}
          >
            {result ? (freePlay ? "Join" : "Claim") : drawing ? "…" : "SPIN"}
          </button>
        </div>
      </section>
      <footer aria-live="polite">
        {result ? (
          <div className="flex gap-4 justify-center items-center flex-wrap">
            <button onClick={() => open("Choose your country")}>
              {freePlay ? "Join challenge" : "Your result"} ·{" "}
              <strong className="text-yellow-300">
                {displayPrize(winner)} →
              </strong>
            </button>
          </div>
        ) : config && !openForEntry ? (
          <button
            className="inline-flex items-center gap-2 min-h-11"
            disabled={busy}
            onClick={() => open("Prize lineup")}
          >
            View prizes{" "}
            <strong className="text-yellow-300">
              {displayPrize(featured)}
            </strong>
            <ChevronRight size={18} />
          </button>
        ) : null}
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
      {claiming && config && !config.unavailable && (
        <ClaimSteps
          initialCountry={step === "Claim your prize" ? country?.id : undefined}
          choose={pick}
          prize={prizes[winner]}
          giveaway={giveaway}
          displayPrize={displayPrize(winner)}
          submit={submit}
          onExit={() => {
            show("");
            requestAnimationFrame(() => {
              wheel.current?.focus();
              wheel.current?.scrollIntoView({ block: "center" });
            });
          }}
        />
      )}
      <dialog
        aria-label={claiming ? "Claim your prize" : step}
        ref={dialog}
        onCancel={(e) => {
          if (step === "Review") e.preventDefault();
        }}
        onClose={() => {
          if (!claiming || !config || config.unavailable) show("");
        }}
      >
        <motion.div
          key={step}
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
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
              {!claiming && <h2>{step}</h2>}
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
          {step === "How it works" && freePlay && (
            <p>
              Spin, choose your country and request entry. After approval,
              complete any listed tasks and type the words shown to reach 100%.
              Wheel images are game symbols. No prizes are awarded.
            </p>
          )}
          {step === "How it works" && !giveaway && !freePlay && (
            <p>
              Entries are closed. You can spin to browse the prizes without
              sharing any personal details.
            </p>
          )}
          {step === "Prize lineup" && (
            <div className="text-center">
              <div className="flex items-center justify-between gap-2">
                <button
                  aria-label="Previous prize"
                  className="browse-arrow"
                  onClick={() =>
                    feature((featured + prizes.length - 1) % prizes.length)
                  }
                >
                  <ChevronLeft />
                </button>
                <motion.div
                  key={featured}
                  className="prize-view"
                  initial={reduce ? false : { opacity: 0, scale: 0.9, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                >
                  <Product i={featured} image={config?.images?.[featured]} />
                </motion.div>
                <button
                  aria-label="Next prize"
                  className="browse-arrow"
                  onClick={() => feature((featured + 1) % prizes.length)}
                >
                  <ChevronRight />
                </button>
              </div>
              <p aria-live="polite" className="my-4 font-semibold text-xl">
                {displayPrize(featured)}{" "}
                <span className="block text-sm font-normal text-slate-600">
                  {featured + 1} of {prizes.length}
                </span>
              </p>
              <p className="text-sm">
                Product images are illustrative. Entries are closed.
              </p>
            </div>
          )}
          {claiming && (
            <p>
              {config
                ? "Claims are temporarily unavailable. Try again later."
                : "Checking availability…"}
            </p>
          )}
          {step === "Review" && claim && (
            <Status
              claim={claim}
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
