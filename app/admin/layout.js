// Admin area: outside the public (site) group, so it has no public header or footer.
export const metadata = {
  title: { default: "Admin", template: "%s | Admin | L D Tours & Travels" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }) {
  return children;
}
