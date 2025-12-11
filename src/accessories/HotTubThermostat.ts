import { Service, PlatformAccessory, CharacteristicValue } from 'homebridge';
import { BestwayPlatform } from '../platform';
import { BestwayApiClient } from '../client';

export class HotTubThermostat {
  private service: Service;
  private client: BestwayApiClient;

  constructor(private platform: BestwayPlatform, private accessory: PlatformAccessory, client: BestwayApiClient) {
    this.client = client;
    const hap = this.platform.api.hap;
    const ServiceType = hap.Service;
    const Characteristic = hap.Characteristic;

    this.service = accessory.getService(ServiceType.Thermostat) || accessory.addService(ServiceType.Thermostat, 'Spa Thermostat');

    this.service.getCharacteristic(Characteristic.CurrentTemperature)
      .onGet(this.handleGetCurrentTemperature.bind(this));

    this.service.getCharacteristic(Characteristic.TargetTemperature)
      .onGet(this.handleGetTargetTemperature.bind(this))
      .onSet(this.handleSetTargetTemperature.bind(this));

    this.service.getCharacteristic(Characteristic.CurrentHeatingCoolingState)
      .onGet(this.handleGetHeatingState.bind(this));

    this.service.getCharacteristic(Characteristic.TargetHeatingCoolingState)
      .onGet(this.handleGetTargetOnOff.bind(this))
      .onSet(this.handleSetOnOff.bind(this));
  }

  private async getState() {
    const did = this.accessory.context.device.did;
    return this.client.fetchLatest(did);
  }

  async handleGetCurrentTemperature(): Promise<CharacteristicValue> {
    const s = await this.getState();
    if (!s) return 20; // fallback
    if (s.attrs.temp_now !== undefined) return Number(s.attrs.temp_now);
    if (s.attrs.Tnow !== undefined) return Number(s.attrs.Tnow);
    return Number(s.attrs.temp || 20);
  }

  async handleGetTargetTemperature(): Promise<CharacteristicValue> {
    const s = await this.getState();
    if (!s) return 38;
    if (s.attrs.temp_set !== undefined) return Number(s.attrs.temp_set);
    if (s.attrs.Tset !== undefined) return Number(s.attrs.Tset);
    return Number(s.attrs.Tset || s.attrs.temp_set || 38);
  }

  async handleSetTargetTemperature(value: CharacteristicValue) {
    const did = this.accessory.context.device.did;
    const intVal = Math.round(Number(value));
    if ((await this.getState())?.attrs.temp_set !== undefined) {
      await this.client.controlDevice(did, { temp_set: intVal });
    } else {
      await this.client.controlDevice(did, { Tset: intVal });
    }
  }

  async handleGetHeatingState(): Promise<CharacteristicValue> {
    const s = await this.getState();
    if (!s) return 0;
    const heat = s.attrs.heat_power || s.attrs.heat || 0;
    return heat ? 1 : 0;
  }

  async handleGetTargetOnOff(): Promise<CharacteristicValue> {
    const s = await this.getState();
    if (!s) return 0;
    const heat = s.attrs.heat_power || s.attrs.heat || 0;
    return heat ? 1 : 0;
  }

  async handleSetOnOff(value: CharacteristicValue) {
    const did = this.accessory.context.device.did;
    const on = !!value;
    const s = await this.getState();
    if (!s) return;
    if (s.attrs.heat_power !== undefined) {
      await this.client.controlDevice(did, { heat_power: on ? 1 : 0 });
    } else if (s.attrs.heat !== undefined) {
      await this.client.controlDevice(did, { heat: on ? 3 : 0 });
    } else {
      this.platform.log.warn('Unknown heater attribute set for device %s', did);
    }
  }
}