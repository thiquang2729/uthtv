/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        uth: {
          blue: '#00529b',
          navy: '#002B49',
          orange: '#f37021',
          gold: '#FFB81C',
          light: '#f4f7fb'
        }
      }
    },
  },
  plugins: [],
  corePlugins: {
    preflight: false, // Avoid conflicts with Ant Design styles
  }
}
