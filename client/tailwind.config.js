export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Barlow', 'system-ui', 'sans-serif'], display: ['"Barlow Condensed"', 'Impact', 'sans-serif'] },
      colors: { pitch: '#0f1b3d', panel: '#1a2a57', paddle: '#ffc629', sold: '#2fbf71', unsold: '#e5484d' },
    },
  },
};
