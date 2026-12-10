/** Kontak pengelola Juragan Kos. Bisa diganti lewat env tanpa mengubah kode. */
export const CONTACT = {
  wa: (process.env.NEXT_PUBLIC_CONTACT_WA || "6282259725826").replace(/\D/g, ""),
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "sandyteukupranataa15@gmail.com",
};
export const waDisplay = (n: string) => "+" + n.replace(/^(\d{2})(\d{3})(\d{4})(\d+)$/, "$1 $2-$3-$4");
export const waHref = (n: string, text: string) => `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
