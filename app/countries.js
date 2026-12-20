export const prizes = [
  "PS5 Pro",
  "Foldable phone",
  "iPhone 18 Pro Max",
  "$500 Gift Card",
  "Xbox",
];
export const fields = [
  "Full name",
  "Email",
  "Shipping address",
  "City",
  "Postal code",
];
const four = /^[1-9]\d{3}$/;
const entries = [
  ["be", "Belgique", "1000", four],
  ["fr", "France", "75001", /^(?:0[1-9]|[1-8]\d|9[0-5])\d{3}$/],
  ["dom", "France Outre-mer", "97100", /^(?:97[1-356]|98[678])\d{2}$/],
  ["re", "La Réunion", "97400", /^974\d{2}$/],
  ["cz", "Czech Republic", "110 00", /^[1-7]\d{2} \d{2}$/],
  ["ch", "Suisse", "8001", four],
  ["pl", "Poland", "00-001", /^\d{2}-\d{3}$/],
  ["de", "Germany", "10115", /^(?!00000)\d{5}$/],
  ["pt", "Portugal", "1000-001", /^[1-9]\d{3}-\d{3}$/],
  ["es", "Spain", "28001", /^(?:0[1-9]|[1-4]\d|5[0-2])\d{3}$/],
  ["nl", "Netherlands", "1012 AB", /^[1-9]\d{3} [A-Z]{2}$/],
  ["at", "Austria", "1010", four],
];
export default entries.map(([id, name, example, pattern], i) => ({
  id,
  name,
  example,
  pattern,
  word: "DEMO" + (i + 1),
  number: "000" + String(i + 1).padStart(2, "0"),
}));
export function matchesLocation(country, postal, iso) {
  if (country.id !== "dom") return country.id === iso;
  return (
    {
      gp: "971",
      bl: "971",
      mf: "971",
      mq: "972",
      gf: "973",
      pm: "975",
      yt: "976",
      wf: "986",
      pf: "987",
      nc: "988",
    }[iso] === postal.slice(0, 3)
  );
}
