import './styles/fonts.css';
import './styles/tokens.css';
import './styles/layers.css';
import './styles/base.css';
import './styles/typography.css';
import { STOPS } from './config/layers.ts';
import { validateStops } from './config/validate.ts';
import { createActiveStop } from './core/active-stop.ts';
import { createMotion } from './core/motion.ts';
import { createTheme } from './core/theme.ts';
import { render } from './ui/render.ts';

const stops = validateStops(STOPS);
const motion = createMotion();
const theme = createTheme(stops[0]!, motion.mode());
motion.onChange((mode) => theme.setMotion(mode));
render(stops);
createActiveStop(stops, ({ to }) => theme.apply(to));
