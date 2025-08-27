/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        "rf-blue": "#0a1830",
        "rf-gray": "#f2f2f2",
        "rf-green": "#7ff000",
        "rf-orange": "#ff4f00",
        "rf-orange-hover": "#ff8a4c",
        "rf-red": "#ff0000",
        'gray-850': '#222222'
      },
      keyframes: {
        moveAcross: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        moveAcross: "moveAcross 5s linear infinite",
      },
    },
  },
  plugins: [
    require("@tailwindcss/typography")
  ],
};

