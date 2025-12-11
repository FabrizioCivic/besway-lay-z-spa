import { Service, PlatformAccessory } from 'homebridge';
import { BestwayPlatform } from '../index';
import { BestwayClient } from '../client';

export class HotTubAccessory {
  private service: Service;
  private temperatureService: Service;
  private client: BestwayClient;

  constructor(private readonly platform: any, private readonly accessory: PlatformAccessory, client: BestwayClient) {
    this.client = client;
    const { Service, Characteristic } = this.platform.api.hap;

    // Example: register a Switch service for pump
    this.service = accessory.getService(Service.Switch) || accessory.addService(Service.Switch, 'Pump');
    this.service.getCharacteristic(Characteristic.On)
      .onGet(this.handleGetPump.bind(this))
      .onSet(this.handleSetPump.bind(this));

    // Example: TemperatureSensor
    this.temperatureService = accessory.getService(Service.TemperatureSensor) || accessory.addService(Service.TemperatureSensor, 'Water Temperature');
    this.temperatureService.getCharacteristic(Characteristic.CurrentTemperature)
      .onGet(this.handleGetTemperature.bind(this));
  }

  async handleGetPump() {
    const state = await this.client.getState(this.accessory.context.device.id);
    return !!state.pumpOn;
  }

  async handleSetPump(value: boolean) {
    await this.client.setPump(this.accessory.context.device.id, value);
  }

  async handleGetTemperature() {
    const state = await this.client.getState(this.accessory.context.device.id);
    return state.temperature;
  }
}