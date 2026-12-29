import './style.css';
import create from './scene.js';

document.documentElement.style.setProperty('--page', '#22212a'); // the colour before anything is drawn
create({ still: matchMedia('(prefers-reduced-motion: reduce)').matches });
