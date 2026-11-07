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
          blue: '#3b82f6',
          navy: '#1e3a8a',
          orange: '#f59e0b',
          gold: '#fbbf24',
          light: '#f0f9ff',
        },
      },
      backgroundImage: {
        'mesh-gradient': 'radial-gradient(at 0% 0%, hsla(189,100%,56%,0.3) 0px, transparent 50%), radial-gradient(at 100% 0%, hsla(217,100%,64%,0.3) 0px, transparent 50%), radial-gradient(at 100% 100%, hsla(268,100%,70%,0.3) 0px, transparent 50%), radial-gradient(at 0% 100%, hsla(316,100%,62%,0.3) 0px, transparent 50%)',
      },
    },
  },
  plugins: [],
  corePlugins: {
    preflight: false,
  }
}
