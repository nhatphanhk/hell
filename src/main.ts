import './styles/layers.css';
import { STOPS } from './config/layers.ts';
import { validateStops } from './config/validate.ts';
import { render } from './ui/render.ts';

render(validateStops(STOPS));
