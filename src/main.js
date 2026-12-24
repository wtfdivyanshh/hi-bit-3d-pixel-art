import './style.css';
import create from './ak47/index.js';

document.documentElement.style.setProperty('--page', '#0b111b'); // the colour before anything is drawn
create({ still: matchMedia('(prefers-reduced-motion: reduce)').matches, solo: true });
