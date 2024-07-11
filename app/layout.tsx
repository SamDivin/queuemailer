import "./globals.css";
export const metadata = {
  title: "queuemailer | Sam Divin",
  description: "Systems engineered for clarity, resilience and trust.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
