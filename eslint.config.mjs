import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });
const config = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  // Inventory photos and generated QR codes use local data URLs.
  { rules: { "@next/next/no-img-element": "off" } },
];

export default config;
