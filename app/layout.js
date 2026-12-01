import './globals.css';

export const metadata = {
  title: 'PermaLights DM — Get a Quote',
  description: 'Permanent year-round LED exterior lighting in Des Moines',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
