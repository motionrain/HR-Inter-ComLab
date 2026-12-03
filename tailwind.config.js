/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        discord: {
          darkest: "#1e1f22",
          darker: "#2b2d31",
          dark: "#313338",
          input: "#383a40",
          hover: "#35373c",
          active: "#404249",
          blurple: "#5865f2",
          blurpleHover: "#4752c4",
          green: "#23a559",
          red: "#da373c",
          yellow: "#f0b232",
          text: "#dbdee1",
          muted: "#949ba4",
          divider: "#3f4147",
        },
      },
    },
  },
  plugins: [],
};
