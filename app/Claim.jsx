"use client";
import { useState, useEffect } from "react";
import { LoaderCircle, CheckCircle, Clock, XCircle } from "lucide-react";
import countries, { fields } from "./countries";

export function Flags({ choose, options = countries }) {
  return (
    <>
      <p>
        Only residents of the listed countries and regions can participate.
        Select where you live.
      </p>
      <div className="flags">
        {options.map((c) => (
          <button key={c.id} onClick={() => choose(c)}>
            <img
              alt=""
              width="45"
              height="45"
              src={"/flags/" + c.id + ".svg"}
            />
            {c.name}
          </button>
        ))}
      </div>
      <button
        className="text-purple-800 underline"
        onClick={() => choose(null)}
      >
        My location isn’t listed
      </button>
    </>
  );
}

export function Delivery({
  country,
  prize,
  change,
  submit,
  live = false,
  showSample = false,
  giveaway,
  displayPrize,
}) {
  const [postal, setPostal] = useState("");
  const [games, setGames] = useState([""]);
  const [invalid, setInvalid] = useState(false);
  const consolePrize = prize === "PS5 Pro" || prize === "Xbox";
  function send(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (!country.pattern.test(postal)) {
      setInvalid(true);
      return;
    }
    submit({
      country: country.id,
      prize,
      data,
      games: consolePrize ? games.map((g) => g.trim()).filter(Boolean) : [],
    });
  }
  return (
    <form autoComplete="off" onSubmit={send}>
      <div className="flex items-center gap-2 mb-3">
        <img
          src={"/flags/" + country.id + ".svg"}
          width="28"
          className="rounded-full"
          alt=""
        />
        <b>{country.name}</b>
        <button
          type="button"
          className="ml-auto text-purple-700"
          onClick={change}
        >
          Change
        </button>
      </div>
      <p className="rounded-xl bg-purple-50 p-3 mb-3">
        <b>{displayPrize || prize}</b>
        <br />
        {giveaway
          ? "After approval, complete the social tasks and reach 100% in the word game within two hours for delivery. No fees."
          : "Demo only · Use fictional delivery details."}
      </p>
      {prize !== "$500 Gift Card" && (
        <label>
          Preferred color (optional)
          <input
            name="Color"
            maxLength={40}
            placeholder="Enter your preferred color"
          />
        </label>
      )}
      {fields.slice(0, 4).map((k) => (
        <label key={k}>
          {k}
          <input
            name={k}
            required
            pattern={
              k === "Email" ? String.raw`\S+@\S+\.\S+` : String.raw`.*\S.*`
            }
            maxLength={90}
            type={k === "Email" ? "email" : "text"}
          />
        </label>
      ))}
      <label>
        Postal code · {country.example}
        <input
          required
          name="Postal code"
          maxLength={10}
          placeholder={country.example}
          value={postal}
          aria-invalid={invalid}
          onBlur={() => setInvalid(!!postal && !country.pattern.test(postal))}
          onChange={(e) => {
            setPostal(e.target.value.toUpperCase());
            setInvalid(false);
          }}
        />
      </label>
      {invalid && (
        <p role="alert" className="text-red-700 mb-3">
          Use the format {country.example} for {country.name}.
        </p>
      )}
      {consolePrize &&
        games.map((game, i) => (
          <label key={i}>
            Game {i + 1} (optional)
            <input
              maxLength={70}
              value={game}
              onChange={(e) =>
                setGames(games.map((g, j) => (j === i ? e.target.value : g)))
              }
            />
          </label>
        ))}
      {consolePrize && games.length < 10 && games.every((g) => g.trim()) && (
        <button
          type="button"
          className="block text-purple-700 mb-2"
          onClick={() => setGames([...games, ""])}
        >
          + Add another game
        </button>
      )}
      <label>
        Additional words (optional)
        <textarea
          name="Notes"
          maxLength={350}
          rows={2}
          placeholder="Game preferences or delivery notes"
        />
      </label>
      {showSample && (
        <p className="my-3 text-sm">
          Demo keyword <b>{country.word}</b> · Number <b>{country.number}</b> ·
          No SMS required
        </p>
      )}
      {giveaway && (
        <label className="flex gap-2 my-3">
          <input type="checkbox" name="rules" required style={{ width: 18 }} />
          <span>
            I agree to the{" "}
            <a
              className="underline"
              target="_blank"
              rel="noopener noreferrer"
              href={giveaway.rules}
            >
              giveaway rules and privacy terms
            </a>{" "}
            from {giveaway.organizer}.
          </span>
        </label>
      )}
      {live ? (
        <label className="flex gap-2">
          <input
            required
            type="checkbox"
            name="consent"
            style={{ width: 18 }}
          />
          {giveaway
            ? "I agree to send these details to the organizer’s private Telegram chat for eligibility review and delivery."
            : "I agree to share these details with the organizer through a third-party messaging service for review."}
        </label>
      ) : (
        <p className="text-sm">Local preview only. Nothing is sent.</p>
      )}
      <button className="primary">Request approval</button>
    </form>
  );
}

const states = {
  pending: [
    "Waiting for approval",
    "We’re checking your request.",
    LoaderCircle,
  ],
  accepted: [
    "Request accepted",
    "Your demo request was approved.",
    CheckCircle,
  ],
  unavailable: [
    "Reservation unavailable",
    "This spin has expired or was already claimed. Please return to the wheel.",
    Clock,
  ],
  limited: [
    "Please wait",
    "Please wait 15 seconds before submitting again.",
    Clock,
  ],
  declined: [
    "Request declined",
    "Please try again with the correct information.",
    XCircle,
  ],
  expired: [
    "Review timed out",
    "No decision arrived within 45 seconds.",
    Clock,
  ],
  error: [
    "Unable to confirm",
    "Check your location and details or try again later.",
    XCircle,
  ],
};
export function Status({ claim, finish, continuing, giveaway }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(timer);
  }, []);
  const elapsed = now - claim.start;
  const status =
    elapsed < 5000
      ? "pending"
      : claim.status !== "pending"
        ? claim.status
        : elapsed >= 45000
          ? "expired"
          : "pending";
  const [title, subtitle, Icon] = states[status];
  return (
    <div role="status" className="text-center py-5">
      <Icon
        size={48}
        className={
          "mx-auto mb-4 " +
          (status === "pending"
            ? "animate-spin text-purple-700"
            : status === "accepted"
              ? "text-green-700"
              : "text-rose-700")
        }
      />
      <h2>{title}</h2>
      <p>
        {giveaway && status === "accepted"
          ? "Your delivery request was approved. Complete both steps to qualify."
          : subtitle}
      </p>
      <p className="my-4 text-sm break-all">Ticket #{claim.ticket}</p>
      {continuing && ["declined", "limited"].includes(status) ? (
        <p>Returning to your delivery form…</p>
      ) : continuing && status === "accepted" ? (
        <p>Opening your word challenge…</p>
      ) : status === "pending" ? (
        <progress
          max={45000}
          value={Math.max(0, elapsed)}
          className="accent-purple-700"
        />
      ) : (
        <button className="primary" onClick={finish}>
          Close
        </button>
      )}
    </div>
  );
}
export function ticket(payload) {
  return {
    ...payload,
    start: Date.now(),
    status: "pending",
    ticket: Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) =>
      b.toString(16).padStart(2, "0"),
    )
      .join("")
      .toUpperCase()
      .replace(/(.{8})/, "$1-"),
  };
}
