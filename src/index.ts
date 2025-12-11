import { API } from 'homebridge';
import { BestwayPlatform } from './platform';

const PLUGIN_NAME = 'homebridge-bestway';
const PLATFORM_NAME = 'BestwayPlatform';

export = (api: API) => {
  api.registerPlatform(PLATFORM_NAME, BestwayPlatform);
};