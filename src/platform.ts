import {
  API,
  DynamicPlatformPlugin,
  Logger,
  PlatformAccessory,
  Service,
  CharacteristicValue,
} from 'homebridge';
import { BestwayApiClient, DeviceInfo } from './client';
import { HotTubThermostat } from './accessories/HotTubThermostat';
import { PumpSwitch } from './accessories/PumpSwitch';
import { TempSensor } from './accessories/TempSensor';
import { ConnectivitySensor } from './accessories/ConnectivitySensor';

const PLATFORM_NAME = 'BestwayPlatform';
const PLUGIN_NAME = 'homebridge-bestway';

export class BestwayPlatform implements DynamicPlatformPlugin {
  public readonly accessories: PlatformAccessory[] = [];
  private apiClient?: BestwayApiClient;
  private pollIntervalMs = 30_000;

  constructor(public readonly log: Logger, public readonly config: any, public readonly api: API) {
    this.log.info('BestwayPlatform initializing');
    this.apiClient = new BestwayApiClient(this.config, this.log);

    this.api.on('didFinishLaunching', async () => {
      try {
        await this.apiClient!.init(); // login / refresh bindings
      } catch (err) {
        this.log.error('Failed to initialize Bestway API client: %s', err);
        return;
      }

      await this.discoverDevices();

      // Polling loop
      setInterval(async () => {
        await this.updateAllDevices();
      }, this.pollIntervalMs);
    });
  }

  configureAccessory(accessory: PlatformAccessory) {
    this.log.info('Configure accessory %s', accessory.displayName);
    this.accessories.push(accessory);
  }

  private async discoverDevices() {
    const devices = await this.apiClient!.refreshBindings();
    for (const device of devices) {
      const uuid = this.api.hap.uuid.generate(device.did);
      const existing = this.accessories.find((a) => a.UUID === uuid);
      if (existing) {
        this.log.info('Restoring accessory from cache: %s', existing.displayName);
        this.restoreAccessory(existing, device);
      } else {
        const accessory = new this.api.platformAccessory(device.alias || device.product_name, uuid);
        accessory.context.device = device;
        this.registerAccessory(accessory, device);
        this.api.registerPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, [accessory]);
        this.accessories.push(accessory);
      }
    }
  }

  private registerAccessory(accessory: PlatformAccessory, device: DeviceInfo) {
    // Create thermostat if device has temperature
    if (device.supportsTemperature) {
      new HotTubThermostat(this, accessory, this.apiClient!);
    }

    // Pump / filter / bubbles switches
    new PumpSwitch(this, accessory, this.apiClient!, 'power', 'Spa Power');
    new PumpSwitch(this, accessory, this.apiClient!, 'filter', 'Spa Filter');
    new PumpSwitch(this, accessory, this.apiClient!, 'wave', 'Spa Bubbles');

    // Temperature sensor
    new TempSensor(this, accessory, this.apiClient!);

    // Connectivity / errors
    new ConnectivitySensor(this, accessory, this.apiClient!);
  }

  private restoreAccessory(accessory: PlatformAccessory, device: DeviceInfo) {
    // update context device and reinstantiate accessory classes
    accessory.context.device = device;
    // Re-register accessory services
    this.registerAccessory(accessory, device);
  }

  async updateAllDevices() {
    try {
      const results = await this.apiClient!.fetchLatestForAll();
      this.log.debug('Fetched latest data for %d devices', Object.keys(results).length);
    } catch (err) {
      this.log.error('Error polling Bestway API: %s', err);
    }
  }
}