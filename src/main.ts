import './styles/main.css';
import { LiquidApp } from './scene/LiquidApp';

const container = document.getElementById('canvas-container');
const loader = document.getElementById('loader');

if (!container) {
  throw new Error('Missing #canvas-container element');
}

new LiquidApp(container, loader);
