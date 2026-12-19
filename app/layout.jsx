import "@fontsource-variable/outfit/index.css";
import "./style.css";
export const metadata = {
  title: "Spinly • Spin to win",
  description: "Try the Spinly prize wheel demo.",
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
