"use client";
import { useState, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Ticket,
  CircleHelp,
  ArrowDown,
  X,
  Copy,
  Send,
  Gift,
  Plus,
  Check,
  RotateCcw,
} from "lucide-react";
import confetti from "canvas-confetti";
import countries from "./countries";
const prizes = [
  "PS5 Pro",
  "iPhone Duo",
  "iPhone 18 Pro Max",
  "$500 Gift Card",
  "Xbox",
];
const fields = [
  "Full name",
  "Email",
  "Shipping address",
  "City",
  "Postal code",
];
function Product({ i }) {
  return i === 3 ? (
    <span className="voucher">
      <Gift />
      $500
    </span>
  ) : (
    <img className="product" src={"/" + i + ".webp"} alt="" />
  );
}
export default function Home() {
  const [angle, rotate] = useState(0),
    [busy, spin] = useState(false),
    [winner, win] = useState(null),
    [step, show] = useState(""),
    [data, set] = useState({}),
    [country, pick] = useState(countries[0]),
    [games, edit] = useState([""]),
    [copy, copied] = useState("");
  const wheel = useRef(),
    dialog = useRef(),
    reduce = useReducedMotion();
  function open(s) {
    show(s);
    dialog.current.showModal();
    dialog.current.scrollTop = 0;
  }
  function start() {
    if (busy) return;
    wheel.current.scrollIntoView({
      block: "center",
      behavior: reduce ? "instant" : "smooth",
    });
    let n;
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
  const selected = games.map((x) => x.trim()).filter(Boolean);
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
            Prize wheel demo
          </div>
          <h1>
            Spin to
            <br />
            <em>win.</em>
          </h1>
          <p className="text-purple-100 text-2xl mb-8">
            Five prizes. One spin.
          </p>
          <button
            className="gold"
            disabled={busy}
            onClick={() => {
              if (result) open("Claim your prize");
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
                    <Product i={i} />
                    {p}
                  </motion.div>
                </div>
              );
            })}
          </motion.div>
          <button
            className="hub"
            ref={wheel}
            disabled={busy}
            onClick={() => (result ? open("Claim your prize") : start())}
          >
            {result ? "Claim" : "SPIN"}
          </button>
        </div>
      </section>
      <footer aria-live="polite">
        {result ? (
          <div className="flex gap-4 justify-center items-center flex-wrap">
            <button onClick={() => open("Claim your prize")}>
              Your result ·{" "}
              <strong className="text-yellow-300">{prizes[winner]} →</strong>
            </button>
            <button
              className="flex gap-1 items-center"
              onClick={() => {
                edit([""]);
                start();
              }}
            >
              <RotateCcw size={16} /> Spin again
            </button>
          </div>
        ) : (
          "Demo only · No real prizes or payments"
        )}
      </footer>
      <dialog ref={dialog} onClose={() => show("")}>
        <motion.div
          key={step}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <button
            className="float-right p-1"
            aria-label="Close"
            onClick={() => dialog.current.close()}
          >
            <X />
          </button>
          <h2>{step}</h2>
          {step === "How it works" && (
            <div className="space-y-4">
              <p>1. Press SPIN on the wheel. Each prize has a 1 in 5 chance.</p>
              <p>
                2. Select Claim and enter fictional shipping details. Choose a
                flag to see sample SMS instructions. For a PS5 Pro, add up to
                ten game titles.
              </p>
              <p>
                3. Preview the Telegram message. Nothing is sent or saved on a
                server.
              </p>
              <button
                className="primary"
                onClick={() => {
                  dialog.current.close();
                  wheel.current.focus();
                }}
              >
                Go to wheel
              </button>
            </div>
          )}
          {step === "Claim your prize" && (
            <form
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault();
                open("Choose your country");
              }}
            >
              <div className="flex items-center justify-center gap-4 bg-purple-100 rounded-2xl h-24 text-xl font-bold">
                <Product i={winner} />
                {prizes[winner]}
              </div>
              <p className="my-3 text-slate-600">
                Use sample details only. Nothing is sent.
              </p>
              {fields.map((k) => (
                <label key={k}>
                  {k}
                  <input
                    required
                    type={k === "Email" ? "email" : "text"}
                    maxLength={90}
                    value={data[k] || ""}
                    onChange={(e) => set({ ...data, [k]: e.target.value })}
                  />
                </label>
              ))}
              <button className="primary">Choose country →</button>
            </form>
          )}
          {step === "Choose your country" && (
            <>
              <p>Choose your shipping country to see sample SMS details.</p>
              <div className="grid grid-cols-3 gap-2 my-6">
                {countries.map((c) => (
                  <button
                    key={c[0]}
                    className="border border-purple-200 rounded-xl py-4 hover:bg-purple-100 text-sm"
                    onClick={() => {
                      pick(c);
                      copied("");
                      open(c[1]);
                    }}
                  >
                    <img
                      className="w-12 mx-auto mb-2 rounded"
                      src={"/" + c[0] + ".svg"}
                      alt=""
                    />
                    {c[1]}
                  </button>
                ))}
              </div>
              <button onClick={() => open("Claim your prize")}>
                ← Edit details
              </button>
            </>
          )}
          {step === country[1] && (
            <>
              {["SMS keyword", "SMS number"].map((s, i) => (
                <button
                  className="w-full flex gap-3 p-3 rounded-xl bg-purple-50 mb-2"
                  key={s}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(country[i + 2]);
                      copied(s);
                    } catch {
                      copied("Unavailable");
                    }
                  }}
                >
                  {s}
                  <strong className="ml-auto">{country[i + 2]}</strong>
                  {copy === s ? <Check /> : <Copy />}
                </button>
              ))}
              {copy === "Unavailable" && "Clipboard unavailable."}
              <p className="mb-6">Demo only · No SMS required</p>
              {winner === 0 && (
                <>
                  <strong>PS5 game preferences · {selected.length}/10</strong>
                  {games.map((g, i) => (
                    <label key={i}>
                      Game {i + 1}
                      <input
                        autoFocus={i > 0}
                        maxLength={70}
                        value={g}
                        onChange={(e) =>
                          edit(
                            games.map((v, j) => (j === i ? e.target.value : v)),
                          )
                        }
                      />
                    </label>
                  ))}
                  {games.length < 10 && games.every((g) => g.trim()) && (
                    <button
                      className="flex text-purple-700"
                      onClick={() => edit([...games, ""])}
                    >
                      <Plus />
                      Add another game
                    </button>
                  )}
                </>
              )}
              <button
                className="primary"
                onClick={() => open("Telegram preview")}
              >
                Preview submission
              </button>
              <button onClick={() => open("Choose your country")}>
                ← Change country
              </button>
            </>
          )}
          {step === "Telegram preview" && (
            <>
              <div className="bg-sky-100 p-4 rounded-xl">
                <div className="bg-white rounded-xl p-4 break-words">
                  <strong className="flex gap-2 text-sky-600">
                    <Send /> Spinly Bot
                  </strong>
                  <h3 className="font-bold my-3">🎁 Demo · {prizes[winner]}</h3>
                  {fields.map((k) => (
                    <p key={k}>{data[k]}</p>
                  ))}
                  {country[1]}
                  {winner === 0 && selected.length > 0 && (
                    <>
                      <h3 className="mt-4 font-bold">
                        Requested games ({selected.length})
                      </h3>
                      {selected.map((g, i) => (
                        <p key={i}>
                          {i + 1}. {g}
                        </p>
                      ))}
                    </>
                  )}
                </div>
              </div>
              <p className="mt-4">Local preview only. No message was sent.</p>
              <button
                className="primary"
                onClick={() => {
                  dialog.current.close();
                  edit([""]);
                  set({});
                  win(null);
                  rotate(0);
                }}
              >
                Finish demo
              </button>
              <button onClick={() => open(country[1])}>← Back</button>
            </>
          )}
        </motion.div>
      </dialog>
    </main>
  );
}
