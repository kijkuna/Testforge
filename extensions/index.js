import './nmt-simulator/format.js';
import { registerTabView } from '../src/core/tab-views.js';
import { examConfig, mount } from './nmt-simulator/adapter.js';

registerTabView('exam', { permissions: ['tests.read'], validate: examConfig, mount });
