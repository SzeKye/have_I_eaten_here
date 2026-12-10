import type { Config } from 'tailwindcss';
const config: Config = {
  content: ['./app/**/*.{js,ts,jsx,tsx}', './components/**/*.{js,ts,jsx,tsx}'],
  theme: { extend: { colors: { ink: '#262521', paper: '#faf9f6', muted: '#8d8b82', olive: '#6d7652', line: '#e9e7e0' } } },
  plugins: [],
};
export default config;
