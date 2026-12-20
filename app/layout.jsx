import "@fontsource-variable/outfit/index.css";
import "./style.css";
export const metadata = {
  title: "Spinly • Spin to win",
  description: "Spin the wheel and explore the Spinly challenge.",
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
