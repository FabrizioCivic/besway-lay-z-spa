import { Service, PlatformAccessory } from 'homebridge';
import { BestwayPlatform } from '../platform';
import { BestwayApiClient } from '../client';

export class TempSensor {
  private service: Service;
  private client: BestwayApiClient;

  constructor(private platform: BestwayPlatform, private accessory: PlatformAccessory, client: BestwayApiClient) {
    this.client = client;
    const hap = this.platform.api.hap;
    const ServiceType = hap.Service;
    this.service = accessory.getService(ServiceType.TemperatureSensor) || accessory.addService(ServiceType.TemperatureSensor, 'Water Temperature');
    this.service.getCharacteristic(hap.Characteristic.CurrentTemperature).onGet(this.handleGetCurrentTemp.bind(this));
  }

  private async getState() {
    const did = this.accessory.context.device.did;
    return this.client.fetchLatest(did);
  }

  async handleGetCurrentTemp() {
    const s = await this.getState();
    if (!s) return 20;
    if (s.attrs.temp_now !== undefined) return Number(s.attrs.temp_now);
    if (s.attrs.Tnow !== undefined) return Number(s.attrs.Tnow);
    return Number(s.attrs.temp || 20);
  }
}