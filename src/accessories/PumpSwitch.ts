import { Service, PlatformAccessory, CharacteristicValue } from 'homebridge';
import { BestwayPlatform } from '../platform';
import { BestwayApiClient } from '../client';

export class PumpSwitch {
  private service: Service;
  constructor(private platform: BestwayPlatform, private accessory: PlatformAccessory, private client: BestwayApiClient, private attrKey: string, private name?: string) {
    const hap = this.platform.api.hap;
    const ServiceType = hap.Service;
    const Characteristic = hap.Characteristic;

    const svcName = name || `Switch ${attrKey}`;
    this.service = accessory.getService(ServiceType.Switch) || accessory.addService(ServiceType.Switch, svcName);

    this.service.getCharacteristic(Characteristic.On)
      .onGet(this.handleGetOn.bind(this))
      .onSet(this.handleSetOn.bind(this));
  }

  private async getState() {
    const did = this.accessory.context.device.did;
    return this.client.fetchLatest(did);
  }

  async handleGetOn(): Promise<CharacteristicValue> {
    const s = await this.getState();
    if (!s) return false;
    const v = s.attrs[this.attrKey] ?? s.attrs[this.attrKey === 'spa_power' ? 'power' : this.attrKey];
    return !!v;
  }

  async handleSetOn(value: CharacteristicValue) {
    const did = this.accessory.context.device.did;
    const on = !!value ? 1 : 0;
    const obj: any = {};
    obj[this.attrKey] = on;
    await this.client.controlDevice(did, obj);
  }
}