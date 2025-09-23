/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      boxShadow: { soft: "0 10px 24px rgba(0,0,0,0.06)" },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
